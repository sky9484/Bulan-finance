import { type Abi, type Address, decodeFunctionData, encodeFunctionData, type Hex, pad, toHex } from "viem";
import { describe, expect, it, vi } from "vitest";
import { AT_ONCE, blocksBetween, type Crowd, handOut, openAndPay, type Owed, paidIn, payAbi, payTheRest, said, stillOwed, thisTime, whoJoined } from "./handout";
import { deployment } from "./deployment";
import { knowSide, plainCall } from "./plainly";
import { BUNDLER, bundlerAbi } from "./prices";
import { cleanSide, deskAbi, isDesk, vaultDeskAbi } from "./sealed";
import { dollarsOut } from "./spend";
import type { Call } from "./useTx";

const a = (n: number) => pad(toHex(n), { size: 20 }) as Address, DESK = a(0xde5c), BUY = a(0xb1), ME = a(1), TOP = 200_000_000n, NOW = 1_800_000_000, PACE = 0.45, zero = `0x${"00".repeat(32)}` as Hex, one = `0x${"11".repeat(32)}` as Hex;
/** The block that was on top at a time, on a chain that makes one every 0.45 seconds. */
const blockAt = (time: number) => TOP - BigInt(Math.round((NOW - time) / PACE));
type Join = { who: Address; at: number; id?: bigint };
/** A chain with a steady pace, a list of who joined, and a server that takes at most `most` blocks per question. */
function chain({ joins = [] as Join[], most = 10_000n, waiting = {} as Record<string, unknown>, refuses = "" } = {}) {
  const asked = { events: 0, blocks: 0, widest: 0n };
  const c = {
    getBlock: async ({ blockNumber = TOP }: { blockNumber?: bigint } = {}) => { asked.blocks++; return { number: blockNumber, timestamp: BigInt(Math.floor(NOW - Number(TOP - blockNumber) * PACE)) }; },
    getContractEvents: async ({ fromBlock, toBlock, args }: { fromBlock: bigint; toBlock: bigint; args: { id: bigint } }) => {
      asked.events++; const wide = toBlock - fromBlock + 1n; if (wide > asked.widest) asked.widest = wide;
      if (wide > most) throw new Error("limit exceeded");
      return joins.filter((j) => (j.id ?? 4n) === args.id && blockAt(j.at) >= fromBlock && blockAt(j.at) <= toBlock).map((j) => ({ args: { id: j.id ?? 4n, who: j.who } }));
    },
    multicall: async ({ contracts }: { contracts: { args: [bigint, Address] }[] }) => contracts.map((x) => waiting[x.args[1]] ?? (Object.values(waiting).some(Array.isArray) ? [false, zero, zero] : false)),
    simulateContract: async () => { if (refuses) throw new Error(refuses); return {}; },
  };
  return { c: c as never, asked };
}
const crowd = (more: Partial<Crowd> = {}): Crowd => ({ id: 4n, firstOrderAt: NOW - 1_200, closedAt: NOW - 600, wallets: 3, ...more });
const inside = (call: Call) => (call as unknown as { args: [{ target: Address; allowFailure: boolean; callData: Hex }[]] }).args[0];

