import { describe, expect, it } from "vitest";
import { amountsFor, around, atWork, beside, EVERY, firstCoin, fmtPrice, liquidityAt, liquidityFor, MAX_TICK, moneyBetween, niceStep, position, priceAt, priceOf, readPrice, sqrtAt, tickNear, yearly, type Step } from "./range";

const near = (a: number, b: number, off = 1e-9) => expect(Math.abs(a - b) / Math.abs(b || 1)).toBeLessThan(off);

describe("the contract's own numbers", () => {
  it("matches the limits written in the contract", () => {
    expect(sqrtAt(0)).toBe(2n ** 96n);
    expect(sqrtAt(-MAX_TICK)).toBe(4295128739n);
    expect(sqrtAt(MAX_TICK)).toBe(1461446703485210103287273052203988822378723970342n);
  });
  it("is right for every power of two, so no constant is mistyped", () => {
    for (let i = 0; i < 20; i++) {
      const t = 2 ** i;
      if (t > MAX_TICK) continue;
      near(priceOf(sqrtAt(t)), priceAt(t), 1e-10);
      near(priceOf(sqrtAt(-t)), priceAt(-t), 1e-10);
    }
  });
  it("refuses a tick that doesn't exist", () => {
    expect(() => sqrtAt(MAX_TICK + 1)).toThrow();
    expect(() => sqrtAt(1.5)).toThrow();
  });
  it("lands on ticks the pool can use, and stays inside the limits", () => {
    expect(tickNear(1, 50)).toBe(0);
    expect(tickNear(priceAt(1234), 50)).toBe(1250);
    expect(tickNear(0, 50)).toBe(-887250);
    expect(tickNear(Infinity, 50)).toBe(887250);
  });
});

describe("amounts", () => {
  const lo = sqrtAt(-2000), hi = sqrtAt(3000), now = sqrtAt(120), one = 10n ** 18n;
  it("never needs more than was offered, and wastes almost nothing", () => {
    const l = liquidityFor(5n * one, 7n * one, now, lo, hi), [x, y] = amountsFor(l, now, lo, hi);
    expect(x <= 5n * one && y <= 7n * one).toBe(true);
    expect(5n * one - x < 10n || 7n * one - y < 10n).toBe(true);
  });
  it("uses one coin when the price is outside", () => {
    expect(amountsFor(one, sqrtAt(-2500), lo, hi)[1]).toBe(0n);
    expect(amountsFor(one, sqrtAt(3500), lo, hi)[0]).toBe(0n);
    expect(beside(one, 0, sqrtAt(3500), lo, hi)).toBeNull();
    expect(beside(one, 1, sqrtAt(-2500), lo, hi)).toBeNull();
    expect(beside(one, 0, sqrtAt(-2500), lo, hi)).toBe(0n);
  });
  it("finds the coin that goes beside, the same from either side", () => {
    const y = beside(3n * one, 0, now, lo, hi)!, x = beside(y, 1, now, lo, hi)!;
    near(Number(x), 3e18, 1e-12);
    near(Number(y) / 3e18, (1 - firstCoin({ lo: priceAt(-2000), hi: priceAt(3000) }, priceAt(120))) / firstCoin({ lo: priceAt(-2000), hi: priceAt(3000) }, priceAt(120)) * priceAt(120), 1e-9);
  });
});

