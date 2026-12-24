import { describe, expect, it } from "vitest";
import { apyFromBlockRate, fromUsd, limitUsed, loopApy, ONE, toUsd, venusMessage } from "./venus";

const U = (n: number) => BigInt(Math.round(n * 1e6));
const PRICE = 10n ** 30n; // $1 for a 6-decimal token

describe("venus rates and values", () => {
  it("turns a per-block rate into a yearly percentage", () => {
    expect(apyFromBlockRate(0n)).toBe(0);
    // 2.59% a year is about 0.02557 / (192,000 * 365) per block
    expect(apyFromBlockRate(BigInt(Math.round((0.02557 / (192_000 * 365)) * 1e18)))).toBeCloseTo(2.59, 1);
  });
  it("converts to dollars and back with the oracle's price, including a price that isn't $1", () => {
    expect(toUsd(U(100), PRICE)).toBe(100n * ONE);
    expect(toUsd(U(100), PRICE / 2n)).toBe(50n * ONE);
    expect(fromUsd(50n * ONE, PRICE / 2n)).toBe(U(100));
    expect(fromUsd(1n, 0n)).toBe(0n);
  });
  it("reports how much of the limit is used", () => {
    expect(limitUsed(0n, 0n)).toBeNull();
    expect(limitUsed(1n, 0n)).toBe(100);
    expect(limitUsed(25n * ONE, 100n * ONE)).toBe(25);
    expect(limitUsed(120n * ONE, 100n * ONE)).toBe(120);
  });
  it("explains a refusal instead of calling it a success", () => {
    expect(venusMessage(0n)).toBe("");
    for (const c of [3n, 9n, 13n, 14n, 99n]) expect(venusMessage(c).length).toBeGreaterThan(20);
  });
});

describe("loop", () => {
  it("shows a loss when the loan costs more than savings earn", () => {
    expect(loopApy(1, 2.59, 4.41)).toBeCloseTo(2.59);
    expect(loopApy(3, 2.59, 4.41)).toBeCloseTo(-1.05);
    expect(loopApy(3, 5, 4)).toBeCloseTo(7);
  });
});
