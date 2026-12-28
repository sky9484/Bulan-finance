import { describe, expect, it } from "vitest";
import { follow, gainedOf, growth, parseNote, writeNote } from "./interest";

const S = 10n ** 6n, start = follow(null, 100n * S, 1_000n, 5);
describe("telling interest from savings", () => {
  it("begins at what's there today, and never invents interest from before", () => {
    expect(start).toEqual({ shares: 100n * S, base: 1_000n, since: 5 }); expect(gainedOf(start, 1_000n)).toBe(0n); expect(gainedOf(start, 1_050n)).toBe(50n); expect(gainedOf(start, 999n)).toBe(0n);
  });
  it("keeps the savings whole when only the interest is taken", () => {
    // 1,050 is there and 50 of it goes: the shares left are worth 1,000 again.
    const after = follow(start, (100n * S * 1_000n) / 1_050n, 1_000n, 9);
    expect(after.since).toBe(5); expect(after.base >= 999n && after.base <= 1_000n).toBe(true); expect(gainedOf(after, 1_000n) <= 1n).toBe(true);
  });
  it("takes from the savings only once the interest is used up", () => {
    // 550 of 1,050 goes: 50 interest and 500 savings.
    const after = follow(start, (100n * S * 500n) / 1_050n, 500n, 9);
    expect(after.base >= 499n && after.base <= 501n).toBe(true);
  });
  it("adds new money to the savings and not to the interest", () => {
    // Worth 1,050, then 1,050 more goes in.
    const after = follow(start, 200n * S, 2_100n, 9);
    expect(after.base).toBe(2_050n); expect(gainedOf(after, 2_100n)).toBe(50n);
  });
  it("starts again after everything went out, and changes nothing when nothing happened", () => {
    expect(follow(start, 0n, 0n, 9)).toEqual({ shares: 0n, base: 0n, since: 9 }); expect(follow(start, start.shares, 1_200n, 9)).toBe(start);
    expect(follow(follow(start, 0n, 0n, 9), 10n, 70n, 12)).toEqual({ shares: 10n, base: 70n, since: 12 });
  });
  it("reads its own notes and nothing else", () => {
    expect(parseNote(writeNote(start))).toEqual(start);
    for (const x of [null, "", "{", "7", '{"shares":"-1","base":"1","since":1}', '{"shares":"1","base":"x","since":1}', '{"shares":"1","base":"1"}']) expect(parseNote(x), String(x)).toBeNull();
  });
});
describe("staying longer", () => {
  it("pays more when interest is left in, and the yearly rate comes out right", () => {
    const y = growth(1_000, 4, 1), ten = growth(1_000, 4, 10);
    expect(y.left).toBeCloseTo(40, 6); expect(y.taken).toBeLessThan(y.left); expect(y.taken).toBeGreaterThan(39); expect(ten.left - ten.taken).toBeGreaterThan(80);
    expect(growth(1_000, 0, 5)).toEqual({ taken: 0, left: 0 });
  });
});
