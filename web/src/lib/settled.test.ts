import { describe, expect, it } from "vitest";
import { type Address, createPublicClient, custom, encodeFunctionData, type Hex, http, toHex } from "viem";
import { bscTestnet } from "viem/chains";
import { connect, createConfig, getAccount, mock, writeContract } from "@wagmi/core";
import { MANAGER } from "./pool3";
import { plainCall } from "./plainly";
import { settled } from "./settled";
import { explain } from "./useTx";

const A: Address = "0x1111111111111111111111111111111111111111", B: Address = "0x2222222222222222222222222222222222222222", C: Address = "0x3333333333333333333333333333333333333333";
const first = `0x${"a".repeat(64)}` as Hex, second = `0x${"b".repeat(64)}` as Hex, block = `0x${"c".repeat(64)}`;

/** A chain where `first` was sent to B with some data, and `second` took its place. */
function replacedBy(to: Address, value: Hex, input: Hex) {
  let height = 100;
  const tx = (hash: Hex, t: Address, v: Hex, i: Hex, mined: boolean) => ({ hash, from: A, to: t, value: v, input: i, nonce: "0x5", gas: "0x5208", gasPrice: "0x1", type: "0x0", v: "0x1b", r: "0x1", s: "0x1", chainId: "0x61", blockHash: mined ? block : null, blockNumber: mined ? toHex(102) : null, transactionIndex: mined ? "0x0" : null });
  const request = async ({ method, params }: { method: string; params?: unknown }) => {
    const hash = (params as Hex[] | undefined)?.[0];
    if (method === "eth_blockNumber") return toHex(height++);
    if (method === "eth_getTransactionByHash") return hash === first && height < 102 ? tx(first, B, "0x64", "0xabcdef", false) : hash === second ? tx(second, to, value, input, true) : null;
    if (method === "eth_getTransactionReceipt") return hash === second ? { transactionHash: second, status: "0x1", logs: [], blockNumber: toHex(102), blockHash: block, from: A, to, gasUsed: "0x5208", cumulativeGasUsed: "0x5208", effectiveGasPrice: "0x1", type: "0x0", contractAddress: null, transactionIndex: "0x0", logsBloom: "0x" } : null;
    if (method === "eth_getBlockByNumber") return { number: toHex(102), hash: block, transactions: [tx(second, to, value, input, true)], timestamp: "0x1", gasLimit: "0x1", gasUsed: "0x1", size: "0x1", nonce: "0x0", difficulty: "0x0" };
    throw new Error(method);
  };
  return createPublicClient({ chain: bscTestnet, pollingInterval: 10, cacheTime: 0, transport: custom({ request }, { retryCount: 0 }) });
}

describe("what your wallet did with it", () => {
  it("doesn't call a cancelled transaction done", async () => { await expect(settled(replacedBy(A, "0x0", "0x"), first)).rejects.toThrow("You cancelled it"); });
  it("doesn't call something else done either", async () => { await expect(settled(replacedBy(C, "0x64", "0x12"), first)).rejects.toThrow("sent something else"); });
  it("is fine with a higher fee for the same transaction", async () => { expect((await settled(replacedBy(B, "0x64", "0xabcdef"), first)).transactionHash).toBe(second); });
});

it("never lets another account sign what was built for this one", async () => {
  const sent: { from: Address }[] = [], config = createConfig({ chains: [bscTestnet], connectors: [mock({ accounts: [A, B] })], transports: { [bscTestnet.id]: http("http://127.0.0.1:1") } }), c = config.connectors[0];
  await connect(config, { connector: c, chainId: 97 });
  const inner = (await c.getProvider()) as { request: (r: { method: string; params?: unknown }) => Promise<unknown> };
  c.getProvider = (async () => ({ ...inner, request: async (r: { method: string; params: { from: Address }[] }) => { if (r.method === "eth_sendTransaction") { sent.push(r.params[0]); return first; } return r.method === "eth_chainId" ? "0x61" : inner.request(r); } })) as typeof c.getProvider;
  const built = getAccount(config).address!, call = { address: C, abi: [{ type: "function", name: "go", stateMutability: "nonpayable", inputs: [], outputs: [] }], functionName: "go", chainId: 97 } as const;
  c.onAccountsChanged([B, A]);
  expect(getAccount(config).address).toBe(B);
  const came = await writeContract(config, { ...call, account: built }).then(() => "sent", (e: unknown) => explain(e));
  // The wallet either refuses, or signs with the account it was built for. Never with the other one.
  expect(came === "sent" ? sent[0].from : came).toMatch(new RegExp(`^${A}$|switched to another account`));
});

it("warns about anything a contract we know can do, when this app never asks for it", () => {
  const abi = [{ type: "function", name: "sweepToken", stateMutability: "payable", inputs: [{ type: "address" }, { type: "uint256" }, { type: "address" }], outputs: [] }] as const;
  expect(plainCall({ from: A, to: MANAGER, data: encodeFunctionData({ abi, args: [C, 1n, B] }) }).warn).toMatch(/can’t tell/);
});
