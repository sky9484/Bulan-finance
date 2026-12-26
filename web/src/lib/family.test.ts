import { zeroAddress } from "viem";
import { describe, expect, it } from "vitest";
import { cleanPeople, collected, evenly, fingerprint, LAST, lastFrom, MOST, type Plan, placeOf, saidYes, stand, wrongWith } from "./family";

const A = "0x1111111111111111111111111111111111111111", B = "0x2222222222222222222222222222222222222222", C = "0x3333333333333333333333333333333333333333";
const plan = (x: Partial<Plan> = {}): Plan => ({ seenAt: 1_000, wait: 12, care: true, askedAt: 0, askedBy: zeroAddress, carer: zeroAddress, last: zeroAddress, who: [fingerprint(A, B), fingerprint(A, C)], parts: [6_000, 4_000], taken: 0, accepted: 0, later: 6, ...x }), T = { moon: 100, notice: 50 };
describe("a family plan", () => {
  it("moves on only when the time is really over", () => {
    expect(stand(undefined, 5, T).at).toBe("none"); expect(stand(plan({ who: [] }), 5, T).at).toBe("none"); expect(stand(plan(), 1_299, T)).toMatchObject({ at: "fine", quiet: 2, careFrom: 1_300, askFrom: 2_200 });
    expect(stand(plan(), 1_300, T).at).toBe("care"); expect(stand(plan({ care: false }), 1_300, T).at).toBe("fine"); expect(stand(plan(), 2_199, T).at).toBe("care"); expect(stand(plan(), 2_200, T).at).toBe("ready");
    expect(stand(plan({ askedAt: 2_300 }), 2_349, T)).toMatchObject({ at: "asked", collectFrom: 2_350 }); expect(stand(plan({ askedAt: 2_300 }), 2_350, T).at).toBe("open");
  });
  it("finds you by your fingerprint, and knows who has collected", () => {
    expect([placeOf(plan(), A, B), placeOf(plan(), A, C), placeOf(plan(), A, A), placeOf(plan(), B, C), placeOf(undefined, A, B)]).toEqual([0, 1, -1, -1, -1]); expect([collected(plan({ taken: 2 }), 0), collected(plan({ taken: 2 }), 1)]).toEqual([false, true]);
  });
  it("knows who said yes, and when a custodian may step in", () => {
    expect([saidYes(plan({ accepted: 0b100000010 }), 0), saidYes(plan({ accepted: 0b100000010 }), 1), saidYes(plan({ accepted: 0b100000010 }), MOST)]).toEqual([false, true, true]); expect(lastFrom(plan(), T)).toBe(1_000 + 18 * 100 + 50);
    expect(LAST.none.later).toBe(0); for (const k of ["custodian", "charity", "bulan"] as const) expect(LAST[k].later).toBeGreaterThanOrEqual(6);
  });
  it("says in one sentence what's wrong", () => {
    const p = (who: string, part: number) => ({ name: "x", who: who as `0x${string}`, part });
    expect(wrongWith([], A)).toMatch(/at least one/); expect(wrongWith([p("0x12", 100)], A)).toMatch(/full wallet/); expect(wrongWith([p(A, 100)], A)).toMatch(/inherit from itself/); expect(wrongWith([p(B, 50), p(B, 50)], A)).toMatch(/twice/); expect(wrongWith([p(B, 60), p(C, 30)], A)).toBe("The parts come to 90%. They need to come to 100%."); expect(wrongWith([p(B, 60), p(C, 40)], A)).toBeNull();
  });
  it("cuts evenly, and throws away anything odd it finds in the browser", () => {
    for (let n = 1; n <= 8; n++) expect(evenly(n).reduce((a, b) => a + b)).toBe(100); expect(evenly(3)).toEqual([34, 33, 33]);
    expect(cleanPeople([{ name: "Siti", who: B, part: 100 }, { name: 5, who: B, part: 1 }, { name: "x", who: "nope", part: 5 }, null, { name: "y", who: C, part: 0 }])).toEqual([{ name: "Siti", who: B, part: 100 }]); expect(cleanPeople("no")).toEqual([]);
  });
});
