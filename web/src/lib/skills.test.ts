import { describe, expect, it } from "vitest";
import type { FixedMarket } from "./fixed";
import type { FloatingPool } from "./floating";
import type { Move } from "./moves";
import { hearAll, smallTalk } from "./quick";
import { closest, type Facts, follow, hints, mend, payer, plainSum, pricesFor, say, SKILLS, thingsIn, type Topic, understand } from "./skills";

const M = (id: string, name: string, fixed: number, x: Partial<FixedMarket> = {}): FixedMarket => ({ id, chainId: 1, chain: "Ethereum", address: "0x", pt: "0x", name, by: "", kinds: ["stable"], ends: "2027-05-20", days: 145, listed: null, fixed, floating: null, pool: null, poolMax: null, fees: null, rewards: null, times: null, yieldOnly: null, liquidity: 6.1e6, url: "", ...x });
const P = (id: string, where: string, symbol: string, rate: number, money: number, x: Partial<FloatingPool> = {}): FloatingPool => ({ id, where, note: "", symbol, chain: "Ethereum", rate, month: rate, rewards: 0, money, rwa: false, url: "", ...x });
const W = (avg: number, d = 0.1) => ({ days: [avg - d, avg, avg, avg, avg, avg, avg + d], avg, lo: avg - d, hi: avg + d });
const move = (id: string, name: string, x: Partial<Move> = {}): Move => ({ id, name, price: 49_914.17, d1: 1.4, d7: 9.1, d30: -17.5, d90: -40.9, hi: 87_220, lo: 40_832, fall: 50.2, dearer: 70, days: 90, ...x });
const fixed = [M("f1", "reUSD", 8.12, { by: "re.xyz" }), M("f2", "sUSDfr", 27.58, { by: "Forest Road", liquidity: 4.8e6 }), M("f3", "sUSDe", 4.65, { by: "Ethena", liquidity: 14.8e6, days: 33, ends: "2027-01-28" }), M("f4", "USD3", 8.99, { by: "3Jane", liquidity: 3.5e6 })];
const floating = [P("p1", "Re", "REUSD", 7.67, 1.53e8), P("p2", "Maple", "USDC", 4.85, 6.42e8), P("p3", "Maple", "USDT", 4.76, 2.17e8), P("p4", "Ethena", "SUSDE", 4.78, 8.13e8, { note: "7 days unstaking" }), P("p5", "Apyx Protocol", "APXUSD", 12.9, 1.17e8), P("p6", "Sky", "SUSDS", 3.8, 3.2e9), P("p7", "Aave v3", "USDC", 3.58, 3.5e8)];
const F: Facts = {
  fixed, floating, rates: { USDT: { now: 2.47, week: W(2.43) }, USDC: { now: 2.84, week: W(2.67) }, BTC: { now: 0.06, week: W(0.059, 0.001) }, BNB: { now: 0.007, week: W(0.007, 0.0001) }, SOL: { now: 0.09, week: W(0.09, 0.01) } },
  picks: { status: "live", fetchedAt: "2026-12-26T00:00:00Z", fixed: { best: { of: fixed[0], week: W(8.38, 0.24) }, deep: { of: fixed[2], week: W(4.65) }, seen: 59, passed: 2 }, floating: { best: { of: floating[0], week: W(7.57), age: 268 }, deep: { of: floating[3], week: W(5.01, 0.15), age: 1044 }, seen: 60, passed: 9 } },
  borrow: { USDC: 4.1, USDT: 3.9 }, open: ["USDT"], ready: 9380,
  moves: { BTC: move("BTC", "Bitcoin"), GOLD: move("GOLD", "Gold", { price: 3615.37, d7: -0.5, d30: 1.1, d90: -15.5, hi: 4285, lo: 3425, fall: 17.3, dearer: 77 }), ETH: move("ETH", "Ethereum", { price: 1590 }), BNB: move("BNB", "BNB", { price: 468.2, d30: 12, dearer: 10, fall: 30 }), SOL: move("SOL", "Solana", { price: 61.43 }), AAPL: move("AAPL", "Apple", { price: 344.86, d7: 1.9, d30: -3.1, d90: 1.4, hi: 360.97, lo: 321.48, fall: 9, dearer: 44 }) },
  holds: [{ name: "Test USDT, ready to use", worth: 9380, kind: "cash" }, { name: "Stablecoin Vault", worth: 500, kind: "vault" }, { name: "Money Market Fund", worth: 1620, kind: "fund" }, { name: "USDT owed to Venus", worth: 50, kind: "loan" }],
};
const hear = (q: string, last: Topic | null = null) => follow(q, last, F) ?? understand(q, F);
const shape = (t: Topic | null) => t && `${t.skill}${t.side ? `:${t.side}` : ""}${t.things.length ? ` ${t.things.map((x) => `${x.kind}/${x.id}`).join(",")}` : ""}${t.amount ? ` ${t.cur ?? ""}${t.amount}` : ""}${t.all ? " all" : ""}${t.days ? ` ${t.days}d` : ""}`;

