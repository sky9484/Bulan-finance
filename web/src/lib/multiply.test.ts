import { describe, expect, it } from "vitest";
import { breakEven, dropToSale, maxTimes, parseMultiply } from "./multiply";

const v = (underlyingSymbol: string, supplyApy: string, borrowApy: string, cf: number, o: object = {}) => ({ underlyingSymbol, supplyApy, borrowApy, collateralFactorMantissa: String(cf * 1e18), liquidityCents: "5000000000", isListed: true, isBorrowable: true, canBeCollateral: true, ...o });
const VENUS = { result: [v("sUSDe", "0", "0", 0.75, { isBorrowable: false }), v("USDT", "2.22", "4.08", 0.8), v("U", "1.73", "3.51", 0.75), v("BNB", "0.01", "0.18", 0.8), v("slisBNB", "0", "0", 0.72, { isBorrowable: false })] };
const LLAMA = { data: [{ pool: "66985a81-9c51-46ca-9977-42b4fe7bc6df", apy: 5.1 }, { pool: "50bb5f69-85ea-4f70-81da-3661a1633fc4", apy: 0.77 }] };
const l = (o: object) => ({ id: `0x${"a".repeat(64)}`, collateral: "slisBNB", loan: "BNB", lltv: "0.965", rate: "0.0012", liquidityUsd: "72100504", termType: 0, ...o });

describe("Multiply pairs", () => {
  it("takes the loan's cost away from what the savings earn", () => {
    const p = parseMultiply(VENUS, null, LLAMA).find((x) => x.id === "venus-susde-u")!;
    expect(p).toMatchObject({ save: "sUSDe", borrow: "U", earns: 5.1, costs: 3.51, times: 3 });
    expect(p.result).toBeCloseTo(3 * 5.1 - 2 * 3.51, 8);
  });
  it("only pairs coins of the same kind, and puts the best first", () => {
    const p = parseMultiply(VENUS, { data: { list: [l({})] } }, LLAMA);
    expect(p.every((x) => (x.kind === "bnb") === (x.borrow === "BNB"))).toBe(true);
    expect(p.map((x) => x.result)).toEqual([...p.map((x) => x.result)].sort((a, b) => b - a));
    expect(p.some((x) => x.result < x.plain)).toBe(true); // a pair that loses still shows
  });
  it("leaves a coin out when its own yield is missing, instead of calling it zero", () => {
    expect(parseMultiply(VENUS, { data: { list: [l({})] } }, { data: [] }).map((x) => x.save)).toEqual(["USDT"]);
  });
  it("keeps the best open-ended Lista market, and skips dated and empty ones", () => {
    const p = parseMultiply(null, { data: { list: [l({ rate: "0.005" }), l({}), l({ rate: "0", termType: 1 }), l({ rate: "0", liquidityUsd: "12661" }), l({ lltv: "x" }), l({ loan: "ETH" }), null] } }, LLAMA);
    expect(p).toHaveLength(1);
    expect(p[0].costs).toBeCloseTo(0.12, 8);
    expect(p[0].times).toBe(5);
  });
  it("skips loans nobody can take and answers it can't read", () => {
    expect(parseMultiply({ result: [v("sUSDe", "0", "0", 0.75), v("USDT", "2", "4", 0.8, { isBorrowable: false })] }, null, LLAMA)).toEqual([]);
    for (const bad of [null, {}, { result: 5 }, { result: [null, {}] }]) expect(parseMultiply(bad, bad, bad)).toEqual([]);
  });
  it("knows its limits", () => {
    expect(maxTimes(0.75)).toBe(3);
    expect(maxTimes(0.915)).toBe(5);
    expect(breakEven(5.1, 3)).toBeCloseTo(7.65, 8);
    expect(breakEven(5.1, 1)).toBe(Infinity);
    // Three times: 3 saved, 2 owed. At a 75% limit the savings can fall to 2 / 0.75 = 2.667, which is 11.1%.
    expect(dropToSale(3, 0.75)).toBeCloseTo(11.11, 2);
    expect(dropToSale(1, 0.75)).toBe(100);
  });
});
