import { decodeFunctionData, encodeFunctionData } from "viem";
import { describe, expect, it } from "vitest";
import { deployment } from "./deployment";
import { plainCall } from "./plainly";
import { BNB_FIRST, heldFrom, MANAGER, managerAbi, putIn, rangeOf, shownPrice, snap, startAt, T0, T1, takeFees, takeOut, testTrade, ticksOf, unpair, which } from "./pool3";
import { amountsFor, around, beside, EVERY, fmtPrice, liquidityFor, sqrtAt } from "./range";
import { WBNB } from "./swap";

const ME = "0x1111111111111111111111111111111111111111" as const, one = 10n ** 18n;
const read = (d: readonly `0x${string}`[]) => d.map((data) => decodeFunctionData({ abi: managerAbi, data }));

describe("the testnet pool", () => {
  it("puts the coins in PancakeSwap's order", () => {
    expect(BigInt(T0) < BigInt(T1)).toBe(true);
    expect([T0, T1].sort()).toEqual([WBNB, deployment.stable].sort());
  });
  it("shows prices as USDT for one BNB, whichever coin comes first", () => {
    expect(shownPrice(startAt(453.9))).toBeCloseTo(453.9, 6);
    expect(Math.abs(snap(500) / 500 - 1)).toBeLessThan(0.0026);
    expect([snap(0), snap(Infinity)]).toEqual([0, Infinity]);
    expect(snap(snap(512))).toBeCloseTo(snap(512), 9);
  });
  it("turns a range into ticks and back", () => {
    const r = { lo: snap(410), hi: snap(545) }, [a, b] = ticksOf(r), back = rangeOf(a, b);
    expect(a).toBeLessThan(b);
    expect(a % 50 === 0 && b % 50 === 0).toBe(true);
    expect(back.lo).toBeCloseTo(r.lo, 8);
    expect(back.hi).toBeCloseTo(r.hi, 8);
    expect(rangeOf(...ticksOf(EVERY))).toEqual(EVERY);
  });
  it("opens the pool only when nobody has, and always pays spare BNB back", () => {
    const now = startAt(454), range = around(454, 20), [lo, hi] = ticksOf(range);
    const usdt = beside(one / 10n, which("bnb"), now, sqrtAt(lo), sqrtAt(hi))!;
    const p = { me: ME, bnb: one / 10n, usdt, now, range, slip: 1, until: 99n };
    expect(read(putIn({ ...p, open: false })).map((x) => x.functionName)).toEqual(["createAndInitializePoolIfNecessary", "mint", "refundETH"]);
    const [mint] = read(putIn({ ...p, open: true }));
    const m = (mint.args as readonly [{ recipient: string; amount0Min: bigint; amount1Min: bigint; amount0Desired: bigint; amount1Desired: bigint }])[0];
    expect(m.recipient).toBe(ME);
    // In a range of 20% either side, a price that moves 1% changes how much of each coin fits by about 11%.
    for (const part of [Number(m.amount0Min) / Number(m.amount0Desired), Number(m.amount1Min) / Number(m.amount1Desired)]) {
      expect(part).toBeGreaterThan(0.87);
      expect(part).toBeLessThan(0.91);
    }
    // About 45 USDT goes beside 0.1 BNB in an even range.
    expect(Number(usdt) / 1e18).toBeGreaterThan(40);
    expect(Number(usdt) / 1e18).toBeLessThan(51);
  });
  it("needs one coin only when the range is away from today's price", () => {
    const now = startAt(454), above = ticksOf({ lo: 500, hi: 600 }), below = ticksOf({ lo: 300, hi: 400 });
    expect(beside(one, which("bnb"), now, sqrtAt(above[0]), sqrtAt(above[1]))).toBe(0n);
    expect(beside(one, which("usdt"), now, sqrtAt(above[0]), sqrtAt(above[1]))).toBeNull();
    expect(beside(one, which("usdt"), now, sqrtAt(below[0]), sqrtAt(below[1]))).toBe(0n);
    expect(beside(one, which("bnb"), now, sqrtAt(below[0]), sqrtAt(below[1]))).toBeNull();
    expect(read(putIn({ me: ME, bnb: 0n, usdt: one, now, open: true, range: { lo: 300, hi: 400 }, slip: 1, until: 9n })).map((x) => x.functionName)).toEqual(["mint"]);
  });
  it("takes everything out to your own wallet and closes the position", () => {
    const now = startAt(454), [lo, hi] = ticksOf(around(454, 20)), a = sqrtAt(lo), b = sqrtAt(hi);
    const l = liquidityFor(...(BNB_FIRST ? [one, 500n * one] as const : [500n * one, one] as const), now, a, b), h = heldFrom(7n, lo, hi, l, now, [3n, 4n]);
    expect(h.inRange).toBe(true);
    expect({ bnb: h.bnb, usdt: h.usdt }).toEqual(unpair(amountsFor(l, now, a, b)));
    expect({ bnb: h.feeBnb, usdt: h.feeUsdt }).toEqual(unpair([3n, 4n]));
    const calls = read(takeOut({ me: ME, h, now, slip: 1, until: 9n }));
    expect(calls.map((x) => x.functionName)).toEqual(["decreaseLiquidity", "collect", "unwrapWETH9", "sweepToken", "burn"]);
    expect((calls[2].args as readonly unknown[])[1]).toBe(ME);
    expect((calls[3].args as readonly unknown[])[2]).toBe(ME);
    const least = (calls[2].args as readonly [bigint])[0];
    expect(least < h.bnb && least > (h.bnb * 8n) / 10n).toBe(true);
  });
});

