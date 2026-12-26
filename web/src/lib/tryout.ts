import { createPublicClient, createWalletClient, custom, decodeErrorResult, decodeFunctionResult, encodeFunctionData, erc20Abi, http, parseAbi, type Address, type Hex, type PublicClient, type WalletClient } from "viem";
import { mockUsdtAbi, registryAbi } from "./abi";
import { deployment } from "./deployment";
import { GUEST } from "./look";
import { deskAbi, PUBLISHED, sealedAbi } from "./sealed";
import { CHAIN, testnetReads } from "./wagmi";
import { peek, seal, warm as warmKit, zamaMessage } from "./zama";

/**
 * The page that needs no wallet (/try). It uses the real thing three times:
 *   1. Zama's kit encrypts an amount in this browser, for our contract.
 *   2. The live contracts run the whole order as a rehearsal: one read (`eth_call`) in which a visitor's address does every
 *      step. The network works it all out on its latest block, answers, and keeps nothing.
 *   3. Zama is asked to open the first batch: four orders and one total.
 */
const MOST = 10_000n * 1_000_000n, LEAST = 1_000_000n;

/** The first batch, 25 December 2026: three wallets, all ours. What the contract wrote down, copied from its events. */
export const BATCH_ONE = {
  orders: [
    { handle: "0x8d7e72a24e117c55f365435e61a3a1ef4bc8f0ceacff00000000000000610500", tx: "0x2b742b2eabcdad17a6026d3dc0c577be0366c4dd69c40500678f59643c24d5f1" },
    { handle: "0x682b60f4195e8951c9f5e2cd1cef5fd0e149944351ff00000000000000610500", tx: "0x26f1e8115e2858f5426d4b8a3da2867e326ba489fae32c7ef83befd7fed5e22a" },
    { handle: "0x4e534dc189209279723343b304adfb16c3e161f2e8ff00000000000000610500", tx: "0x8a44386a794d596998270276b1a55b3dd522b1e6953b41cd78c07b02b5591fe5" },
    { handle: "0xce908ecc352d4584feb0e07b885e4e9cabd4876200ff00000000000000610500", tx: "0x8b8036903644e86f6ae9dc9eb603611cb91b8c74ec70cce3f9f7e1b95149e1d6" },
  ],
  total: { handle: "0xf06af97f2bbe8c4fa63a05d9bfa9a2b6f5459224aeff00000000000000610500", tx: "0x0640a3da2d32a38d9cca93b943eeb69a882e90926188fbea7e4a805c2a4e05b8" },
} as const satisfies { orders: readonly { handle: Hex; tx: Hex }[]; total: { handle: Hex; tx: Hex } };

/** "250" or "1,000.50" as six-decimal units, or null when it isn't an amount we can take. */
export function amountOf(text: string): bigint | null {
  const m = /^(\d{1,6})(?:\.(\d{0,6}))?$/.exec(text.replace(/[,\s]/g, ""));
  if (!m) return null;
  const v = BigInt(m[1]) * 1_000_000n + BigInt((m[2] ?? "").padEnd(6, "0") || "0");
  return v >= LEAST && v <= MOST ? v : null;
}

let clients: { reads: PublicClient; nobody: WalletClient } | null = null;
/** A visitor has no wallet, so this one only knows its address. It can't sign: any request for a signature fails. */
function both() {
  return clients ??= {
    reads: createPublicClient({ chain: CHAIN, transport: CHAIN.id === 97 ? testnetReads(12_000) : http("http://127.0.0.1:8545") }) as PublicClient,
    nobody: createWalletClient({ account: GUEST, chain: CHAIN, transport: custom({ request: async ({ method }: { method: string }) => { if (method === "eth_chainId") return `0x${CHAIN.id.toString(16)}`; if (method === "eth_accounts") return [GUEST]; throw new Error("There’s no wallet here."); } }) }),
  };
}

export const warm = () => { const { reads, nobody } = both(); return warmKit(nobody, reads); };
/** One plain sentence for whatever went wrong. */
export const plain = (e: unknown) => zamaMessage(e) ?? "BNB testnet isn’t answering right now. Try again in a minute.";

