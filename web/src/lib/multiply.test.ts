import { describe, expect, it } from "vitest";
import { breakEven, dropToSale, hardToBuy, inOrder, maxTimes, parseMultiply, priced, swapLoss, unitsFor, withCosts, type Pair } from "./multiply";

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

describe("coins that move, better limits and the cost of going in", () => {
  const A = (n: number) => `0x${String(n).padStart(40, "0")}`;
  const V = { result: [
    v("USDC", "2.84", "4.62", 0.825), v("USDT", "2.21", "4.07", 0.8),
    v("ETH", "0.67", "1.59", 0.8, { address: A(1), tokenPriceCents: "153071.69", underlyingAddress: A(11), underlyingDecimal: 18, liquidationIncentiveMantissa: "1100000000000000000" }),
    v("SOL", "0.09", "2.83", 0.65, { tokenPriceCents: "5914", liquidationThresholdMantissa: "720000000000000000" }),
    v("BNB", "0.01", "0.18", 0.8, { address: A(3), tokenPriceCents: "45291" }), v("WBNB", "0", "0.15", 0.8, { address: A(4), tokenPriceCents: "45291" }),
    v("slisBNB", "0", "0", 0.72, { address: A(5), isBorrowable: false, liquidationThresholdMantissa: "800000000000000000" }),
  ] };
  const G = { result: [{ eModeGroups: [{ label: "BNB", isActive: true, eModeSettings: [
    { marketAddress: A(5), canBeCollateral: true, isBorrowable: false, collateralFactorMantissa: "900000000000000000", liquidationThresholdMantissa: "930000000000000000", liquidationIncentiveMantissa: "1040000000000000000" },
    { marketAddress: A(4), canBeCollateral: false, isBorrowable: true, collateralFactorMantissa: "0", liquidationThresholdMantissa: "0" }] }] }] };
  const all = parseMultiply(V, null, LLAMA, G), at = (id: string) => all.find((p) => p.id === id)!;
  it("lists them against both dollars, at two times, with what they cost to hold", () => {
    expect(all.filter((p) => p.kind === "moves").map((p) => p.id).sort()).toEqual(["venus-bnb-usdc", "venus-bnb-usdt", "venus-eth-usdc", "venus-eth-usdt", "venus-sol-usdc", "venus-sol-usdt"]);
    expect(at("venus-eth-usdc")).toMatchObject({ limit: 0.8, sale: 0.8, extra: 10, times: 3.5 });
    expect(at("venus-eth-usdc").price).toBeCloseTo(1530.7169, 8);
    expect(at("venus-eth-usdc").result).toBeCloseTo(2 * 0.67 - 4.62, 8);
    // SOL: you can borrow 65%, but it's only sold at 72%.
    expect(at("venus-sol-usdt")).toMatchObject({ limit: 0.65, sale: 0.72, times: 2.4 });
  });
  it("uses Venus's group for coins of the same kind, and borrows the BNB a loop can use", () => {
    expect(at("venus-slisbnb-bnb")).toMatchObject({ limit: 0.9, sale: 0.93, extra: 4, group: "BNB", times: 5, costs: 0.15 });
    const off = parseMultiply(V, null, LLAMA, { result: [{ eModeGroups: [{ ...G.result[0].eModeGroups[0], isActive: false }] }] }).find((p) => p.id === "venus-slisbnb-bnb")!;
    expect(off).toMatchObject({ limit: 0.72, sale: 0.8, times: 2.8 });
    expect(off.group).toBeUndefined();
  });
  it("measures a swap by value, and refuses an answer to a different question", () => {
    const usd = { address: A(8), decimals: 18, usd: 1 }, eth = priced(V, "ETH")!, sold = unitsFor(usd, 1000), quote = (out: string, amountIn = String(sold)) => ({ quotes: [{ amountIn, amountOut: out }] });
    expect(sold).toBe(1000n * 10n ** 18n);
    expect(swapLoss(quote(String(BigInt(Math.round((1000 / 1530.7169) * 1e9)) * 10n ** 9n)), sold, usd, eth)).toBeCloseTo(0, 5);
    expect(swapLoss(quote(String(BigInt(Math.round((726 / 1530.7169) * 1e9)) * 10n ** 9n)), sold, usd, eth)).toBeCloseTo(27.4, 5);
    expect(swapLoss(quote("1", "5"), sold, usd, eth)).toBeNull();
    expect(swapLoss(null, sold, usd, eth)).toBeNull();
    expect(priced(V, "SOL")).toBeNull(); // no address in the answer
  });
  it("puts a pair that loses you money going in last, however high its rate", () => {
    const p = (id: string, result: number, swap: number | null) => ({ id, result, swap }) as Pair;
    expect(inOrder([p("trap", 9.8, 27.4), p("unknown", 5, null), p("low", 1, 0), p("good", 3, 0.1)]).map((x) => x.id)).toEqual(["good", "low", "unknown", "trap"]);
    expect(hardToBuy(p("a", 1, 2.1))).toBe(true);
    expect(hardToBuy(p("a", 1, null))).toBe(false);
  });
  it("tells a swap nobody asked about yet from one that couldn’t be checked", () => {
    const p = (save: string, result: number) => ({ id: save, save, borrow: "USDT", result, swap: null }) as Pair;
    const pairs = [p("sUSDe", 9.8), p("USDC", 1)];
    expect(withCosts(pairs, new Map())).toMatchObject({ swaps: "asking", pairs: [{ id: "sUSDe", swap: null }, { id: "USDC", swap: null }] });
    expect(withCosts(pairs, new Map([["USDT>USDC", 0.01]])).swaps).toBe("asking");
    // Asked, and one had no answer: that is final, and the bad one goes last.
    expect(withCosts(pairs, new Map<string, number | null>([["USDT>USDC", null], ["USDT>sUSDe", 27.4]]))).toMatchObject({ swaps: "done", pairs: [{ id: "USDC", swap: null }, { id: "sUSDe", swap: 27.4 }] });
    expect(pairs[0].swap).toBeNull(); // the list we were given isn’t changed
  });
});
