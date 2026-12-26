import { describe, expect, it } from "vitest";
import { askIn, beside, fitFor, whyNot, type Ask } from "./fit";
import type { FixedMarket } from "./fixed";
import type { FloatingPool } from "./floating";
import { floorOf, MOVES } from "./floor";
import { safeHref } from "./ask";
import { say, type Facts, understand } from "./skills";
import { billsRate, COIN_HOMES, HOMES, LISTED_POOLS, parseListed, rateOfFund, TREASURIES } from "./treasuries";

const W = (avg: number) => ({ days: Array(7).fill(avg), avg, lo: avg, hi: avg });
const M = (id: string, name: string, fixed: number, x: Partial<FixedMarket> = {}): FixedMarket => ({ id, chainId: 1, chain: "Ethereum", address: "0x", pt: "0x", name, by: "re.xyz", kinds: ["stable"], ends: "2027-05-20", days: 145, listed: null, fixed, floating: null, pool: null, poolMax: null, fees: null, rewards: null, times: null, yieldOnly: null, liquidity: 6.1e6, url: "", ...x });
const P = (id: string, where: string, symbol: string, rate: number, money: number, note = ""): FloatingPool => ({ id, where, note, symbol, chain: "Ethereum", rate, month: rate, rewards: 0, money, rwa: false, url: "" });
const fixed = [M("f1", "reUSD", 8.12)], maple = P("p2", "Maple", "USDC", 4.85, 6.42e8), ethena = P("p4", "Ethena", "SUSDE", 5.01, 8.13e8, "7 days unstaking");
const F: Facts = { fixed, floating: [maple, ethena], open: ["USDT", "USDC"], rates: { USDT: { now: 2.47, week: W(2.43) }, USDC: { now: 2.84, week: W(2.67) }, BTC: { now: 0, week: null }, BNB: { now: 0, week: null }, SOL: { now: 0, week: null } },
  picks: { status: "live", fetchedAt: "t", fixed: { best: { of: fixed[0], week: W(8.38) }, deep: { of: fixed[0], week: W(8.38) }, seen: 9, passed: 1 }, floating: { best: { of: maple, week: W(4.8), age: 268 }, deep: { of: ethena, week: W(5.01), age: 1044 }, seen: 60, passed: 9 } },
  units: { "shariah-income": { price: 1.0254, at: 1, old: false } } } as Facts;
const pool = (id: string, chain: string) => TREASURIES.find((t) => t.id === id)!.chains.find((c) => c.chain === chain)!.pool!;
const row = (p: string, apy: unknown, tvlUsd: unknown = 1e8) => ({ pool: p, apy, tvlUsd, apyMean30d: 3.5 });
const LIST = { data: [row(pool("usyc", "BNB"), 3.42, 2.5e9), row(pool("buidl", "BNB"), 4.16, 2.7e8), row(pool("buidl", "Arbitrum"), 3.82, 9e8), row(pool("eutbl", "Base"), 2.63), { pool: "somebody-else", apy: 90, tvlUsd: 1 }] }, bills = parseListed(LIST);
const ask = (x: Partial<Ask> = {}): Ask => ({ amount: 5000, days: 365, side: "conv", leave: "any", care: "steady", ...x });

