import { describe, expect, it } from "vitest";
import type { Address } from "viem";
import { bothArgs, defiAt, defiOf, lineAt, outSteps, partOf, putSteps, shiftSteps, snap, splitOf, STEP, toCross, unitsFor, unitsWorth, worthAt } from "./both";
import { deployment } from "./deployment";
import { wholeOf } from "./flow";
import { withSlippage } from "./format";
import { doesWhat, isKnown, knowBoth, nameOf } from "./plainly";

const E = 10n ** 18n, both = "0x00000000000000000000000000000000000b0123" as Address, me = "0x00000000000000000000000000000000000b0456" as Address, fund = deployment.funds.find((f) => f.key === "money-market")!;
const calls = (steps: ReturnType<typeof putSteps>) => steps.map((s) => s.call as { address: Address; functionName: string; args?: readonly unknown[] });

describe("splitting an amount", () => {
  it("gives each side its part, and the two always add up to what was typed", () => {
    expect(splitOf(1000n * E, 60)).toEqual({ vault: 600n * E, fund: 400n * E });
    for (let i = 1n, n = 7n; i < 400n; i++, n = (n * 48271n) % 2147483647n) {
      const all = n * 10n ** (i % 14n) + i, defi = Number(i % 21n) * STEP, { vault, fund: rest } = splitOf(all, defi);
      expect(vault + rest).toBe(all); expect(vault >= 0n && rest >= 0n).toBe(true);
      if (defi === 0) expect(vault).toBe(0n);
      if (defi === 100) expect(rest).toBe(0n);
    }
  });
  it("never says all or nothing when that isn't quite true", () => {
    expect(defiOf(0n, 0n)).toBeNull(); expect(defiOf(5n, 0n)).toBe(100); expect(defiOf(0n, 5n)).toBe(0);
    expect(defiOf(999_999n, 1n)).toBe(99); expect(defiOf(1n, 999_999n)).toBe(1);
    expect(defiOf(600n, 400n)).toBe(60); expect(defiOf(2n, 1n)).toBe(67); expect(defiOf(1n, 2n)).toBe(33);
  });
  it("works out what has to cross over to get to another split", () => {
    expect(toCross(600n * E, 400n * E, 60)).toBe(0n);
    expect(toCross(600n * E, 400n * E, 40)).toBe(200n * E);
    expect(toCross(600n * E, 400n * E, 85)).toBe(-250n * E);
    expect(toCross(600n * E, 400n * E, 0)).toBe(600n * E); expect(toCross(600n * E, 400n * E, 100)).toBe(-400n * E);
    // Moving that much really gets you there.
    for (const defi of [0, 5, 35, 50, 95, 100]) { const x = toCross(777n * E, 223n * E, defi); expect(defiOf(777n * E - x, 223n * E + x)).toBe(defi); }
  });
  it("does the fund's own sum: the fee comes off first, and it never rounds up", () => {
    expect(unitsFor(400n * E, 1_000_400_000_000_000_000n, 25)).toEqual({ fee: E, units: 398_840_463_814_474_210_315n });
    expect(unitsFor(400n * E, E, 0)).toEqual({ fee: 0n, units: 400n * E });
    expect(unitsWorth(100n * E, 2n * E, 1000n * E)).toBe(50n * E); expect(unitsWorth(100n * E, 2n * E, 30n * E)).toBe(30n * E);
    // Worth is rounded down, so asking for all of it would leave a few millionths of a millionth behind.
    const all = 1_234_567_890_123_456_789n, nav = 1_025_400_000_000_000_000n; expect(unitsWorth(worthAt(all, nav), nav, all)).toBe(all);
    expect(worthAt(50n * E, 2n * E)).toBe(100n * E); expect([0, 25, 100].map((p) => partOf(8n, p))).toEqual([0n, 2n, 8n]);
  });
});

describe("the line on the moon", () => {
  it("lands where you put it, and every place on it can be reached", () => {
    for (let p = STEP; p < 100; p += STEP) expect(defiAt(lineAt(p))).toBe(p);
    expect(defiAt(-112)).toBe(0); expect(defiAt(112)).toBe(100); expect(defiAt(-1000)).toBe(0); expect(defiAt(1000)).toBe(100);
    expect([-3, 2, 3, 57.4, 57.6, 98, 104].map(snap)).toEqual([0, 0, 5, 55, 60, 100, 100]);
  });
  it("only moves right as the DeFi side grows, and is off the moon at both ends", () => {
    for (let p = 0; p < 100; p += STEP) expect(lineAt(p + STEP)).toBeGreaterThan(lineAt(p));
    expect(Math.abs(lineAt(0))).toBeGreaterThan(118); expect(lineAt(100)).toBeGreaterThan(118);
  });
});