describe("finding who is in a batch", () => {
  it("lands on the right blocks from two times, in a few questions", async () => {
    const { c, asked } = chain(), [from, to] = await blocksBetween(c, NOW - 9_000, NOW - 600);
    expect(from <= blockAt(NOW - 9_000) && from > blockAt(NOW - 9_300)).toBe(true); expect(to >= blockAt(NOW - 600) && to < blockAt(NOW - 300)).toBe(true);
    expect(asked.blocks).toBeLessThan(9);
  });
  it("copes with a pace that changed halfway", async () => {
    // The last hour was four times slower than the hours before it.
    const clock = (n: bigint) => { const back = Number(TOP - n); return BigInt(Math.floor(NOW - (back <= 2_000 ? back * 1.8 : 3_600 + (back - 2_000) * PACE))); };
    const [from] = await blocksBetween({ getBlock: async ({ blockNumber = TOP }: { blockNumber?: bigint } = {}) => ({ number: blockNumber, timestamp: clock(blockNumber) }) } as never, NOW - 7_200, NOW - 600);
    expect(Number(clock(from))).toBeLessThanOrEqual(NOW - 7_200); expect(Number(clock(from))).toBeGreaterThan(NOW - 7_700);
  });
  it("lists everybody, once each", async () => {
    const joins = [{ who: a(1), at: NOW - 1_200 }, { who: a(2), at: NOW - 1_000 }, { who: a(2), at: NOW - 900 }, { who: a(3), at: NOW - 700 }, { who: a(9), at: NOW - 700, id: 3n }];
    expect(await whoJoined(chain({ joins }).c, "vault", DESK, crowd())).toEqual([a(1), a(2), a(3)]);
  });
  it("asks in pieces the servers take, and in smaller ones when they refuse", async () => {
    const joins = [1, 2, 3].map((n) => ({ who: a(n), at: NOW - 1_000 }));
    const long = chain({ joins: [...joins.slice(1), { who: a(1), at: NOW - 9_000 }] });
    expect(await whoJoined(long.c, "fund", DESK, crowd({ firstOrderAt: NOW - 9_000 }))).toHaveLength(3); expect(long.asked.widest).toBeLessThanOrEqual(9_000n);
    const small = chain({ joins, most: 1_000n });
    expect(await whoJoined(small.c, "fund", DESK, crowd())).toHaveLength(3);
  });
  it("still finds everybody hours later, in small pieces and a few at a time", async () => {
    // After some hours only the servers that keep everything have the events, and they take small pieces.
    const joins = [1, 2, 3].map((n) => ({ who: a(n), at: NOW - 40_000 - n * 300 })), old = crowd({ firstOrderAt: NOW - 41_200, closedAt: NOW - 40_000 });
    vi.useFakeTimers({ now: NOW * 1000, toFake: ["Date"] });
    try {
      const x = chain({ joins, most: 1_000n }); expect(await whoJoined(x.c, "vault", DESK, old)).toHaveLength(3); expect(x.asked.widest).toBeLessThanOrEqual(900n); expect(x.asked.events).toBeLessThan(8);
      // One that stayed open for most of a day is more than we look through. Then everybody collects their own.
      const long = chain({ joins, most: 1_000n }); expect(await whoJoined(long.c, "vault", DESK, { ...old, firstOrderAt: NOW - 70_000 })).toBeNull(); expect(long.asked.events).toBe(0);
    } finally { vi.useRealTimers(); }
  });
  it("says nothing rather than give a list with somebody missing", async () => {
    const joins = [{ who: a(1), at: NOW - 1_000 }, { who: a(2), at: NOW - 1_000 }];
    expect(await whoJoined(chain({ joins }).c, "vault", DESK, crowd())).toBeNull();
    // Too far back, or a server that takes nothing at all.
    const far = chain({ joins }); expect(await whoJoined(far.c, "vault", DESK, crowd({ firstOrderAt: NOW - 90_000 }))).toBeNull(); expect(far.asked.events).toBe(0);
    // That one is a failure and not an answer, so it's asked again later.
    await expect(whoJoined(chain({ joins, most: 10n }).c, "vault", DESK, crowd({ firstOrderAt: NOW - 9_000, wallets: 2 }))).rejects.toThrow();
    expect(await whoJoined(chain().c, "vault", DESK, crowd({ wallets: 0 }))).toEqual([]);
  });
  it("leaves out who already collected, and counts somebody who went both ways twice", async () => {
    const vault = chain({ waiting: { [a(1)]: [true, one, zero], [a(2)]: [false, zero, zero], [a(3)]: [true, one, one] } });
    expect(await stillOwed(vault.c, "vault", DESK, 4n, [a(1), a(2), a(3)])).toEqual([{ who: a(1), parts: 1 }, { who: a(3), parts: 2 }]);
    expect(await stillOwed(chain({ waiting: { [a(2)]: true } }).c, "fund", DESK, 4n, [a(1), a(2)])).toEqual([{ who: a(2), parts: 1 }]);
    expect(await stillOwed(chain().c, "fund", DESK, 4n, [])).toEqual([]);
  });
});