describe("hears what people really ask", () => {
  it.each([
    // buying, selling and the future
    ["Should I buy bitcoin?", "trade:buy price/BTC"], ["should i sell my BNB now", "trade:sell price/BNB"], ["is it a good time to buy gold?", "trade:buy price/GOLD"], ["Is Apple a good buy?", "trade:buy price/AAPL"], ["patut saya beli bitcoin?", "trade:buy price/BTC"],
    ["patut ke saya jual BNB sekarang", "trade:sell price/BNB"], ["will bitcoin go up?", "trade:will price/BTC"], ["can ETH reach 5000", "trade:will price/ETH 5000"], ["buy the dip on solana?", "trade:buy price/SOL"], ["Should I buy?", "trade:buy"], ["should i sell", "trade:sell"], ["bitcoin or gold?", "compare price/BTC,price/GOLD"],
    // which yield
    ["Which one is the better yield?", "yield"], ["which yield is better this week", "yield"], ["fixed or floating?", "yield fixed/,floating/"], ["best fixed rate", "yield fixed/"], ["where should I put my money", "yield"], ["what should i do with 5,000 usdt", "yield 5000"], ["yield mana lebih baik minggu ini?", "yield"], ["recommend me a good yield", "yield"],
    ["Why not the highest rate?", "highest"], ["What pays the most on USDT now?", "highest dollar/USDT"], ["Which vault should I pick, and what does each one pay?", "vaults"], ["which fund should i buy?", "funds"],
    ["Why is reUSD the fixed pick this week, and what could go wrong?", "why fixed/f1"],
    // what if
    ["What if I put 1,000 in for 6 months?", "whatif 1000 183d"], ["if i put this yield at everything", "whatif all"], ["if I put everything in one place", "whatif all"], ["how much would 5000 earn in the vault in 3 months", "whatif vault/USDT 5000 91d"], ["what if i put $2.5k in reUSD for a year", "whatif fixed/f1 $2500 365d"], ["kalau saya letak RM5,000 selama setahun", "whatif RM5000 365d"], ["1000 USDC in the USDC vault for two weeks, how much do i get", "whatif vault/USDC 1000 14d"], ["what if I put 1,000 in USD3 for a year", "whatif fixed/f4 1000 365d"], ["if i invest 1000 in bitcoin", "whatif price/BTC 1000"],
    // beside each other, and what can go wrong
    ["vault vs maple", "compare vault/USDT,floating/p2"], ["compare Maple USDT and Sky", "compare floating/p3,floating/p6"], ["USDC vault or USDT vault", "compare vault/USDC,vault/USDT"], ["is reUSD safe?", "risk fixed/f1"], ["what could go wrong with the vault", "risk vault/USDT"], ["how risky is bitcoin", "risk price/BTC"], ["should I put money in the vault", "risk:buy vault/USDT"],
    // prices and the market
    ["price of btc", "price price/BTC"], ["bitcoin?", "price price/BTC"], ["berapa harga emas hari ini", "price price/GOLD"], ["how is Apple doing", "price price/AAPL"], ["How is the market today?", "market"],
    // the wallet and loans
    ["check my wallet", "wallet"], ["Is my money working?", "wallet"], ["how am i doing", "wallet"], ["semak dompet saya", "wallet"], ["Should I borrow?", "borrow"], ["is it worth looping USDC", "borrow dollar/USDC"],
    ["is now a good time to invest?", "start"], ["how do i start investing", "start"], ["macam mana nak labur", "start"], ["what is the difference between fixed and floating?", "yield fixed/,floating/"],
    // sums
    ["What is 3% of 2,000?", "maths"], ["1,200 x 1.05", "maths"], ["how long until my money doubles at 8%?", "maths"], ["how much do i need to earn 500 a month", "maths"], ["if I save 200 a month for 5 years at 5%", "maths"],
  ])("%s", (q, want) => expect(shape(hear(q))).toBe(want));

  it("leaves other questions alone", () => {
    for (const q of ["hi", "what is a fixed rate?", "how do I add money?", "is my money safe?", "what is a vault?", "who made this?", "put 100 in the vault", "swap 0.1 tBNB to BUSD", "how do I borrow?", "vault or savings?", "vault or fund?", "what is the difference between the vault and a fund", "is more money trading than usual?", "link my phantom wallet", "what does the graph show", "how much are the fees?", "remember that I like gold", "what is interest?"]) expect(shape(understand(q, F)), q).toBeNull();
  });
  it("a step stays a step, and a question about it stays a question", () => {
    expect(hearAll("put 100 in the vault")).toMatchObject({ acts: [{ name: "vault" }] });
    for (const q of ["what if I put 100 in the vault for a year", "should I buy bitcoin", "should i sell my BNB now", "which vault should I pick"]) expect(hearAll(q), q).toBeNull();
    expect(smallTalk("bitcoin?")).toBeNull();
  });
  it("everyday words aren't tickers", () => { expect(thingsIn("near the link, meet me at the dot", F).things).toEqual([]); expect(thingsIn("NEAR and LINK", F).things).toHaveLength(2); expect(thingsIn("compound interest is fluid as usual", F).things).toEqual([]); });
  it("works before any list has arrived", () => { expect(shape(understand("should i buy bitcoin", {}))).toBe("trade:buy price/BTC"); expect(say(understand("which yield is better", {})!, {}).text).toMatch(/can’t read the rates/); });
});
describe("follows a conversation", () => {
  const first = hear("What if I put 1,000 in the vault for 6 months?");
  it.each([["and for a year?", "whatif vault/USDT 1000 365d"], ["what about 5,000", "whatif vault/USDT 5000 183d"], ["and maple?", "whatif floating/p2 1000 183d"], ["what could go wrong?", "risk vault/USDT 1000 183d"], ["everything", "whatif vault/USDT all 183d"]])("%s", (q, want) => expect(shape(hear(q, first))).toBe(want));
  it("keeps the kind of question when only the coin changes", () => {
    const t = hear("should I buy bitcoin?"); expect(shape(hear("and BNB?", t))).toBe("trade:buy price/BNB"); expect(shape(hear("sell?", t))).toBe("trade:sell price/BTC");
    expect(shape(hear("Bitcoin", hear("Should I buy?")))).toBe("trade:buy price/BTC"); expect(shape(hear("which one is safer?", hear("which yield is better this week")))).toBe("risk"); expect(shape(hear("why?", hear("which yield is better this week")))).toBe("why");
  });
  it("starts afresh with a new question, and with nothing before it", () => { expect(shape(hear("price of gold", first))).toBe("price price/GOLD"); expect(follow("and for a year?", null, F)).toBeNull(); expect(follow("what is a bond", first, F)).toBeNull(); });
});
describe("puts slips right", () => {
  it.each([["shuold i buy bitcon", "should i buy bitcoin"], ["wich yeild is beter", "which yield is better"], ["price of etherium", "price of ethereum"]])("%s", (q, want) => expect(mend(q)).toBe(want));
  it("leaves good words alone", () => { for (const q of ["put 100 in the vault", "this band plays good music", "where would I find that"]) expect(mend(q), q).toBeNull(); });
});
describe("answers with figures it was given", () => {
  const ans = (q: string, f = F) => say(hear(q)!, f).text;
  it("a buy: what happened, for, against, and no order", () => {
    const t = ans("Should I buy bitcoin?");
    expect(t).toContain("$49,914.17"); expect(t).toContain("70 of them"); expect(t).toContain("50%"); expect(t).toContain("1,000 put in at the worst moment became 498"); expect(t).toMatch(/For buying.*Against.*Ask yourself/s); expect(t).toContain("0.06%");
  });
  it("a sell weighs the other side", () => { const t = ans("should I sell BNB"); expect(t).toContain("rise of 12.0%"); expect(t).toContain("7.57%"); });
  it("the future: only the past, in either language", () => { expect(ans("will bitcoin go up?")).toMatch(/^Nobody knows/); expect(ans("will bitcoin go up?")).not.toContain("For buying"); expect(ans("patut saya beli bitcoin?")).toMatch(/^Itu keputusan anda/); });
  it("a yield: which looks better, when it doesn't suit, and that both lean on one coin", () => {
    const t = ans("which yield is better this week"); expect(t).toContain("**This week, fixed looks better.**"); expect(t).toContain("20 May 2027"); expect(t).toContain("same coin"); expect(t).toContain("isn’t personal advice");
    expect(ans("what should i do with 5,000 usdt")).toContain("5,000 becomes 5,157.50 by 20 May 2027"); expect(ans("yield mana lebih baik minggu ini?")).toContain("tetap nampak lebih baik");
  });
  it("a what-if: the right sums, the end date, and nothing promised", () => {
    const t = ans("how much would 5000 earn in the vault in 3 months"); expect(t).toContain("**5,030.02**"); expect(t).toContain("so 30.02 more"); expect(t).toMatch(/lowest rate/);
    const y = ans("What if I put 1,000 in for a year?"); expect(y).toContain("by 20 May 2027, when it ends"); expect(y).toContain("**1,075.70**"); expect(y).toContain("**1,024.30**");
    expect(ans("What if I put 1,000 in for 3 months")).toContain("if you stay until 20 May 2027. Leaving in 3 months means that day’s price"); expect(ans("kalau saya letak RM5,000 selama setahun")).toContain("RM5,378.50");
  });
  it("everything: uses what's ready, and says what one place means", () => { const t = ans("if I put everything in one place"); expect(t).toContain("9,380 test USDT"); expect(t).toContain("one failure takes it all"); expect(t).toContain("3 equal parts"); expect(ans("if I put everything in one place", { ...F, ready: undefined })).toContain("1,000 as an example"); });
  it("the highest rates, and why each wasn't picked", () => { const t = ans("why not the highest rate?"); expect(t).toContain("sUSDfr on Ethereum, 27.58% until 20 May 2027: not picked, because it’s over 10%"); expect(t).toContain("USD3 on Ethereum, 8.99% until 20 May 2027: not picked, because it holds only $3.5M"); expect(t).toContain("Our picks this week are reUSD at 8.12% fixed"); });
  it("a comparison names what each does better", () => { expect(ans("bitcoin or gold?")).toContain("Gold did better and fell less"); const t = ans("vault vs maple"); expect(t).toContain("ahead by 2.42 points"); });
  it("a risk names the real one", () => { expect(ans("is reUSD safe?")).toMatch(/reinsurance/); expect(ans("what could go wrong with the vault")).toMatch(/hasn’t been checked by an outside company/); });
  it("sums", () => {
    expect(ans("What is 3% of 2,000?")).toContain("**60**"); expect(ans("1,200 x 1.05")).toContain("**1,260**"); expect(ans("how long until my money doubles at 8%?")).toContain("9 years"); expect(ans("how much do i need to earn 500 a month at 6%")).toContain("**100,000** at 6.00%"); expect(ans("if I save 200 a month for 5 years at 5%")).toMatch(/12,000 of your own money.*\*\*13,563\*\*/s);
    expect(plainSum("(2+3)*4")?.is).toBe(20); expect(plainSum("7 - 2 - 1")?.is).toBe(4); expect(plainSum("alert(1)")).toBeNull(); expect(plainSum("1/0")).toBeNull();
  });
  it("the wallet: total, biggest part, idle money and what's owed", () => { const t = ans("check my wallet"); expect(t).toContain("$11,500"); expect(t).toContain("82% ready to use"); expect(t).toContain("$227.93 a year"); expect(t).toContain("**Owed:** $50"); expect(ans("check my wallet", { ...F, holds: [] })).toMatch(/nothing to check/); });
  it("vaults, highest first, and which are open", () => { const t = ans("which vault should I pick"); expect(t.indexOf("USDC Vault")).toBeLessThan(t.indexOf("Stablecoin Vault")); expect(t).toContain("**Stablecoin Vault**, 2.43% a year, open now"); });
  it("never sounds like an order, a promise or a broken template", () => {
    const qs = [...SKILLS.flatMap((s) => s.tries), "Should I sell bitcoin?", "should I buy gold", "should i sell apple", "patut saya jual BNB", "berapa harga emas", "pasaran hari ini", "which fund should i buy?", "is reUSD safe?", "should I buy HYPE?", "should i buy usdt", "is now a good time to invest?", "macam mana nak labur", "compare Maple and Sky", "gold or the vault?", "how much do i need to earn 500 a month"];
    for (const q of qs) { const t = understand(q, F); if (!t) continue; for (const f of [F, {}]) { const r = say(t, f); expect(r.text, q).not.toMatch(/undefined|NaN|null|—|\[object|[Gg]uarantee|[Yy]ou should (buy|sell)|definitely|risk-free/); expect(r.text.length, q).toBeGreaterThan(20); for (const n of r.next ?? []) expect(n.length, n).toBeLessThan(60); } }
  });
  it("asks which one when nothing was named, and admits what it doesn't know", () => { expect(ans("Should I buy?")).toMatch(/Which one/); expect(ans("should I buy HYPE?")).toMatch(/don’t have a price history for HYPE/); });
  it("fetches only the prices it needs", () => { expect(pricesFor(hear("bitcoin or gold?")!)).toEqual(["BTC", "GOLD"]); expect(pricesFor(hear("which yield is better")!)).toEqual([]); expect(pricesFor(hear("how is the market today")!)).toHaveLength(5); });
  it("a payer has no made-up figures", () => { expect(payer({ kind: "fixed", id: "nope" }, F)).toBeNull(); expect(payer({ kind: "vault", id: "USDT" }, {})).toBeNull(); });
});
describe("offers questions", () => {
  it("while someone types", () => { expect(hints("should i b")[0]).toMatch(/^Should I b/); expect(hints("bitcoin").some((h) => /Bitcoin/.test(h))).toBe(true); expect(hints("x")).toEqual([]); });
  it("and when nothing matched", () => expect(closest("zzzz qqqq")).toHaveLength(3));
  it("every example is one something here can answer", () => { for (const q of SKILLS.filter((s) => s.id !== "do" && s.id !== "risk").flatMap((s) => s.tries)) expect(understand(q, F), q).not.toBeNull(); });
});
