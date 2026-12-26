import { type Abi, createPublicClient, createTestClient, createWalletClient, encodeDeployData, http, type Hash, type Hex, parseAbi, parseEventLogs } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import launchCode from "@/config/vault-launch.json";
import { erc20Abi } from "./abi";
import { ROUTER, routerAbi, WBNB } from "./swap";
import { ALL_OPEN, bookFrom, freeAbi, launchAbi, launchPlans, lendVaultAbi, PUBLISHED_VAULTS, sharesFor, VAULTS, type VaultBook, type VaultSpec, worthOf, wrapAbi } from "./vaults";
import { ONE, testTokenAbi, vTokenAbi } from "./venus";

/**
 * Runs against the real Venus, on a private copy of BNB testnet that lives on this computer. Nothing here reaches the public chain.
 * Off by default. With a Hardhat node forking BNB testnet: FORK_RPC=http://127.0.0.1:8546 npx vitest run vaults.fork
 * Add FORK_LIVE=1 to use the contract that's really published instead of a fresh one.
 */
const url = process.env.FORK_RPC, LIVE = process.env.FORK_LIVE === "1" && ALL_OPEN;
type Any = Parameters<ReturnType<typeof createPublicClient>["simulateContract"]>[0];
describe.skipIf(!url)("the vaults on Venus's testnet contracts", () => {
  const net = { chain: bscTestnet, transport: http(url, { timeout: 60_000 }) }, read = createPublicClient(net), test = createTestClient({ ...net, mode: "hardhat" });
  const wallet = () => { const who = privateKeyToAccount(generatePrivateKey()); return { me: who.address, send: createWalletClient({ ...net, account: who }) }; };
  const a = wallet(), b = wallet(), lend = VAULTS.filter((v) => v.market);
  let clean: Hex, book: VaultBook = {}, gas = 0n;
  const run = async (call: unknown, by = a) => { await read.simulateContract({ ...(call as Any), account: by.me }); const r = await read.waitForTransactionReceipt({ hash: (await by.send.writeContract(call as never)) as Hash }); expect(r.status).toBe("success"); return r; };
  const vault = (v: VaultSpec) => ({ address: book[v.id]!, abi: lendVaultAbi }) as const, coin = (v: VaultSpec) => ({ address: v.coin, abi: erc20Abi }) as const;
  const at = async (v: VaultSpec, who: Hex) => {
    const [total, supply, shares, free] = await Promise.all([read.readContract({ ...vault(v), functionName: "totalAssets" }), read.readContract({ ...vault(v), functionName: "totalSupply" }), read.readContract({ ...vault(v), functionName: "balanceOf", args: [who] }), read.readContract({ ...vault(v), functionName: "maxWithdraw", args: [who] })]);
    return { total, supply, shares, free, worth: worthOf(shares, total, supply) };
  };
  const has = (v: VaultSpec, who: Hex) => read.readContract({ ...coin(v), functionName: "balanceOf", args: [who] });
  const near = (x: bigint, y: bigint, slack: bigint) => expect(x > y ? x - y : y - x).toBeLessThanOrEqual(slack);

  beforeAll(async () => {
    clean = await test.snapshot();
    for (const w of [a, b]) await test.setBalance({ address: w.me, value: 90n * ONE });
    if (LIVE) book = PUBLISHED_VAULTS;
    else {
      const r = await read.waitForTransactionReceipt({ hash: await a.send.sendTransaction({ data: encodeDeployData({ abi: launchCode.abi as Abi, bytecode: launchCode.bytecode as Hex, args: [launchPlans()] }) }) });
      gas = r.gasUsed;
      book = bookFrom(await read.readContract({ address: r.contractAddress!, abi: launchAbi, functionName: "vaults" }));
    }
    // The same ways the app hands out test coins. Bitcoin's own contract only gives to its owner, so it's bought in PancakeSwap's test pool.
    const some = (v: VaultSpec, who: Hex) => v.id === "BNB" ? { address: v.coin, abi: wrapAbi, functionName: "deposit", value: 20n * ONE }
      : v.free!.by === "swap" ? { address: ROUTER, abi: routerAbi, functionName: "swapExactETHForTokens", args: [1n, [WBNB, v.coin], who, 9_999_999_999n], value: 10n * ONE }
      : v.free!.by === "faucet" ? { address: v.coin, abi: freeAbi, functionName: "faucet", args: [1_000n * ONE] } : { address: v.coin, abi: testTokenAbi, functionName: "allocateTo", args: [who, 1_000n * 10n ** BigInt(v.places)] };
    for (const w of [a, b]) for (const v of lend) await run(some(v, w.me), w);
  }, 170_000);
  afterAll(async () => { if (clean) await test.revert({ id: clean }); });

  it("one transaction makes all four, within what BNB Chain allows for one transaction", () => {
    // The published list has the Stablecoin Vault too. That one came earlier, and doesn't lend.
    expect(Object.keys(book).filter((id) => id !== "USDT").sort()).toEqual(["BNB", "BTC", "SOL", "USDC"]);
    console.log("gas to publish:", gas); expect(gas).toBeLessThan(2n ** 24n - 4_000_000n);
  });
  for (const v of VAULTS.filter((x) => x.market)) it(`${v.name}: in, a second person in, interest by itself, and everyone out`, async () => {
    const one = 10n ** BigInt(v.places), put = v.id === "BNB" ? 10n * one : v.id === "BTC" ? one / 10n : 500n * one, slack = 5n + 5n * (one / 10n ** 8n + 1n);
    for (const w of [a, b]) await run({ ...coin(v), functionName: "approve", args: [book[v.id]!, put] }, w);
    const before = await has(v, a.me), was = await at(v, a.me), want = sharesFor(put, was.total, was.supply);
    await run({ ...vault(v), functionName: "deposit", args: [put, a.me] });
    const mine = await at(v, a.me); near(mine.worth, put, slack); expect(mine.shares).toBeGreaterThan(0n); near(mine.shares, want, want / 10n ** 6n);
    expect(await has(v, book[v.id]!), "nothing sits idle").toBe(0n);
    await run({ ...vault(v), functionName: "deposit", args: [put, b.me] }, b);
    // A day of blocks. Venus adds its interest when somebody asks.
    await test.mine({ blocks: 190_000 }); await run({ address: v.market!, abi: parseAbi(["function accrueInterest() returns (uint256)"]), functionName: "accrueInterest" });
    const later = await at(v, a.me), rate = await read.readContract({ address: v.market!, abi: vTokenAbi, functionName: "supplyRatePerBlock" });
    // Venus rounds each deposit down by a hair, and everyone in the vault shares that hair.
    expect(later.worth + slack).toBeGreaterThanOrEqual(mine.worth); if (rate > 10n ** 6n) expect(later.worth).toBeGreaterThan(mine.worth);
    expect(later.free).toBe(later.worth);
    const out = await run({ ...vault(v), functionName: "withdraw", args: [put / 4n, a.me, a.me] });
    expect(parseEventLogs({ abi: lendVaultAbi, logs: out.logs, eventName: "Withdraw" })[0].args.assets).toBe(put / 4n);
    for (const w of [a, b]) await run({ ...vault(v), functionName: "redeem", args: [(await at(v, w.me)).shares, w.me, w.me] }, w);
    near(await has(v, a.me), before, slack + put / 10n ** 5n); expect((await at(v, a.me)).supply).toBe(0n);
    if (v.id === "BNB") await run({ address: v.coin, abi: wrapAbi, functionName: "withdraw", args: [await has(v, a.me)] });
  }, 170_000);
});