const people = (n: number, parts = 1): Owed[] => Array.from({ length: n }, (_, i) => ({ who: a(i + 1), parts }));
describe("handing it out", () => {
  it("never puts more in one transaction than Zama allows", () => {
    expect(AT_ONCE).toBe(6);
    expect(thisTime(people(9))).toHaveLength(6); expect(thisTime(people(9, 2))).toHaveLength(3); expect(thisTime([...people(5), { who: a(8), parts: 2 }])).toHaveLength(5); expect(thisTime([])).toEqual([]);
  });
  it("asks the desk to pay each wallet, and lets one be skipped", () => {
    const call = handOut("vault", DESK, 4n, people(2)) as unknown as { address: Address; gas: bigint }, parts = inside(call as unknown as Call);
    expect(call.address).toBe(BUNDLER); expect(call.gas).toBe(2_400_000n);
    expect(parts.map((p) => [p.target, p.allowFailure])).toEqual([[DESK, true], [DESK, true]]);
    expect(parts.map((p) => decodeFunctionData({ abi: payAbi, data: p.callData }))).toEqual([1, 2].map((n) => ({ functionName: "claim", args: [4n, a(n)] })));
  });
  it("gives a fund's money back when the batch was called off, and never asks for more gas than a transaction may have", () => {
    const off = (kind: "vault" | "fund") => decodeFunctionData({ abi: payAbi, data: inside(handOut(kind, DESK, 4n, people(1), { off: true }))[0].callData }).functionName;
    expect([off("fund"), off("vault")]).toEqual(["giveBack", "claim"]);
    expect((handOut("vault", DESK, 4n, people(40), { first: "0x1234" }) as unknown as { gas: bigint }).gas).toBeLessThan(16_777_216n);
  });
  const finish = { address: DESK, abi: vaultDeskAbi, functionName: "finish", args: [4n, 45_000_000n, "0x", 0n, "0x"] } as unknown as Call, data = encodeFunctionData(finish as never);
  const desk = { kind: "vault" as const, desk: DESK, id: 4n };
  it("opens the batch first, and nothing happens if that fails", async () => {
    const { c } = chain({ waiting: { [a(1)]: [true, one, zero], [a(2)]: [true, one, zero] } }), parts = inside(await (openAndPay(c, ME, desk, [a(1), a(2)], async () => ({ call: finish })).call as () => Promise<Call>)());
    expect(parts.map((p) => p.allowFailure)).toEqual([false, true, true]); expect(parts[0].callData).toBe(data);
  });
  it("only opens it when nobody can say who is in, and says the contract's own reason when it can't", async () => {
    const run = (c: never, who: Address[] | null) => (openAndPay(c, ME, desk, who, async () => ({ call: finish })).call as () => Promise<Call>)();
    expect(await run(chain().c, null)).toBe(finish); expect(await run(chain().c, [])).toBe(finish);
    await expect(run(chain({ refuses: "AlreadyClosed", waiting: { [a(1)]: [true, one, zero] } }).c, [a(1)])).rejects.toThrow("AlreadyClosed");
  });
  const log = (who: Address, id = 4n, address = DESK) => ({ address, topics: [one, pad(toHex(id)), pad(who)], data: "0x" }) as never;
  it("counts what the desk really paid, and says so", async () => {
    expect(paidIn({ logs: [log(a(1)), log(a(1)), log(a(2)), log(a(3), 5n), log(a(3), 4n, a(7)), log(a(9))] }, DESK, 4n, [a(1), a(2), a(3)])).toBe(2);
    expect([said(3, 3), said(2, 3), said(0, 3)]).toEqual(["Done. Everyone has their part, still sealed.", "Done. 2 of 3 wallets have their part. The rest can be handed out below.", "Done. Everyone can collect their part."]);
    const s = openAndPay(chain({ waiting: { [a(1)]: [true, one, zero] } }).c, ME, desk, [a(1)], async () => ({ call: finish }));
    await (s.call as () => Promise<Call>)(); expect(s.after!({ logs: [log(a(1))] } as never)).toMatch(/Everyone has their part/);
    expect(openAndPay(chain().c, ME, desk, null, async () => ({ call: finish })).after!({ logs: [] } as never)).toBeUndefined();
  });
  it("won't make anyone sign when nobody is waiting any more", async () => {
    const run = (waiting: Record<string, unknown>) => (payTheRest(chain({ waiting }).c, desk, [a(1), a(2)]).call as () => Promise<Call>)();
    await expect(run({ [a(1)]: [false, zero, zero] })).rejects.toThrow(/Nobody is waiting/);
    expect(inside(await run({ [a(2)]: [true, one, zero] }))).toHaveLength(1);
  });
});

