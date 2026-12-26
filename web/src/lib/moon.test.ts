import { decodeFunctionData, zeroAddress } from "viem";
import { describe, expect, it } from "vitest";
import { earned, feeAfter, FULL, FULL_MOONS, fullness, inGroups, isFullMoon, MOON, moonAbi, nextFullMoon, nightsFrom, partOf, PAY_AT_ONCE, PRICE, settleAndPay, sharesFor, worthAt, nightState } from "./moon";

const at = (s: string) => Date.parse(s) / 1000;
describe("when payday is", () => {
  it("follows the real moon, about 29 and a half days apart", () => {
    for (let i = 1; i < FULL_MOONS.length; i++) { const gap = (FULL_MOONS[i] - FULL_MOONS[i - 1]) / 86_400; expect(gap).toBeGreaterThan(29.2); expect(gap).toBeLessThan(29.9); }
    expect((FULL_MOONS.at(-1)! - FULL_MOONS[0]) / (FULL_MOONS.length - 1) / MOON).toBeCloseTo(1, 2);
  });
  it("practises every evening on testnet until the first full moon, and never twice on that day", () => {
    const now = at("2026-12-27T04:00:00Z"), n = nightsFrom(now); expect(new Date(n[0] * 1000).toISOString()).toBe("2026-12-27T12:17:00.000Z");
    const first = n.findIndex((x) => isFullMoon(x)); expect(new Date(n[first] * 1000).toISOString()).toBe("2027-01-22T12:17:00.000Z"); expect(new Date(n[first - 1] * 1000).toISOString()).toBe("2027-01-21T12:17:00.000Z");
    expect(n.slice(first)).toEqual(FULL_MOONS); expect(n.every((x, i) => i === 0 || x > n[i - 1])).toBe(true); expect(n.every((x) => x > now + 3_600)).toBe(true);
  });
  it("skips an evening that's less than an hour away, and moons that are over", () => {
    expect(new Date(nightsFrom(at("2026-12-27T11:30:00Z"))[0] * 1000).toISOString()).toBe("2026-12-28T12:17:00.000Z");
    const later = nightsFrom(at("2027-02-25T00:00:00Z")); expect(later.filter(isFullMoon)).toEqual(FULL_MOONS.slice(2)); expect(nextFullMoon(at("2027-02-25T00:00:00Z"))).toBe(FULL_MOONS[2]);
    expect(nextFullMoon(at("2028-03-01T00:00:00Z"))).toBeGreaterThan(at("2028-03-01T00:00:00Z"));
  });
});
describe("the sums, as the contract does them", () => {
  const price = (PRICE * 10_250n) / 10_000n;
  it("counts only what's above the cost as interest", () => {
    expect(worthAt(1_000_000_000n, price)).toBe(1_024_999_999n); expect(earned(1_000_000_000n, 1_000_000_000n, price)).toBe(24_999_999n); expect(earned(1_000_000_000n, 1_100_000_000n, price)).toBe(0n);
    expect(sharesFor(1_025_000_000n, price)).toBeLessThanOrEqual(1_000_000_000n); expect(1_000_000_000n - sharesFor(1_025_000_000n, price)).toBeLessThan(3n); expect(sharesFor(5n, 0n)).toBe(0n);
  });
  it("takes a tenth of the interest at first, and half of that once the moon is full", () => {
    expect([0, 6, 12, 23, 24, 90].map((m) => feeAfter(m))).toEqual([1_000, 875, 750, 521, 500, 500]); expect(partOf(20_080_000n, 1_000)).toBe(2_007_999n);
    expect(fullness(0, 5)).toBe(0); expect(fullness(1_000, 1_000 + 12 * MOON)).toBeCloseTo(0.5, 6); expect(fullness(1_000, 1_000 + 99 * FULL * MOON)).toBe(1);
  });
});
describe("a payday in as few transactions as possible", () => {
  it("opens one total and pays five people with it, skipping nobody by accident", () => {
    const moon = "0x1111111111111111111111111111111111111111", who = Array.from({ length: 7 }, (_, i) => `0x${String(i + 1).padStart(40, "2")}` as `0x${string}`), c = settleAndPay(moon, 3, 1, 55n, "0xabcd", who) as unknown as { args: [{ target: string; allowFailure: boolean; callData: `0x${string}` }[]]; gas: bigint };
    const calls = c.args[0].map((x) => ({ ...x, f: decodeFunctionData({ abi: moonAbi, data: x.callData }) })); expect(calls.map((x) => x.f.functionName)).toEqual(["settle", ...Array(PAY_AT_ONCE).fill("pay")]);
    expect(calls[0].allowFailure).toBe(false); expect(calls[0].f.args).toEqual([3, 1, 55n, "0xabcd"]); expect(calls[1].f.args).toEqual([3, [who[0]]]); expect(c.gas).toBeLessThan(16_777_216n); expect(inGroups(who, 4).map((g) => g.length)).toEqual([4, 3]); expect(zeroAddress).toMatch(/^0x0+$/);
  });
});

describe("how far a payday is", () => {
  it("is done when nothing is waiting to be opened and nobody is waiting to be paid", () => {
    expect([0, 1, 2].map((n) => nightState(n, ["opening", "none"], 3))).toEqual(["waiting", "counting", "closing"]);
    expect(nightState(2, ["paid", "none", "off"], 0)).toBe("done"); expect(nightState(2, ["paid", "opening"], 0)).toBe("closing"); expect(nightState(2, ["paid"], 1)).toBe("closing"); expect(nightState(0, ["none"], 0)).toBe("waiting"); expect(nightState(1, [], 0)).toBe("counting");
  });
});