describe("the list of government bills", () => {
  it("keeps only the rows we asked for, and only figures that make sense", () => {
    expect(Object.keys(bills)).toHaveLength(4); expect(parseListed(null)).toEqual({}); expect(parseListed({ data: "x" })).toEqual({});
    expect(parseListed({ data: [null, row(pool("usyc", "BNB"), "3"), row(pool("usyc", "BNB"), -1), row(pool("usyc", "BNB"), 200), row(pool("usyc", "BNB"), 3, null)] })).toEqual({});
  });
  it("lets BNB speak first for a fund that lives on several chains, and adds its money up", () => {
    expect(rateOfFund(TREASURIES.find((t) => t.id === "buidl")!, bills)).toMatchObject({ rate: 4.16, money: 1.17e9 });
    // The list has no row for USDY on BNB, so its money is only what we could count, and it says where.
    expect(rateOfFund(TREASURIES[0], parseListed({ data: [row(pool("usdy", "Arbitrum"), 3.84, 3.2e6)] }))).toMatchObject({ money: 3.2e6, only: ["Arbitrum"] }); expect(rateOfFund(TREASURIES.find((t) => t.id === "buidl")!, bills)!.only).toBeUndefined();
    expect(rateOfFund(TREASURIES.find((t) => t.id === "uktbl")!, bills)).toBeNull(); expect(rateOfFund(TREASURIES[0], undefined)).toBeNull();
    expect(billsRate(bills)).toBeGreaterThan(3.4); expect(billsRate(bills)).toBeLessThan(4.2); expect(billsRate({})).toBeNull();
  });
  it("says for every fund who may buy, how it stands in Malaysia and where its rules are, and names no number twice", () => {
    for (const t of TREASURIES) { expect(t.link).toMatch(/^https:\/\//); for (const x of [t.who, t.least, t.malaysia]) expect(x.length).toBeGreaterThan(5); for (const c of t.chains) if (c.at) expect(c.at).toMatch(/^0x[0-9a-fA-F]{40}$/); expect(HOMES[t.home]).toBeDefined(); }
    expect(new Set(LISTED_POOLS).size).toBe(LISTED_POOLS.length); expect(COIN_HOMES.find((h) => h.coin === "Bitcoin")!.next).toBeNull();
  });
});

describe("what fits", () => {
  it("sends money you may need any day, kept steady, to open lending", () => {
    const a = fitFor(ask(), F, bills); expect(a.best).toMatchObject({ name: "Maple USDC", fails: null });
    expect(a.others.find((x) => x.id === "fixed")!.fails).toContain("only if you stay until"); expect(a.best!.earns).toBeCloseTo(240, -1);
    expect(a.others.every((x) => whyNot(x, a.best).length > 10)).toBe(true);
  });
  it("offers a fixed rate only to somebody who can wait and wants more, and counts what comes after it ends", () => {
    expect(fitFor(ask({ leave: "end" }), F, bills).best!.id).not.toBe("fixed");
    const more = (days: number) => fitFor(ask({ leave: "end", care: "more", days }), F, bills), half = more(200); expect(half.best).toMatchObject({ id: "fixed", until: "2027-05-20" }); expect(half.after).toBe(2.43); expect(more(30).best).toMatchObject({ id: "fixed", until: null });
    // Over a whole year, 145 days at 8.12% and 220 at the vault's 2.43% add less than 5.01% all the way. The bigger number doesn't win.
    const year = more(365); expect(year.best!.id).toBe("deep"); expect(year.others.find((x) => x.id === "fixed")!.earns).toBeCloseTo(232.6, 0); expect(year.best!.earns).toBeCloseTo(250.5, 0);
  });
  it("shows government bills beside it, and never as the winner, because somebody else decides who may buy", () => {
    const a = fitFor(ask(), F, bills); expect(a.gated.map((x) => x.id)).toEqual(["buidl", "usyc"]); expect(a.gated.every((x) => x.gate)).toBe(true); expect([a.best, ...a.others].some((x) => x!.gate)).toBe(false);
    expect(beside(ask(), bills)!.earns).toBeGreaterThan(150); expect(beside(ask(), {})).toBeNull();
  });
  it("never crosses to the other side, and makes nothing up", () => {
    expect(fitFor(ask({ side: "shariah" }), F, bills)).toMatchObject({ best: null, others: [], gated: [] });
    for (const bad of [ask({ amount: 0 }), ask({ days: 0 }), ask({ amount: NaN })]) expect(fitFor(bad, F, bills).best).toBeNull();
    expect(fitFor(ask(), {}, undefined)).toMatchObject({ best: null, gated: [] });
  });
  it("reads the four answers from a link, and nothing else", () => {
    expect(askIn("#5000-365-conv-any-steady")).toEqual(ask()); expect(askIn("#1202.21-30-shariah-end-more")).toMatchObject({ amount: 1202.21, side: "shariah" });
    for (const bad of ["", "#", "#0-365-conv-any-steady", "#5000-365-conv-any", "#5000-365-conv-any-steady<script>", "#-5-1-conv-any-steady"]) expect(askIn(bad), bad).toBeNull();
    expect(safeHref("/app/both/fit#5000-365-conv-any-steady")).toBe("/app/both/fit#5000-365-conv-any-steady"); expect(safeHref("/app/both/fit#5000-365-conv-any-steady\"onclick")).toBeNull();
  });
});

describe("asking the assistant what fits", () => {
  const f = { ...F, bills, fx: { day: "2026-12-24", rates: { MYR: 4 } } } as Facts, hear = (q: string) => understand(q, f)!;
  it("hears the amount, the time and what matters", () => {
    expect(hear("What fits 5,000 for one year?")).toMatchObject({ skill: "fit", amount: 5000, days: 365, fit: { side: "conv", leave: "any", care: "steady" } });
    expect(hear("what fits 2000 for 6 months if I can wait and don't mind the risk")).toMatchObject({ skill: "fit", days: 183, fit: { leave: "end", care: "more" } });
    expect(hear("what fits me on the shariah side").fit).toMatchObject({ side: "shariah" }); expect(hear("suggest the best place for 1000 usdt for 3 months").skill).toBe("fit");
    // Nobody has to say "fit". Asking for the best place, with an amount and a time, is the same question.
    expect(hear("which one is the best for 2000 usdt for 6 months, i dont want risk")).toMatchObject({ skill: "fit", amount: 2000, days: 183, fit: { care: "steady" } }); expect(hear("mana paling selamat untuk 3000 usdt setahun, patuh syariah").fit).toMatchObject({ side: "shariah" }); expect(hear("which yield is best for 1000 for a year").skill).not.toBe("fit");
  });
  it("ranks the government bill funds on today's list, and says it can't sell them", () => {
    const r = say(hear("what is the best treasury fund today?"), f).text; expect(r).toContain("BlackRock BUIDL pays the most today: 4.16% a year"); expect(r).toContain("Large, qualified investors may buy it"); expect(r).toContain("can’t buy them in Bulan yet"); expect(hear("compare usdy and buidl").skill).toBe("bills"); expect(hear("is the bulan treasury safe")?.skill).not.toBe("bills");
  });
  it("gives the sum, the reason, what could go wrong, and a link to the same four answers", () => {
    const r = say(hear("What fits 5,000 for one year?"), f); expect(r.text).toMatch(/^\*\*Closest to what you said: Maple USDC\.\*\*/); for (const x of ["would add about", "**Why:**", "**What could go wrong:**", "not advice", "aren’t a licensed adviser"]) expect(r.text).toContain(x);
    expect(r.links![0].href).toBe("/app/both/fit#5000-365-conv-any-steady"); expect(r.text).not.toMatch(/undefined|NaN|you should|buy this/i);
  });
  it("changes ringgit into dollars first, and has no made-up sum for Shariah", () => {
    expect(say(hear("what fits RM4000 for 1 year"), f).links![0].href).toBe("/app/both/fit#1000-365-conv-any-steady");
    const s = say(hear("what fits me on the shariah side"), f).text; expect(s).toContain("Shariah Income Fund"); expect(s).toContain("no honest sum"); expect(say(hear("apa yang sesuai untuk saya"), f).text).toContain("Paling hampir");
  });
});

describe("a floor", () => {
  it("brings back all of it even if the bold part goes to nothing", () => {
    for (const [amount, years, rate] of [[10_000, 1, 3.8], [10_000, 2, 3.8], [250, 3, 2.1], [1_000_000, 3, 5]]) { const f = floorOf(amount, years, rate)!; expect(f.slow + f.bold).toBeCloseTo(amount, 6); expect(f.end[0]).toMatchObject({ move: -100 }); expect(f.end[0].total).toBeGreaterThanOrEqual(amount - 1e-6); expect(f.end[0].total).toBeLessThan(amount + 0.02); }
  });
  it("leaves more for the bold part when the floor is lower or the time is longer, and nothing at a rate of zero", () => {
    expect(floorOf(10_000, 2, 3.8, 90)!.bold).toBeGreaterThan(floorOf(10_000, 2, 3.8)!.bold); expect(floorOf(10_000, 3, 3.8)!.bold).toBeGreaterThan(floorOf(10_000, 1, 3.8)!.bold); expect(floorOf(1000, 1, 0)).toMatchObject({ slow: 1000, bold: 0 });
    expect(floorOf(10_000, 2, 3.8)!.end.map((e) => e.move)).toEqual([...MOVES]);
  });
  it("refuses what makes no sense", () => { for (const x of [[0, 1, 3, 100], [100, 0, 3, 100], [100, 1, -1, 100], [100, 1, 3, 0], [100, 1, 3, 101], [Infinity, 1, 3, 100]]) expect(floorOf(...(x as [number, number, number, number]))).toBeNull(); });
});
