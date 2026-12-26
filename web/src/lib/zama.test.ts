import type { Address, Hex, PublicClient, WalletClient } from "viem";
import { beforeEach, describe, expect, it, vi } from "vitest";

/** A stand-in for Zama's kit that remembers which contracts were signed for. */
const kit = vi.hoisted(() => ({ signed: [] as string[], asked: [] as string[][], opened: 0 }));
vi.mock("@zama-fhe/sdk", () => ({
  cleartext: () => ({}),
  ZamaSDK: class {
    permits = {
      hasPermit: async (list: string[]) => list.every((c) => kit.signed.includes(c)),
      grantPermit: async (list: string[]) => { kit.asked.push([...list]); kit.signed.push(...list); },
      clear: async () => { kit.signed.length = 0; },
    };
    decryption = {
      decryptValues: async (ask: { encryptedValue: Hex }[]) => { kit.opened++; return Object.fromEntries(ask.map((a) => [a.encryptedValue, 5n])); },
      delegatedDecryptValues: async (ask: { encryptedValue: Hex }[], from: Address) => Object.fromEntries(ask.map((a) => [a.encryptedValue, from])),
    };
  },
}));
vi.mock("@zama-fhe/sdk/viem", () => ({ createConfig: (x: unknown) => x }));
vi.mock("@zama-fhe/sdk/chains", () => ({ hardhat: { id: 31337 }, bscTestnet: { id: 97 } }));
vi.mock("@zama-fhe/sdk/web", () => ({ web: () => ({}) }));
vi.mock("./wagmi", () => ({ awake: async () => "http://nowhere" }));
import { COVERS, forget, open } from "./zama";

const a = (n: number) => `0x${n.toString(16).padStart(40, "0")}` as Address, h = (n: number) => `0x${n.toString(16).padStart(64, "0")}` as Hex;
const wallet = { account: { address: a(0xface) } } as unknown as WalletClient, reads = { chain: { id: 97 } } as unknown as PublicClient, all = Array.from({ length: 15 }, (_, i) => a(i + 1));
beforeEach(async () => { await forget(wallet, reads); kit.asked.length = 0; kit.opened = 0; });

describe("asking for permission to read", () => {
  it("takes one signature for the balances, and the likeliest others with them", async () => {
    expect(await open(wallet, reads, [1, 2, 3].map((n) => ({ handle: h(n), contract: a(n) })), all)).toEqual({ [h(1)]: 5n, [h(2)]: 5n, [h(3)]: 5n });
    expect(kit.asked).toEqual([all.slice(0, COVERS)]);
    // The next look needs none, for anything among those ten.
    await open(wallet, reads, [{ handle: h(9), contract: a(9) }], all); expect(kit.asked).toHaveLength(1);
  });
  it("never asks for one by itself", async () => {
    const item = [{ handle: h(12), contract: a(12) }];
    expect(await open(wallet, reads, item, all, { quiet: true })).toBeNull(); expect([kit.asked.length, kit.opened]).toEqual([0, 0]);
    // Pressing the button does ask, and puts what's needed first.
    expect(await open(wallet, reads, item, all)).toEqual({ [h(12)]: 5n }); expect(kit.asked[0]).toHaveLength(COVERS); expect(kit.asked[0][0]).toBe(a(12));
    expect(await open(wallet, reads, item, all, { quiet: true })).toEqual({ [h(12)]: 5n }); expect(kit.asked).toHaveLength(1);
  });
  it("reads what somebody shared without asking them, or you, for anything new here", async () => {
    expect(await open(wallet, reads, [{ handle: h(1), contract: a(1) }], all, { from: a(0xbeef) })).toEqual({ [h(1)]: a(0xbeef) }); expect(kit.asked).toEqual([]);
  });
});