/** Step 1. Encrypts in the browser. The number itself never leaves it. */
export async function sealHere(amount: bigint): Promise<{ handle: Hex; proof: Hex }> {
  if (!PUBLISHED) throw new Error("The private contracts aren’t on this network.");
  const { reads, nobody } = both(), [handle, proof] = await seal(nobody, reads, PUBLISHED.money, amount);
  return { handle, proof };
}

const MANY: Address = "0xcA11bde05977b3631167028862bE2a173976CA11";
const manyAbi = parseAbi(["struct Call3 { address target; bool allowFailure; bytes callData; }", "struct Result { bool success; bytes returnData; }", "function aggregate3(Call3[] calls) payable returns (Result[] returnData)"]);
/** Free test USDT, all of it sealed at once. The order is a part of it, so the amount someone types is never in a call. */
export const FREE = 10_000n * 10n ** 18n;
export type Rehearsal = { block: bigint; batch: bigint; /** Wallets in the open batch, before and after. */ before: number; after: number; needed: number; /** What the desk wrote down for this order. */ kept: Hex; early: { shut: true } | { shut: false; why: "few" | "time" | "other" } };

/** Every move of a private order, two looks at what the desk kept, and an attempt to close the batch early. */
export function moves(desk: Address, money: Address, batch: bigint, handle: Hex, proof: Hex) {
  const usdt = deployment.stable, call = (target: Address, callData: Hex, allowFailure = false) => ({ target, callData, allowFailure });
  return [
    call(usdt, encodeFunctionData({ abi: mockUsdtAbi, functionName: "faucet" })),
    call(usdt, encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [money, FREE] })),
    call(money, encodeFunctionData({ abi: sealedAbi, functionName: "wrap", args: [GUEST, FREE] })),
    call(deployment.registry, encodeFunctionData({ abi: registryAbi, functionName: "selfCertify" })),
    call(money, encodeFunctionData({ abi: sealedAbi, functionName: "confidentialTransferAndCall", args: [desk, handle, proof, "0x"] })),
    call(desk, encodeFunctionData({ abi: deskAbi, functionName: "deposits", args: [batch, GUEST] })),
    call(desk, encodeFunctionData({ abi: deskAbi, functionName: "batchInfo", args: [batch] })),
    call(desk, encodeFunctionData({ abi: deskAbi, functionName: "dispatchBatch" }), true),
  ];
}
export function reasonOf(data: Hex): "few" | "time" | "other" {
  try {
    const e = decodeErrorResult({ abi: deskAbi, data }).errorName;
    return e === "TooFewOrders" ? "few" : e === "StillOpen" ? "time" : "other";
  } catch { return "other"; }
}

/** Step 2. The visitor's address borrows the code of Multicall3 for this one question, so the contracts see one sender doing every move. */
export async function rehearse({ handle, proof }: { handle: Hex; proof: Hex }): Promise<Rehearsal> {
  const { reads } = both(), side = PUBLISHED!, desk = side.funds["money-market"].buy;
  const [code, batch, needed, block] = await Promise.all([
    reads.getCode({ address: MANY }),
    reads.readContract({ address: desk, abi: deskAbi, functionName: "currentBatchId" }),
    reads.readContract({ address: desk, abi: deskAbi, functionName: "minOrders" }),
    reads.getBlockNumber(),
  ]);
  const [, first] = await reads.readContract({ address: desk, abi: deskAbi, functionName: "batchInfo", args: [batch] });
  const { data } = await reads.call({ to: GUEST, data: encodeFunctionData({ abi: manyAbi, functionName: "aggregate3", args: [moves(desk, side.money, batch, handle, proof)] }), stateOverride: [{ address: GUEST, code: code! }] });
  const done = decodeFunctionResult({ abi: manyAbi, functionName: "aggregate3", data: data! });
  const [, after] = decodeFunctionResult({ abi: deskAbi, functionName: "batchInfo", data: done[6].returnData });
  return { block, batch, needed, before: first.wallets, after: after.wallets, kept: decodeFunctionResult({ abi: deskAbi, functionName: "deposits", data: done[5].returnData }), early: done[7].success ? { shut: true } : { shut: false, why: reasonOf(done[7].returnData) } };
}

/** Step 3. What Zama says about one sealed value: the number if the contract made it public, or null when it didn't. */
export async function askZama(handle: Hex): Promise<bigint | null> {
  const { reads, nobody } = both();
  return peek(nobody, reads, handle);
}
