import { describe, expect, it } from "vitest";
import { apyFromBlockRate, fromUsd, limitUsed, loopApy, loopPlan, ONE, toUsd, unwindPlan, venusMessage } from "./venus";

const U = (n: number) => BigInt(Math.round(n * 1e6));
const FACTOR = (ONE * 75n) / 100n;
const PRICE = 10n ** 30n; // $1 for a 6-decimal token
const sum = (a: bigint[]) => a.reduce((x, y) => x + y, 0n);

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
  it("reaches the target exactly and never uses more room than there is", () => {
    for (const times of [1.5, 2, 2.5, 3]) {
      const own = U(1000), target = U(1000 * (times - 1));
      const plan = loopPlan((own * FACTOR) / ONE, target, FACTOR)!;
      expect(plan).not.toBeNull();
      expect(sum(plan)).toBe(target);
      let supplied = own, debt = 0n;
      for (const x of plan) {
        debt += x;
        expect(debt).toBeLessThan((supplied * FACTOR) / ONE); // Venus would accept the borrow
        supplied += x;
      }
    }
  });
  it("says no when the target is out of reach or there is no room", () => {
    expect(loopPlan(U(750), U(3900), FACTOR)).toBeNull();
    expect(loopPlan(0n, U(1), FACTOR)).toBeNull();
    expect(loopPlan(U(750), 0n, FACTOR)).toEqual([]);
  });
  it("unwinds a 3x loop to zero without breaking the limit on the way", () => {
    let supplied = U(3000), debt = U(2000);
    const room = (supplied * FACTOR) / ONE - debt;
    const plan = unwindPlan(supplied, debt, room, FACTOR)!;
    expect(plan).not.toBeNull();
    for (const x of plan) {
      supplied -= x;
      expect((supplied * FACTOR) / ONE).toBeGreaterThanOrEqual(debt); // taking savings out is allowed
      debt -= x;
    }
    expect(debt).toBe(0n);
    expect(supplied).toBe(U(1000));
  });
  it("cannot unwind with no room or no savings", () => {
    expect(unwindPlan(U(100), U(75), 0n, FACTOR)).toBeNull();
    expect(unwindPlan(0n, U(75), U(10), FACTOR)).toBeNull();
    expect(unwindPlan(U(100), 0n, U(10), FACTOR)).toEqual([]);
  });
});