describe("what a range does", () => {
  it("is worth the same if the price hasn't moved", () => {
    const r = position(1000, around(42_000, 10), 42_000, 42_000);
    near(r.worth, 1000); near(r.held, 1000);
    expect(r).toMatchObject({ inRange: true, left: "both" });
  });
  it("works for a range that isn't even around the price", () => {
    const r = position(1000, { lo: 40_000, hi: 45_000 }, 42_000, 46_000);
    expect(r).toMatchObject({ inRange: false, left: "b" });
    expect(r.worth).toBeGreaterThan(1000);
    expect(r.worth).toBeLessThan(r.held);
    expect(position(1000, { lo: 40_000, hi: 45_000 }, 42_000, 39_000)).toMatchObject({ inRange: false, left: "a" });
  });
  it("over every price, matches the sum everyone uses for plain pools", () => {
    const r = position(1000, EVERY, 100, 400); // four times the price: 2√k ÷ (1 + k)
    near(r.worth / r.held, (2 * 2) / 5);
    expect(firstCoin(EVERY, 123)).toBeCloseTo(0.5, 12);
  });
  it("never beats just keeping both coins, before fees", () => {
    for (const later of [30, 70, 95, 100, 104, 130, 300]) for (const r of [around(100, 3), { lo: 60, hi: 101 }, EVERY]) {
      const x = position(500, r, 100, later);
      expect(x.worth).toBeLessThanOrEqual(x.held + 1e-9);
    }
  });
  it("puts more to work the tighter it is, and nothing outside", () => {
    expect(atWork(1000, around(100, 5), 100)).toBeGreaterThan(5 * atWork(1000, around(100, 50), 100));
    expect(atWork(1000, { lo: 110, hi: 120 }, 100)).toBe(0);
  });
});

describe("where everyone's money is", () => {
  const steps: Step[] = [{ p: 50, l: 10 }, { p: 90, l: 100 }, { p: 110, l: 10 }, { p: 200, l: 0 }];
  it("reads the liquidity in use at a price", () => {
    expect(liquidityAt(steps, 40)).toBe(0);
    expect(liquidityAt(steps, 100)).toBe(100);
    expect(liquidityAt(steps, 250)).toBe(0);
  });
  it("adds up money in pieces to the same total", () => {
    const whole = moneyBetween(steps, 50, 200, 100);
    near([50, 80, 95, 100, 120, 160].reduce((sum, p, i, all) => sum + moneyBetween(steps, p, all[i + 1] ?? 200, 100), 0), whole);
    // One layer on its own: the sum for a single position.
    near(moneyBetween([{ p: 90, l: 7 }, { p: 110, l: 0 }], 0, Infinity, 100), 7 * (2 * 10 - Math.sqrt(90) - 100 / Math.sqrt(110)));
  });
  it("gives the pool's average back when you own the average", () => {
    const pool = { fees: 12, money: moneyBetween([{ p: 80, l: 5 }, { p: 125, l: 0 }], 0, Infinity, 100), price: 100, usd: 1 };
    const y = yearly(pool, [{ p: 80, l: 5 }, { p: 125, l: 0 }], 0.0001, { lo: 80, hi: 125 })!;
    expect(y).toBeCloseTo(12, 3);
  });
  it("earns more in a tighter range, nothing outside, and says so when it can't know", () => {
    const pool = { fees: 12, money: 5000, price: 100, usd: 1 };
    expect(yearly(pool, steps, 100, around(100, 2))!).toBeGreaterThan(yearly(pool, steps, 100, around(100, 40))!);
    expect(yearly(pool, steps, 100, { lo: 120, hi: 130 })).toBe(0);
    expect(yearly(pool, [], 100, around(100, 2))).toBeNull();
  });
});

describe("prices on screen", () => {
  it("shows enough figures and no more", () => {
    expect([42_500, 102_345.6, 612.345, 0.99861, 1.00141, 29.9634, 0, Infinity].map(fmtPrice)).toEqual(["42,500", "102,346", "612.35", "0.99861", "1.0014", "29.963", "0", "Any"]);
  });
  it("steps in round numbers", () => {
    expect(niceStep(54_000)).toBe(200);
    expect(niceStep(360)).toBe(1);
    expect(niceStep(0.02)).toBeCloseTo(0.0001, 12);
  });
  it("reads what people type", () => {
    expect([readPrice("42,500"), readPrice(" 0.998 "), readPrice(""), readPrice("abc"), readPrice("-4"), readPrice("0")]).toEqual([42_500, 0.998, null, null, null, null]);
  });
});
