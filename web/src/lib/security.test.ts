import { describe, expect, it } from "vitest";
import { deployment } from "./deployment";
import { brief, checks, CONTRACTS, type Facts, NOT_YET, NOTED, overall, PARTS, span, TESTED } from "./security";

const at = Date.UTC(2026, 11, 24, 8, 0, 0), now = at / 1000, day = 86_400;
const fine: Facts = { at, chain: { block: "150307354", time: now - 2 }, code: { same: 12, of: 12 }, vault: { holds: 2100, owes: 2100 }, prices: [{ asOf: now - 7200, maxAge: 7 * day }, { asOf: now - 3 * day, maxAge: 7 * day }], venus: true, zama: true };
const one = (f: Facts, id: string, live = true) => checks(f, live).find((c) => c.id === id)!;

describe("the live security checks", () => {
  it("passes when everything is as it should be", () => {
    expect(checks(fine, true).map((c) => c.state)).toEqual(["good", "good", "good", "good", "good", "good"]);
    expect(overall(checks(fine, true))).toEqual({ state: "good", text: "All 6 checks passed" });
    expect(one(fine, "chain").text).toBe("Block 150,307,354, 2 seconds ago.");
    expect(one(fine, "prices").text).toContain("3 days ago");
  });
  it("never counts a missing answer as a pass", () => {
    const none: Facts = { at, chain: null, code: null, vault: null, prices: null, venus: null, zama: null };
    expect(checks(none, true).every((c) => c.state === "quiet" && c.word === "No answer")).toBe(true);
    expect(overall(checks(none, true))).toEqual({ state: "quiet", text: "Nothing answered just now" });
    expect(overall(checks({ ...fine, venus: null }, true))).toEqual({ state: "quiet", text: "5 of 6 checks passed, 1 didn’t answer" });
    expect(one({ ...fine, venus: false }, "venus").state).toBe("quiet");
    expect(one({ ...fine, prices: [] }, "prices").state).toBe("quiet");
  });
  it("speaks up when code changed, money is short or the chain stands still", () => {
    expect(one({ ...fine, code: { same: 11, of: 12 } }, "code")).toMatchObject({ state: "bad", text: "1 of 12 isn’t the code we noted. Don’t send money until we explain why." });
    expect(one({ ...fine, vault: { holds: 2099, owes: 2100 } }, "vault").state).toBe("bad");
    expect(one({ ...fine, vault: { holds: 2100.5, owes: 2100 } }, "vault").state).toBe("good");
    expect(one({ ...fine, chain: { block: "1", time: now - 600 } }, "chain")).toMatchObject({ state: "bad", text: "No new block for 10 minutes. Wait before you send anything." });
    expect(overall(checks({ ...fine, code: { same: 11, of: 12 }, venus: null }, true))).toEqual({ state: "bad", text: "1 of 6 checks needs a look" });
  });
  it("calls old prices a guard at work, and still passes", () => {
    const old = { ...fine, prices: fine.prices!.map((p) => ({ ...p, asOf: now - 24 * day })) };
    expect(one(old, "prices")).toMatchObject({ state: "guard", word: "Buying paused", text: "They’re older than 7 days, so buying waits for new ones. That’s the rule at work." });
    expect(overall(checks(old, true)).state).toBe("good");
    expect(one({ ...fine, prices: [{ asOf: now, maxAge: 7 * day }, { asOf: now - 8 * day, maxAge: 7 * day }] }, "prices").text).toContain("1 of 2 is older than 7 days");
  });
  it("doesn’t count Zama until our private contracts are out", () => {
    expect(one(fine, "zama", false)).toMatchObject({ state: "next", word: "Next" });
    expect(overall(checks(fine, false)).text).toBe("All 5 checks passed");
    expect(one({ ...fine, zama: null }, "zama", false).state).toBe("quiet");
  });
});
describe("what the security page says", () => {
  it("covers every contract we published, once", () => {
    expect(new Set(CONTRACTS.map((c) => c[2].toLowerCase())).size).toBe(CONTRACTS.length);
    expect(CONTRACTS.map((c) => c[2].toLowerCase()).sort()).toEqual(Object.keys(NOTED).map((a) => a.toLowerCase()).sort());
  });
  it("says who could still print fund units, for the set that’s online", () => {
    const launched = !!deployment.verify?.some((v) => v.name === "TreasuryLaunch");
    expect(NOT_YET.some(([, text]) => /could still let itself print units/.test(text))).toBe(!launched);
    expect(PARTS.some((p) => p.points.some((x) => /nobody has the right to print fund units/.test(x)))).toBe(launched);
  });
  it("has a real test count, and says times in words", () => {
    expect(TESTED.count).toBeGreaterThan(400);
    expect(PARTS.at(-1)!.points[0]).toContain(TESTED.count.toLocaleString("en-US"));
    expect([span(1), span(89), span(120), span(7200), span(3 * day + 5)]).toEqual(["1 second", "89 seconds", "2 minutes", "2 hours", "3 days"]);
    expect([brief(29.4), brief(89), brief(200), brief(7200)]).toEqual(["29s", "89s", "3 min", "2 hours"]);
  });
});