describe("the steps you sign", () => {
  const units = unitsFor(400n * E, E, 25).units, put = { both, fund, vault: 600n * E, money: 400n * E, minShares: withSlippage(600n * 10n ** 24n), minUnits: withSlippage(units), allowed: 0n, listed: true };
  it("asks for the exact amount once, then splits it", () => {
    const c = calls(putSteps(put));
    expect(c.map((x) => x.functionName)).toEqual(["approve", "put"]);
    expect(c[0]).toMatchObject({ address: deployment.stable, args: [both, 1000n * E] });
    expect(c[1]).toMatchObject({ address: both, args: [600n * E, put.minShares, fund.router, 400n * E, put.minUnits] });
  });
  it("adds the demo check only for a fund, and leaves out a permission that's already there", () => {
    expect(calls(putSteps({ ...put, listed: false })).map((x) => x.functionName)).toEqual(["selfCertify", "approve", "put"]);
    expect(calls(putSteps({ ...put, listed: false, vault: 1000n * E, money: 0n })).map((x) => x.functionName)).toEqual(["approve", "put"]);
    expect(calls(putSteps({ ...put, allowed: 1000n * E })).map((x) => x.functionName)).toEqual(["put"]);
    expect(calls(putSteps({ ...put, allowed: 1000n * E - 1n })).map((x) => x.functionName)).toEqual(["approve", "put"]);
  });
  it("moves from the vault with permission for those shares only", () => {
    const c = calls(shiftSteps({ both, fund, shares: 5n * 10n ** 24n, minUnits: 1n, allowed: 0n, listed: true }));
    expect(c.map((x) => x.functionName)).toEqual(["approve", "shift"]);
    expect(c[0]).toMatchObject({ address: deployment.vault, args: [both, 5n * 10n ** 24n] }); expect(c[1]).toMatchObject({ address: both, args: [5n * 10n ** 24n, fund.router, 1n] });
  });
  it("takes money out without going through us: the vault first, then one request for each fund", () => {
    const id = `0x${"1".repeat(64)}` as const, all = deployment.funds.map((f, i) => ({ fund: f, units: BigInt(i) * E, id }));
    const c = calls(outSteps({ me, shares: 7n, funds: all }));
    expect(c.map((x) => x.functionName)).toEqual(["redeem", "requestRedeem", "requestRedeem"]);
    expect(c[0]).toMatchObject({ address: deployment.vault, args: [7n, me, me] }); expect(c.some((x) => x.address === both)).toBe(false);
    expect(outSteps({ me, shares: 0n, funds: [] })).toEqual([]);
  });
  it("never asks for an unlimited permission", () => {
    for (const steps of [putSteps(put), shiftSteps({ both, fund, shares: 9n, minUnits: 0n, allowed: 0n, listed: false })]) for (const c of calls(steps).filter((x) => x.functionName === "approve")) expect(c.args![1] as bigint).toBeLessThan(10n ** 30n);
  });
  it("is made with our vault and every fund, and nothing else", () => expect(bothArgs()).toEqual([deployment.vault, deployment.funds.map((f) => f.router)]));
});

describe("what the approval window says", () => {
  const units = unitsFor(400n * E, E, 25).units, say = (call: unknown) => doesWhat(me, call)!, put = { both, fund, vault: 600n * E, money: 400n * E, minShares: 599n * 10n ** 24n, minUnits: units, allowed: 0n, listed: true };
  it("doesn't know it before it's published, and names it after", () => {
    expect(isKnown(both)).toBe(false); expect(say(putSteps(put)[1].call).warn).toMatch(/isn’t on Bulan’s list/);
    knowBoth(both); expect(isKnown(both)).toBe(true); expect(nameOf(both)).toBe("Both Sides");
  });
  it("spells out both halves, and the least you get for each", () => {
    const [ok, go] = putSteps(put).map((s) => say(s.call));
    expect(ok.lines.flat().join(" ")).toContain("1,000"); expect(ok.warn).toBeUndefined();
    expect(go).toMatchObject({ action: "Put money on both sides", place: "Both Sides", known: true, warn: undefined });
    expect(go.lines.map(([k]) => k)).toEqual(["Into the vault", "Into the Money Market Fund", "You get at least"]); expect(go.lines[2][1]).toMatch(/^\d[\d,.…]* vault shares and \d[\d,.…]* units$/);
  });
  it("uses simpler words when it all goes to one side", () => {
    expect(say(putSteps({ ...put, vault: 1000n * E, money: 0n })[1].call)).toMatchObject({ action: "Put money in the vault", lines: [["Into the vault", expect.stringContaining("1,000")], ["You get at least", expect.stringMatching(/vault shares$/)]] });
    expect(say(putSteps({ ...put, vault: 0n, money: 1000n * E })[1].call)).toMatchObject({ action: "Buy fund units", lines: [["Into the Money Market Fund", expect.stringContaining("1,000")], ["You get at least", expect.any(String)]] });
  });
  it("says what moves when a split changes, and warns about a fund that isn't ours", () => {
    const move = shiftSteps({ both, fund, shares: 5n * 10n ** 24n, minUnits: 4n * E, allowed: 0n, listed: true })[1].call;
    expect(say(move)).toMatchObject({ action: "Move money from the vault into a fund", warn: undefined, lines: [["You give back", expect.stringContaining("5 vault shares")], ["It buys", "Money Market Fund"], ["You get at least", expect.stringContaining("4")]] });
    const other = putSteps({ ...put, fund: { ...fund, router: me } })[1].call; expect(say(other).warn).toBe("This fund isn’t on Bulan’s list.");
  });
  it("lists every part when money comes out of more than one place", () => {
    const id = `0x${"1".repeat(64)}` as const, flow = (s: ReturnType<typeof outSteps>) => s.map((x) => ({ label: x.label, note: x.note ?? "", part: x.part, does: doesWhat(me, x.call) }));
    const all = flow(outSteps({ me, shares: 12n * 10n ** 24n, funds: [{ fund, units: 5n * E, id }, { fund: deployment.funds[2], units: 7n * E, id }] }));
    expect(wholeOf(all, 2)).toMatchObject({ known: true, warn: undefined, place: "3 contracts", lines: [["From the vault", "12 vault shares"], ["From the Money Market Fund", "5 units"], ["From the Government Bond Fund", "7 units"]] });
    const one = flow(outSteps({ me, shares: 0n, funds: [{ fund, units: 5n * E, id }] })); expect(wholeOf(one, 0)).toEqual(one[0].does);
    const usual = [{ label: "Approve", note: "", does: doesWhat(me, putSteps(put)[0].call) }, { label: "Split it", note: "", does: doesWhat(me, putSteps(put)[1].call) }]; expect(wholeOf(usual, 1)).toEqual(usual[1].does);
  });
});
