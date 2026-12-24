import { describe, expect, it } from "vitest";
import { inOther, leastFrom, loanFor, nearlyAll, ONE_CLICK, readQuote, repayFor, roomToSale, salePrice, SWAP_HELPER } from "./leverage";
import { afterMove, dropToSale } from "./multiply";
import { ONE } from "./venus";

const U = (n: number) => BigInt(Math.round(n * 1e6)), DOLLAR = 10n ** 30n, SOL = 200n * ONE;

describe("a loop's figures", () => {
  it("borrows what makes your money work that many times over", () => {
    expect(loanFor(U(100), 2)).toBe(U(100));
    expect(loanFor(U(100), 2.8)).toBe(U(180));
    expect(loanFor(U(100), 1.1)).toBe(U(10));
    expect(loanFor(U(100), 1)).toBe(0n);
    expect(loanFor(U(100), 0)).toBe(0n);
  });
  it("turns dollars into a coin and back at Venus's prices", () => {
    expect(inOther(U(200), DOLLAR, SOL)).toBe(ONE);
    expect(inOther(ONE, SOL, DOLLAR)).toBe(U(200));
    expect(inOther(U(200), DOLLAR, 0n)).toBe(0n);
  });
  it("repays a touch more than you owe, and sells a crumb less than you have", () => {
    expect(repayFor(U(100))).toBeGreaterThan(U(100));
    expect(repayFor(U(100))).toBeLessThan(U(100.02));
    expect(nearlyAll(ONE)).toBeLessThan(ONE);
    expect(nearlyAll(ONE)).toBeGreaterThan((ONE * 999_999n) / 1_000_000n);
    expect(nearlyAll(3n)).toBe(0n);
  });
  it("finds the price at which Venus sells", () => {
    // 2 SOL at $200, $200 owed, sold at 72%: 200 / (2 * 0.72) = $138.89.
    const p = salePrice(200n * ONE, 0n, 2n * ONE, (ONE * 72n) / 100n)!;
    expect(Number(p) / 1e18).toBeCloseTo(138.889, 3);
    expect(roomToSale(SOL, p)).toBeCloseTo(30.55, 1);
    // The same answer as the mainnet list gives for two times at 72%.
    expect(dropToSale(2, 0.72)).toBeCloseTo(30.56, 1);
  });
  it("counts other savings, which push that price down or away", () => {
    const alone = salePrice(200n * ONE, 0n, 2n * ONE, (ONE * 72n) / 100n)!, helped = salePrice(200n * ONE, 100n * ONE, 2n * ONE, (ONE * 72n) / 100n)!;
    expect(helped).toBeLessThan(alone);
    expect(salePrice(200n * ONE, 200n * ONE, 2n * ONE, ONE / 2n)).toBeNull();
    expect(salePrice(0n, 0n, 2n * ONE, ONE / 2n)).toBeNull();
    expect(salePrice(ONE, 0n, 0n, ONE / 2n)).toBeNull();
    expect(roomToSale(SOL, null)).toBeNull();
    expect(roomToSale(SOL, SOL + 1n)).toBe(0);
  });
  it("shows gains and losses at their real size, until the lender would have sold", () => {
    expect(afterMove(2, 10, 0.8)).toBeCloseTo(1.2, 10);
    expect(afterMove(2, -10, 0.8)).toBeCloseTo(0.8, 10);
    expect(afterMove(3, 10, 0.8)).toBeCloseTo(1.3, 10);
    expect(afterMove(2, -37, 0.8)).not.toBeNull();
    expect(afterMove(2, -38, 0.8)).toBeNull();
    expect(afterMove(1, -70, 0.8)).toBeCloseTo(0.3, 10);
  });
});

describe("Venus's signed quote", () => {
  const q = (o: object = {}, call: object = {}) => ({ quotes: [{ amountIn: "200000000", amountOut: "995000000000000000", swapHelperMulticall: { target: SWAP_HELPER, calldata: { encodedCall: "0xa0e0690900112233" }, ...call }, ...o }] });
  it("is taken only for exactly what was asked, going to the contract we know", () => {
    expect(readQuote(q(), U(200))).toEqual({ data: "0xa0e0690900112233", out: 995000000000000000n });
    expect(readQuote(q(), U(201))).toBeNull();
    expect(readQuote(q({}, { target: ONE_CLICK }), U(200))).toBeNull();
    expect(readQuote(q({ amountOut: "0" }), U(200))).toBeNull();
    expect(readQuote(q({ amountOut: "-5" }), U(200))).toBeNull();
    expect(readQuote(q({}, { calldata: { encodedCall: "hello" } }), U(200))).toBeNull();
    for (const bad of [null, {}, { quotes: [] }, { quotes: [null] }, "x"]) expect(readQuote(bad, 1n)).toBeNull();
  });
  it("may lose one percent at most", () => {
    expect(leastFrom(1000n)).toBe(990n);
  });
});