describe("handing out, in the words you check before you sign", () => {
  knowSide(cleanSide({ chainId: deployment.chainId, block: 5, money: a(0xc1), funds: { "money-market": { units: a(0xc2), buy: BUY, exit: a(0xe1) } }, vault: { shares: a(0xc3), desk: DESK } }));
  const bundle = (calls: object[], value = 0n) => plainCall({ from: ME, to: BUNDLER, value, data: encodeFunctionData({ abi: bundlerAbi, functionName: "aggregate3", args: [calls as never] }) });
  const pay = (who: Address, { desk = DESK, id = 4n, fn = "claim" as "claim" | "giveBack" } = {}) => ({ target: desk, allowFailure: true, callData: encodeFunctionData({ abi: payAbi, functionName: fn, args: [id, who] }) });
  const opens = { target: DESK, allowFailure: false, callData: encodeFunctionData({ abi: vaultDeskAbi, functionName: "finish", args: [4n, 45_000_000n, "0x", 0n, "0x"] }) };
  const total = { target: BUY, allowFailure: false, callData: encodeFunctionData({ abi: deskAbi, functionName: "dispatchBatchCallback", args: [4n, 1_620_000_000n, "0x"] }) };
  it("says which desk, which batch and which wallets, and that every amount is sealed", () => {
    const w = bundle([pay(a(1)), pay(a(2))]);
    expect(w).toMatchObject({ action: "Hand out a batch", warn: undefined }); expect(w.lines.slice(0, 2)).toEqual([["Desk", "Stablecoin Vault private orders"], ["Batch", "4"]]);
    expect(w.lines[2][0]).toBe("Who gets paid (2)"); expect(w.lines[3]).toEqual(["Each amount", expect.stringMatching(/Nobody can read it/)]);
  });
  it("shows the one figure that opens with it", () => {
    expect(bundle([opens, pay(a(1))])).toMatchObject({ action: "Open one figure, and hand out the batch", lines: expect.arrayContaining([["What opened", "45 USDT more going in"]]) });
    expect(bundle([total, pay(a(1), { desk: BUY })]).lines).toEqual(expect.arrayContaining([["What opened", "1,620 USDT in all"]]));
    expect(bundle([pay(a(1), { desk: BUY, fn: "giveBack" })])).toMatchObject({ action: "Hand out a batch", warn: undefined });
  });
  it("warns about anything else that rides along", () => {
    const odd = /can’t tell what all of this does/, take = { target: a(0xc1), allowFailure: true, callData: encodeFunctionData({ abi: payAbi, functionName: "claim", args: [4n, a(1)] }) }, leave = { target: DESK, allowFailure: true, callData: encodeFunctionData({ abi: vaultDeskAbi, functionName: "takeBack" }) };
    for (const w of [bundle([pay(a(1)), take]), bundle([pay(a(1)), pay(a(2), { id: 5n })]), bundle([pay(a(1)), leave]), bundle([opens, opens, pay(a(1))]), bundle([opens]), bundle([pay(a(1))], 1n), bundle([pay(a(1)), pay(a(2), { desk: BUY })]), bundle([{ ...pay(a(1)), callData: "0x1234" }]), bundle([pay(a(1), { desk: a(77) })])]) expect(w.warn).toMatch(odd);
  });
  it("takes nothing out of the wallet that pays the fee, but only for our own desks", () => {
    expect([isDesk(DESK), isDesk(BUY), isDesk(a(0xe1)), isDesk(a(0xc1)), isDesk(a(77))]).toEqual([true, true, true, false, false]);
    const out = (target: Address) => dollarsOut(ME, { address: BUNDLER, abi: bundlerAbi as unknown as Abi, functionName: "aggregate3", args: [[pay(a(1), { desk: target })]] }, () => 1);
    expect([out(DESK), out(BUY), out(a(77)), out(a(0xc1))]).toEqual([0, 0, null, null]);
  });
});
vi.setConfig({ testTimeout: 10_000 });