describe("saying what a pool request does", () => {
  const now = startAt(454), range = { lo: snap(410), hi: snap(545) }, OTHER = "0x2222222222222222222222222222222222222222" as const;
  const say = (data: readonly `0x${string}`[], value = 0n) => plainCall({ from: ME, to: MANAGER, data: encodeFunctionData({ abi: managerAbi, functionName: "multicall", args: [data] }), value });
  const add = putIn({ me: ME, bnb: one / 10n, usdt: 45n * one, now, open: false, range, slip: 1, until: 9n });
  const held = heldFrom(7n, ...ticksOf(range), 10n ** 19n, now, [0n, 0n]);
  it("reads putting in, with the range in prices people know", () => {
    const p = say(add, one / 10n);
    expect(p).toMatchObject({ action: "Add to a pool", place: "PancakeSwap price ranges", warn: undefined });
    expect(p.lines).toEqual([["You put in up to", "0.1 test BNB and 45 USDT"], ["Earns while one BNB costs", `${fmtPrice(range.lo)} to ${fmtPrice(range.hi)} USDT`], ["Opens the pool at", "454 USDT for one BNB"]]);
    expect(say(putIn({ me: ME, bnb: 0n, usdt: one, now, open: true, range: EVERY, slip: 1, until: 9n })).lines[1]).toEqual(["Earns while one BNB costs", "Any price"]);
  });
  it("reads taking out and collecting", () => {
    expect(say(takeOut({ me: ME, h: held, now, slip: 1, until: 9n }))).toMatchObject({ action: "Take everything out of a pool", warn: undefined });
    expect(say(takeFees(ME, held))).toMatchObject({ action: "Collect your fees", warn: undefined, lines: [["Position", "Number 7"], ["You get", "All the fees it has earned so far"]] });
  });
  it("says so when the money would go to someone else", () => {
    expect(say(takeOut({ me: OTHER, h: held, now, slip: 1, until: 9n }))).toMatchObject({ warn: "This goes to another wallet, not to yours." });
    expect(say(putIn({ me: OTHER, bnb: one, usdt: one, now, open: true, range, slip: 1, until: 9n }), one).lines).toContainEqual(["Goes to", OTHER]);
  });
  it("never puts a bundle into words if anything in it is out of place", () => {
    const out = takeOut({ me: ME, h: held, now, slip: 1, until: 9n }), theirs = takeOut({ me: OTHER, h: held, now, slip: 1, until: 9n }), next = takeOut({ me: ME, h: { ...held, id: 8n }, now, slip: 1, until: 9n });
    for (const bad of [[...out, theirs[1]], [out[0], out[1], out[2], theirs[3], out[4]], [out[0], next[1], out[2], out[3], out[4]], [...out.slice(0, 4), next[4]], [...add, out[3]], [out[4]], ["0xdeadbeef" as const], []]) expect(say(bad).warn).toMatch(/can’t tell/);
    // Money sent along with a bundle that doesn't use it, or a different amount from the one it names.
    expect(say(out, one).warn).toMatch(/can’t tell/);
    expect(say(add, one).warn).toMatch(/isn’t the amount/);
  });
  it("reads the test trade", () => {
    const t = testTrade(ME, one / 100n, 4n * one, 9n), data = encodeFunctionData({ abi: t.abi, functionName: t.functionName, args: t.args });
    expect(plainCall({ from: ME, to: t.address, data, value: t.value })).toEqual({ action: "Trade through a pool", place: "PancakeSwap v3", lines: [["You give", "0.01 tBNB"], ["You get at least", "4 USDT"]], warn: undefined });
  });
});
