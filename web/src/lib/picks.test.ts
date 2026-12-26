import { describe, expect, it } from "vitest";
import type { FixedMarket } from "./fixed";
import type { FloatingPool } from "./floating";
import { chooseFixed, chooseFloating, fixedDays, floatingDays, mayFix, mayFloat, RULES, RULES_SAID, versus, waitOf, whyFixed, whyFloating } from "./picks";

const M = (x: Partial<FixedMarket>): FixedMarket => ({ id: "a", chainId: 1, chain: "Ethereum", address: "0x", pt: "0x", name: "reUSD", by: "Re", kinds: ["stable"], ends: "2027-05-20", days: 145, listed: null, fixed: 8, floating: 7, pool: null, poolMax: null, fees: null, rewards: null, times: null, yieldOnly: null, liquidity: 6e6, url: "", ...x });
const P = (x: Partial<FloatingPool>): FloatingPool => ({ id: "p", where: "Maple", note: "", symbol: "USDC", chain: "Ethereum", rate: 5, month: 5, rewards: 0, money: 6e8, rwa: false, url: "", ...x });
const week = (n: number, move = 0.1) => Array.from({ length: 7 }, (_, i) => n + (i / 6) * move), year = (n: number, move = 0.1) => [...Array(200).fill(n), ...week(n, move)];

describe("who may be picked at all", () => {
  it("fixed: dollars, deep enough, not too short, not too long, not too good to be true", () => {
    expect(mayFix(M({}))).toBe(true);
    for (const x of [{ kinds: ["crypto" as const] }, { liquidity: 4.9e6 }, { days: 13 }, { days: 400 }, { fixed: 27.6 }, { fixed: 0 }]) expect(mayFix(M(x)), JSON.stringify(x)).toBe(false);
  });
  it("floating: deep, real income, no long wait, no identity check", () => {
    expect(mayFloat(P({}))).toBe(true); expect(mayFloat(P({ note: "7 days unstaking" }))).toBe(true); expect(mayFloat(P({ rate: 5, rewards: 1 }))).toBe(true);
    for (const x of [{ money: 9e7 }, { rwa: true }, { rate: 12.9 }, { rate: 6, rewards: 4.4 }, { note: "30d unlock" }, { rate: 0 }]) expect(mayFloat(P(x)), JSON.stringify(x)).toBe(false);
  });
  it("reads a waiting time the way the list writes it", () => { expect(waitOf("30d unlock")).toBe(30); expect(waitOf("7 days unstaking")).toBe(7); expect(waitOf("7-day cooldown")).toBe(7); expect(waitOf("Syrup USDC")).toBeNull(); expect(waitOf("")).toBeNull(); });
});
describe("who wins", () => {
  it("the highest seven-day average, not the highest rate today", () => {
    const s = chooseFixed([{ of: M({ id: "a", fixed: 9 }), days: week(7) }, { of: M({ id: "b", fixed: 8, liquidity: 2e7 }), days: week(7.8) }, { of: M({ id: "c", fixed: 4, liquidity: 9e7 }), days: week(4) }], 59);
    expect(s.best?.of.id).toBe("b"); expect(s.deep?.of.id).toBe("c"); expect([s.seen, s.passed]).toEqual([59, 3]);
  });
  it("says it once when the best one is also the deepest", () => expect(chooseFixed([{ of: M({}), days: week(7) }], 1).deep).toBeNull());
  it("drops a jumpy week, a short history and a young pool", () => {
    expect(chooseFixed([{ of: M({}), days: week(6, 2) }], 1).best).toBeNull(); expect(chooseFixed([{ of: M({}), days: [8, 8] }], 1).best).toBeNull(); expect(chooseFixed([{ of: M({}), days: [] }], 1).best).toBeNull();
    expect(chooseFloating([{ of: P({}), days: week(5) }], 1).best).toBeNull(); expect(chooseFloating([{ of: P({}), days: year(5) }], 1).best).toMatchObject({ age: 207 });
  });
  it("picks nothing rather than bend a rule", () => { const s = chooseFloating([], 60); expect(s).toEqual({ best: null, deep: null, seen: 60, passed: 0 }); });
});
describe("reading the histories", () => {
  it("turns Pendle's fractions into percent and drops broken days", () => { expect(fixedDays({ results: [{ impliedApy: 0.08 }, { impliedApy: null }, { impliedApy: "x" }, {}, { impliedApy: 0.081 }] }).map((n) => n.toFixed(1))).toEqual(["8.0", "8.1"]); expect(fixedDays(null)).toEqual([]); });
  it("reads DefiLlama's chart the same careful way", () => { expect(floatingDays({ data: [{ apy: 4 }, { apy: null }, { apy: -1 }, { apy: 5 }] })).toEqual([4, 5]); expect(floatingDays({ data: "x" })).toEqual([]); });
});
describe("what it says", () => {
  const f = chooseFixed([{ of: M({ fixed: 8.12 }), days: week(8.2) }], 1).best!, g = (n: number) => chooseFloating([{ of: P({}), days: year(n, 0) }], 1).best!;
  it("compares the rate you'd lock with the week that was", () => {
    expect(versus({ fixed: { best: f }, floating: { best: g(7.57) } })).toMatchObject({ ahead: "fixed", text: expect.stringContaining("0.55 points") });
    expect(versus({ fixed: { best: f }, floating: { best: g(9) } })?.ahead).toBe("floating"); expect(versus({ fixed: { best: f }, floating: { best: g(8) } })?.ahead).toBe("level");
    expect(versus({ fixed: { best: null }, floating: { best: g(8) } })).toBeNull(); expect(versus(null)).toBeNull();
  });
  it("gives reasons with figures, and no promise", () => {
    const all = [...whyFixed(f), ...whyFloating(g(5)), ...Object.values(RULES_SAID).flat(), versus({ fixed: { best: f }, floating: { best: g(5) } })!.text].join(" ");
    expect(all).toMatch(/\$6(\.0)?M/); expect(all).toMatch(/20 May 2027/); expect(all).not.toMatch(/guarantee|safe\b|best for you|you should|—|undefined|NaN/i);
  });
  it("puts the numbers the rules use into the words people read", () => { expect(RULES_SAID.both.join(" ")).toContain(`${RULES.top}%`); expect(RULES_SAID.fixed.join(" ")).toMatch(/\$5(\.0)?M/); expect(RULES_SAID.floating.join(" ")).toMatch(/\$100(\.0)?M/); });
});
