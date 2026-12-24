import { type Address, createPublicClient, fallback, formatUnits, http, keccak256, parseAbi } from "viem";
import { bscTestnet } from "viem/chains";
import { deployment } from "../deployment";
import { keep } from "../keep";
import { type Facts, NOTED } from "../security";
import { COMPTROLLER } from "../venus";
import { BSC_TESTNET_RPCS } from "../wagmi";

/** The same address the encryption library asks for Zama's public key. */
const ZAMA = "https://relayer.testnet.zama.org/v2/keyurl";
const client = createPublicClient({ chain: bscTestnet, transport: fallback(BSC_TESTNET_RPCS.map((u) => http(u, { batch: true, timeout: 5_000, retryCount: 1 }))), batch: { multicall: true } });
const vaultAbi = parseAbi(["function totalAssets() view returns (uint256)", "function totalSupply() view returns (uint256)", "function convertToAssets(uint256 shares) view returns (uint256)"]);
const priceAbi = parseAbi(["function asOf() view returns (uint64)", "function maxAge() view returns (uint64)"]);
const venusAbi = parseAbi(["function closeFactorMantissa() view returns (uint256)"]);

/** One check that fails or hangs says so by itself, and never takes the others down with it. */
const ask = <T,>(read: () => Promise<T>, ms = 7_000): Promise<T | null> => Promise.race([read().catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), ms))]);

/** Published code can't change, so once every ten minutes is plenty. */
const code = keep(async () => {
  const same = await Promise.all(Object.entries(NOTED).map(async ([a, want]) => keccak256((await client.getCode({ address: a as Address })) ?? "0x") === want));
  return { same: same.filter(Boolean).length, of: same.length };
}, 600_000, 30_000);
const vault = async () => {
  const at = { address: deployment.vault, abi: vaultAbi } as const, [holds, shares] = await Promise.all([client.readContract({ ...at, functionName: "totalAssets" }), client.readContract({ ...at, functionName: "totalSupply" })]);
  const owes = await client.readContract({ ...at, functionName: "convertToAssets", args: [shares] });
  return { holds: Number(formatUnits(holds, 18)), owes: Number(formatUnits(owes, 18)) };
};
const prices = () => Promise.all(deployment.funds.map(async (f) => {
  const at = { address: f.oracle, abi: priceAbi } as const, [asOf, maxAge] = await Promise.all([client.readContract({ ...at, functionName: "asOf" }), client.readContract({ ...at, functionName: "maxAge" })]);
  return { asOf: Number(asOf), maxAge: Number(maxAge) };
}));

/** Read at most once every 20 seconds, however many people are looking. */
export const readFacts = keep(async (): Promise<Facts> => {
  const [chain, same, money, posted, venus, zama] = await Promise.all([
    ask(async () => { const b = await client.getBlock(); return { block: String(b.number), time: Number(b.timestamp) }; }),
    ask(code), ask(vault), ask(prices),
    ask(async () => (await client.readContract({ address: COMPTROLLER, abi: venusAbi, functionName: "closeFactorMantissa" })) > 0n),
    ask(async () => (await fetch(ZAMA, { cache: "no-store", signal: AbortSignal.timeout(6_000) })).ok),
  ]);
  return { at: Date.now(), chain, code: same, vault: money, prices: posted, venus, zama };
}, 20_000, 5_000);
