import { describe, expect, it } from "vitest";
import { quickAnswer, safeHref } from "./ask";
import { EVERYDAY } from "./everyday";
import type { FixedMarket } from "./fixed";
import type { FloatingPool } from "./floating";
import { coinAsked } from "./halal";
import { DONT_KNOW, know, plainly } from "./know";
import type { Move } from "./moves";
import { aboutMine, hearAll, smallTalk } from "./quick";
import { type Facts, follow, mend, needsFx, say, type Topic, needsRates, understand } from "./skills";

const M = (id: string, name: string, fixed: number, x: Partial<FixedMarket> = {}): FixedMarket => ({ id, chainId: 1, chain: "Ethereum", address: "0x", pt: "0x", name, by: "", kinds: ["stable"], ends: "2027-05-20", days: 145, listed: null, fixed, floating: null, long: null, liquidity: 9e6, url: "", ...x }) as FixedMarket;
const P = (id: string, where: string, symbol: string, rate: number, money: number, x: Partial<FloatingPool> = {}): FloatingPool => ({ id, where, note: "", symbol, chain: "Ethereum", rate, month: rate, rewards: 0, money, rwa: false, url: "", ...x });
const W = (avg: number, d = 0.1) => ({ days: [avg - d, avg, avg, avg, avg, avg, avg + d], avg, lo: avg - d, hi: avg + d });
const move = (id: string, name: string, price: number, hi: number): Move => ({ id, name, price, d1: 1.4, d7: 9.1, d30: -17.5, d90: -40.9, hi, lo: price * 0.8, fall: 50.2, dearer: 70, days: 90 }) as Move;
const fixed = [M("f1", "reUSD", 8.12, { by: "re.xyz" }), M("f2", "sUSDfr", 27.58, { by: "Forest Road", liquidity: 4.8e6 })], floating = [P("p1", "Re", "REUSD", 7.67, 1.53e8), P("p2", "Maple", "USDC", 4.85, 6.42e8), P("p5", "Apyx Protocol", "APXUSD", 12.9, 1.17e8)];
const F: Facts = {
  fixed, floating, rates: { USDT: { now: 2.47, week: W(2.43) }, USDC: { now: 2.84, week: W(2.67) }, BTC: { now: 0.06, week: W(0.059, 0.001) }, BNB: { now: 0.007, week: W(0.007, 0.0001) }, SOL: { now: 0.09, week: W(0.09, 0.01) } },
  picks: { status: "live", fetchedAt: "2026-12-26T00:00:00Z", fixed: { best: { of: fixed[0], week: W(8.38, 0.24) }, deep: null, seen: 59, passed: 2 }, floating: { best: { of: floating[0], week: W(7.57), age: 268 }, deep: null, seen: 90, passed: 6 } } as unknown as Facts["picks"],
  borrow: { USDC: 4.1, USDT: 3.9 }, open: ["USDT"], ready: 9380, fx: { day: "2026-12-24", rates: { MYR: 4.159, IDR: 18_429, PHP: 64.105, THB: 33.91, SGD: 1.2991 } },
  units: { "money-market": { price: 1.0004, at: 1_798_163_000, old: false }, "govt-bond": { price: 0.9853, at: 1_798_163_000, old: false }, "shariah-income": { price: 1.0254, at: 1_798_163_000, old: false } },
  moves: { BTC: move("BTC", "Bitcoin", 50_000, 100_000), ETH: move("ETH", "Ethereum", 1590, 3180), BNB: move("BNB", "BNB", 500, 625), SOL: move("SOL", "Solana", 60, 120), GOLD: move("GOLD", "Gold", 3600, 4000), AAPL: move("AAPL", "Apple", 340, 360), NVDA: move("NVDA", "NVIDIA", 200, 220), MSFT: move("MSFT", "Microsoft", 500, 520), TSLA: move("TSLA", "Tesla", 300, 480), SPY: move("SPY", "S&P 500 ETF", 700, 720) },
  holds: [{ name: "Test USDT, ready to use", worth: 9380, kind: "cash" }],
};

/** The same order the assistant uses on screen: what's certain first, what has to be worked out next, and a second look at the spelling last. */
function route(q: string, last: Topic | null = null): { by: string; text: string } {
  const hello = smallTalk(q);
  if (hello) return { by: "talk", text: hello };
  if (coinAsked(q)) return { by: "halal", text: quickAnswer(q, F).text };
  if (aboutMine(q)) return { by: "mine", text: "" };
  const one = (x: string) => {
    const p = hearAll(x);
    if (p) return { by: `do:${"acts" in p ? p.acts.map((a) => a.name).join("+") : "ask"}`, text: "acts" in p ? "" : p.ask };
    const set = plainly(x);
    if (set) return { by: set.id, text: set.text };
    const t = follow(x, last, F) ?? understand(x, F);
    if (t) return { by: t.skill, text: say(t, F).text };
    const r = quickAnswer(x, F);
    return r.text === DONT_KNOW(x) ? null : { by: know(x)?.id ?? "list", text: r.text };
  };
  return one(q) ?? (mend(q) ? one(mend(q)!) : null) ?? { by: "nothing", text: DONT_KNOW(q) };
}

/** What people really type. The word on the left is the answer they should land on. */
const ASKED: Record<string, string[]> = {
  // one deposit on both sides
  "both-sides": ["what is both sides", "how does both sides work", "both sides", "can i put money in one deposit and split it in two", "apa itu both sides", "how can i earn from defi and tradfi at the same time"],
  "both-change": ["can i change my split later", "how do i change the split", "can i move the split later on both sides"], "both-out": ["how do i take money out of both sides", "how do i withdraw from both sides"], "both-safe": ["is both sides safe", "who controls both sides", "what can go wrong with both sides"], "both-fee": ["does both sides take a fee?", "is both sides free", "ada yuran untuk dua-dua belah?"],
  "fund-to-vault": ["why can't i move money from the fund to the vault at once?", "can i move from a fund into the vault", "boleh ke pindah dari dana ke peti"],
  sides: ["what are the two sides of bulan"], "earn-both": ["what does earn on both sides mean"],
  // payday, family and what else is new
  "payday-when": ["when is payday", "when is the next full moon", "bila bulan penuh seterusnya"], "moon-fee": ["how much do you take from my interest", "berapa bulan ambil daripada faedah saya"],
  payday: ["what is payday", "how does payday work", "what happens at full moon", "apa itu bulan penuh"], family: ["how do i name my heirs", "can i add my family", "siapa waris saya", "can i choose a custodian", "what is hibah here"],
  "become-auditor": ["how do i become an auditor", "i want to apply as an auditor in uganda", "what if the fbi asks for my data"], treasuries: ["what is usdy", "can i buy t-bills", "us treasury", "which treasuries are on bnb", "what are rwas", "is ondo safe"], usdg: ["can i use usdg", "what is usdg"],
  floor: ["what is a floor", "how do i protect my capital"], "get-paid": ["can i get my salary here", "can i get paid in bulan", "boleh terima gaji di sini"], "btc-fund": ["do you have a bitcoin fund", "bitcoin etf", "when is the btc fund open"],
  fit: ["what fits 5,000 for one year", "what fits me", "which one suits me", "suggest the best place for 2000 usdt for 6 months", "apa yang sesuai untuk saya", "what fits 3000 for 1 year if i can wait"],
  // who we are
  licensed: ["is bulan legal", "are you licensed", "is bulan regulated", "is this legal", "ada lesen tak"], trust: ["why should i trust you", "can i trust you"], scam: ["is it a scam", "is this legit", "scam ke"], company: ["what is move labs"], kyc: ["do i need kyc", "do you need my passport"],
  closes: ["what if bulan closes down", "what happens if you disappear", "what if the company goes bankrupt"], business: ["how do you make money", "what's your business model"], users: ["how many users do you have"], token: ["do you have a token", "when airdrop?", "is there a bulan coin"],
  contact: ["how do i contact you", "customer support", "can i talk to a human"], countries: ["which countries can use this", "is it available in indonesia"], "open-source": ["is the code open source", "where is your github"], contracts: ["what contracts are deployed"], different: ["what's the difference between you and other defi apps", "which is better bulan or pendle"],
  exchange: ["why not just use binance"], cz: ["who is cz", "what is yzi labs"], "zama-here": ["how is zama used here", "why do you need zama"],
  // what could go wrong
  insured: ["is my money insured", "is it guaranteed", "ada jaminan tak", "do i get a refund"], peg: ["what happens if USDT loses its peg", "what if usdc crashes"], "venus-fails": ["what happens if venus gets hacked", "what if venus stops paying", "what if the contract fails"], seed: ["what if i lose my seed phrase", "i forgot my secret phrase"], liquidated: ["when do i get liquidated", "how do i avoid liquidation"],
  scared: ["i'm scared to invest", "saya takut nak melabur"], rich: ["how do i become rich"], crash: ["what if the market crashes", "what happens in a recession"], hacked: ["someone hacked my wallet", "i clicked a bad link", "saya kena tipu"], death: ["what happens to my money if i die", "what if i get sick and end up in hospital", "kalau saya meninggal macam mana duit saya"],
  // getting going
  begin: ["how do i start", "where do i start", "how do i begin", "macam mana nak mula"], today: ["what should i do today"], simple: ["explain it like i'm 5", "i am new, explain like i am 5"], again: ["i don't understand", "can you explain again"], minimum: ["what is the minimum deposit", "berapa minimum"], "add-network": ["how do i add bnb testnet to metamask", "wrong network"],
  "get-coins": ["how do i get test usdt", "how to get bnb", "where can i get free test coins"], "how-swap": ["how do i swap usdt to bnb"], "how-vault": ["how do i put money in the vault", "macam mana nak masukkan duit dalam vault"], "how-fund": ["how do i buy a fund"], "how-save": ["how do i lend my usdt"], "how-borrow": ["how do i borrow usdt"], "how-repay": ["how do i repay my loan"], "how-loop": ["how do i use multiply"],
  "how-prove": ["how do i prove my balance", "what is a certificate for"], "how-access": ["how do i give my accountant access"], password: ["how do i change my password", "i forgot my password"], dark: ["how do i turn on dark mode"],
  // something looks wrong
  "tx-failed": ["why did my transaction fail", "my swap is stuck", "kenapa transaksi saya gagal"], undo: ["how do i cancel my transaction", "i sent it to the wrong address"], "not-showing": ["my money not showing", "where is my usdt", "duit saya tak masuk"],
  // in and out
  "cash-out": ["how to cash out to my bank", "macam mana nak keluarkan duit ke bank"], "how-long-out": ["can i withdraw anytime", "can i take my money out early", "how long does a withdrawal take"], "when-paid": ["when do i get the interest", "bila saya dapat faedah"], "borrow-how-much": ["how much can i borrow with 1 bnb"], "which-pool": ["which pool is best"], "apy-apr": ["APY vs APR"], "my-orders": ["show me my orders"], profit: ["how much did i earn", "am i making money"], tax: ["do i pay tax on this"], news: ["any news today"], predict: ["can you predict the price"],
  "fund-hours": ["what time does the fund close"], "fund-manager": ["who manages the fund"], "fund-holds": ["what does the shariah fund hold", "what is inside the money market fund"], chain: ["which chain are you on"], "other-chains": ["can i use solana", "can i send from ethereum"], "company-use": ["can my company use this"], "app-store": ["is there an app"], candles: ["how do i read a candlestick chart"], support: ["what is support and resistance"],
  "halal-yield": ["which yield is halal", "best shariah yield", "kadar mana yang patuh syariah"], "fixed-end": ["what happens when the fixed rate ends"], "fixed-early": ["can i sell the fixed one early"], switch: ["is it worth switching", "should i move my usdt to the vault"], "sell-all": ["should i sell everything"], wait: ["should i wait"], "moves-daily": ["does the yield change every day", "how often do rates change"],
  // the second round of real questions
  paused: ["why can't i buy the fund", "why is buying paused"], signing: ["what am i signing", "what does signing do"], maximum: ["what is the maximum i can put in"], "stocks-crypto": ["should i invest in stocks or crypto"], "hold-cash": ["is it better to hold cash"], "beat-inflation": ["how do i protect myself from inflation"], "lost-money": ["i lost money what do i do"], "bank-replace": ["can bulan replace my bank"], problem: ["what problem do you solve", "who are your competitors"], more: ["tell me more", "this is confusing", "why"],
  chat: ["what do you know about me", "what do you remember", "what have you saved about me", "apa yang awak tahu tentang saya"],
  legal: ["is crypto legal in malaysia", "is bitcoin legal"], "team-sees": ["can the team see my balance", "can you see my balance"], "zama-down": ["what happens if zama goes down"], "loop-risk": ["how risky is multiply", "is multiply safe"], "auto-off": ["turn off auto rebalance"], statement: ["download statement", "can i get a monthly statement"],
  "where-money": ["where is my money now", "duit saya kat mana"], "two-usdt": ["why are there two USDT", "what is the difference between USDT for funds and USDT for Venus", "kenapa ada dua usdt"], menu: ["what is the Bulan group in the menu", "what do the groups in the menu mean"], zero: ["why is my balance 0", "why is my wallet empty"], "loan-grew": ["why did my loan go up"], "more-than": ["can i lose more than i put in"], held: ["how much money is in the vault", "what is your tvl"], updates: ["when do prices update", "are these rates live"], roadmap: ["roadmap", "what's next for bulan"],
  "why-bnb": ["why bnb chain"], "real-funds": ["are the funds real"], "solana-earn": ["can i earn on solana"], "coin-safe": ["is usdt safe", "is usdc backed"], "safe-connect": ["is it safe to connect my wallet"], "why-connect": ["why do i need to connect my wallet", "kenapa kena sambung dompet"], "cant-connect": ["why can't i connect my wallet", "metamask login failed"], erc7984: ["what is erc-7984"],
  "fund-switch": ["can i switch from one fund to another"], batch: ["what is a batch", "how many people are in the batch"], "stop-loss": ["should i use stop loss"], "order-private": ["is my order private", "is my balance hidden"], "save-goal": ["i want to save for a house", "i want to buy a car in 2 years"], retire: ["how much do i need to retire"],
  // privacy
  "private-vault": ["can i earn in private", "what is the private vault", "peti sulit", "boleh saya simpan secara sulit?", "can i save in private"], "private-vault-risk": ["is it safe to use the private vault", "adakah peti sulit selamat"], "private-vault-fee": ["what are the fees of the private vault"], "private-vault-out": ["how do i take money out of the vault in private"], "private-rate": ["does private pay less interest"], "private-key": ["where is my private key", "someone asked for my private key"],
  "batch-empty": ["what if nobody else joins my batch", "what if no one else is in the batch", "what happens if only two people join", "what if I am the only one in the batch", "kalau tiada orang lain masuk macam mana", "what if the batch never fills up"],
  "which-private": ["which vaults are private?", "is the USDC vault private?", "are all vaults sealed", "peti mana yang sulit", "how do I put money in the bitcoin vault privately"],
  "send-shares": ["can I send vault shares to a friend?", "how do i transfer my shares of the vault", "boleh saya hantar syer peti kepada kawan"], "seal-shares": ["how do I seal my vault shares?", "how do i hide my shares"],
  "what-shows": ["what does the public see when I use the private vault?", "what can other people see", "what can others know about me", "apa yang orang lain nampak"],
  "private-how": ["how do i buy in private"], "private-wait": ["how long does a private order take", "why do i have to wait for 3 people"], "who-sees": ["who can see my money", "siapa boleh nampak duit saya"], "tax-office": ["can the tax office see my balance"],
  // worked out from live figures
  trade: ["shud i buy btc", "should i take profit on bnb", "should i dca bitcoin", "is it too late to buy bitcoin", "jual sekarang ke tunggu", "should i buy more", "should I buy bitcoin now?", "when will bnb go back to 1000", "is solana dead", "is gold a good investment", "why is btc falling", "any news about bnb", "what happened to bitcoin", "patut tak beli bitcoin sekarang"], compare: ["BTC or ETH?", "bitcoin vs s&p", "usdt or usdc"], dip: ["should I buy the dip"], market: ["macam mana market hari ni", "how is the market today", "which coin should i buy", "what stock should i buy", "best crypto to buy"],
  yield: ["which yield is best for me", "i have 5000 ringgit, what should i do", "i have 1000 dollars where should i put it", "best yield without lock", "fixed vs floating", "ada RM2000 nak buat apa", "what do you recommend", "what would you do", "lebih baik tetap atau terapung", "nak simpan 3 bulan mana bagus"], risk: ["what is the safest way to earn", "is venus safe", "what if bitcoin crashes", "what is reusd", "why is reusd so high", "is the money market fund good"], target: ["can i get 10% a year", "boleh dapat 8% setahun?"], fair: ["is 7.5% good", "is 20% a year too good to be true"],
  drop: ["what if rates drop", "what happens if interest rates go up"], low: ["why is the yield so low", "kenapa kadar rendah"], bank: ["is this better than fixed deposit", "is it better than ASB", "apa beza dengan ASB"], swap: ["100 usdt in ringgit", "convert 50 usd to rm", "how much is 1 bnb in ringgit", "rm 1000 in usdt", "dollar rate today"], zakat: ["zakat on crypto how much", "do i pay zakat on my vault"], unit: ["what is the price of the money market fund", "berapa harga dana", "how much does the money market fund pay"], whatif: ["how much would i earn with 10000 in the vault", "all in on fixed?", "should i put all my money in the vault"], amount: ["how much is gold per gram", "how much is 0.1 btc", "how many btc can i buy with 1000", "if btc goes to 100k how much is 0.1 btc"], lockin: ["should i lock now or wait", "will rates go up", "is it better to lock in now"], split: ["how should i split 10000", "give me a plan for 10000", "what if i put half in fixed and half in floating", "how do i diversify"], rate: ["what does the usdc vault pay", "vault rate now", "how's the vault doing", "berapa kadar vault"], vaults: ["vault mana paling tinggi"], highest: ["top 5 yields", "best yield on bnb chain"], wallet: ["is my portfolio good", "what am i doing wrong"], maths: ["how to invest rm100 a month", "invest 500 monthly for 5 years","10000 at 5% for 3 years", "if i save 200 a month for 2 years"], price: ["berapa harga emas"], borrow: ["should i borrow to buy more btc"],
  // small talk
  talk: ["thanks bro", "ok", "no", "lol", "you there?", "are you a real person", "you're stupid", "what can you do", "what day is it"], mine: ["how do i see my balance"],
};
describe("everyday questions", () => {
  it.each(Object.entries(ASKED).flatMap(([by, qs]) => qs.map((q) => [q, by] as const)))("%s → %s", (q, by) => expect(route(q).by).toBe(by));
  it("still does what it's told, when it's told to do something", () => {
    for (const [q, by] of [["swap 0.1 BNB to BUSD", "do:swap"], ["convert 0.1 bnb to busd", "do:swap"], ["put 100 in the vault", "do:vault"], ["save 100 USDT", "do:lend_or_borrow"], ["repay 50 USDT", "do:lend_or_borrow"], ["buy 100 of the money market fund", "do:buy_fund"], ["dark mode", "do:change_settings"], ["i'm new here", "do:show_around"]]) expect(route(q).by, q).toBe(by);
  });
  it("answers in Malay when asked in Malay", () => { for (const q of ["ada lesen tak", "macam mana nak mula", "berapa minimum", "siapa boleh nampak duit saya", "bila saya dapat faedah", "kenapa kadar rendah", "apa beza dengan ASB", "boleh dapat 8% setahun?"]) expect(route(q).text, q).toMatch(/\b(anda|ialah|dan|yang|tidak|kadar|setahun)\b/i); });
});
describe("each set answer", () => {
  const said = EVERYDAY.map((t) => ({ t, en: typeof t.a === "function" ? t.a("what does the fund hold", {}) : t.a }));
  const malay = (t: (typeof EVERYDAY)[number]) => (typeof t.ms === "function" ? t.ms() : t.ms ?? "");
  it("is plain, and has no leftovers", () => { for (const { t, en } of said) for (const x of [en, malay(t)]) { expect(x, t.id).not.toMatch(/—|undefined|null|\[object|  /); expect(x.length, t.id).toBeLessThan(900); } });
  it("never promises, and never tells anyone to buy", () => { for (const { t, en } of said) expect(en, t.id).not.toMatch(/\b(we guarantee|risk-free|you should (buy|sell)|definitely|the (first|only|best) (app|fund))\b/i); });
  it("links only to pages of ours", () => { for (const { t, en } of said) { for (const l of t.links ?? []) expect(safeHref(l.href), `${t.id} ${l.href}`).toBe(l.href); for (const m of `${en} ${malay(t)}`.matchAll(/\]\(([^)]+)\)/g)) expect(safeHref(m[1]), t.id).toBe(m[1]); } });
  it("offers questions that have an answer of their own", () => { for (const { t } of said) for (const q of t.next ?? []) { const r = route(q); expect(r.by, `${t.id}: ${q}`).not.toBe("nothing"); expect(r.by, `${t.id}: ${q}`).not.toBe(t.id); } });
  it("has its own name", () => { const ids = EVERYDAY.map((t) => t.id); expect(new Set(ids).size).toBe(ids.length); });
  it("gives way to the wallet: signed in, 'what should I do today' isn't the beginner's list", () => { expect(plainly("what should i do today", { address: "0x1" })?.text).toContain("check my wallet"); expect(plainly("what should i do today")?.text).toContain("Three steps"); });
});
describe("figures behind the everyday answers", () => {
  const ans = (q: string, f = F) => say(understand(q, f)!, f).text;
  it("a price to reach", () => { expect(ans("when will bnb go back to 1000")).toContain("it would have to rise 100%"); expect(ans("can btc hit 25000")).toContain("it would have to fall 50%"); });
  it("a dip, from the highest price", () => { const t = ans("should I buy the dip"); expect(t).toContain("**Bitcoin:** 50% below $100,000.00"); expect(t).toContain("**Gold:** 10% below $4,000.00"); });
  it("a target: what pays it, and why it isn't a pick", () => { const t = ans("can i get 10% a year"); expect(t).toMatch(/^\*\*Not with this week’s picks/); expect(t).toContain("8.12%"); expect(t).toContain("sUSDfr"); expect(t).toContain("over 10%"); expect(ans("can i get 8% a year")).toMatch(/^\*\*Yes, at this week’s rates/); });
  it("an offered rate, beside real ones", () => { expect(ans("is 20% a year good")).toContain("far above"); expect(ans("is 7.5% good")).toContain("in line with"); expect(ans("is 1% good")).toContain("below"); });
  it("rates that halve or double", () => { expect(ans("what if rates drop")).toContain("12.15 a year instead of 24.30"); expect(ans("what if rates go up")).toContain("48.60 a year instead of 24.30"); expect(ans("what if rates drop")).toContain("still 81.20 a year"); });
  it("zakat: 2.5%, and the line set by gold", () => {
    const t = ans("zakat on RM60000"); expect(t).toContain("**RM1,500**"); expect(t).toContain("85 grams of gold"); expect(t).toContain("$9,838.13"); expect(t).toContain("ask your own zakat centre"); expect(t).not.toContain("below the line");
    expect(ans("zakat on 1000 usdt")).toContain("below the line"); expect(ans("zakat on crypto how much", { ...F, moves: {}, fx: null })).toContain("2.5%");
  });
  it("money in and out of ringgit, with the day of the rate", () => {
    expect(ans("100 usdt in ringgit")).toContain("**100 USDT is about RM415.90.**"); expect(ans("100 usdt in ringgit")).toContain("24 Dec 2026"); expect(ans("rm 1000 in usdt")).toContain("240.44 USDT"); expect(ans("how much is 1 bnb in ringgit")).toContain("RM2,079.50"); expect(ans("convert 50 usd to rm")).toContain("$50 is about RM207.95"); expect(ans("100 usdc in pesos")).toContain("₱6,410.50"); expect(ans("100 usdt in ringgit", { ...F, fx: null })).toMatch(/can’t read/);
  });
  it("some of a coin", () => { expect(ans("how much is 0.1 btc")).toContain("**0.1 Bitcoin is worth about $5,000.00** now"); expect(ans("if btc goes to 100k how much is 0.1 btc")).toMatch(/At \$100,000.00 it would be worth \$10,000.00. That’s a rise of 100%/); expect(ans("how many btc can i buy with 1000")).toContain("$1,000 buys about 0.02 Bitcoin"); expect(ans("how many btc can i buy with rm1000")).toContain("RM1,000 buys about 0.004809 Bitcoin"); });
  it("locking or waiting: a line to compare with, and no forecast", () => { const t = ans("should i lock now or wait"); expect(t).toMatch(/^Nobody knows where rates go/); expect(t).toContain("averages more than 8.12%"); expect(t).toContain("averaged 7.57%, between 7.47% and 7.67%"); expect(ans("should i lock now or wait", { ...F, picks: null })).toMatch(/can’t read/); });
  it("ways to split, and the fixed part counts only until its end", () => { const t = ans("how should i split 10000"); expect(t).toContain("**All in the Stablecoin Vault:** 10,243"); expect(t).toContain("**Half fixed, half floating:** 10,536"); expect(t).toContain("**Three equal parts:** 10,438"); expect(t).toContain("depend on the same coin"); expect(t).toContain("I can’t choose the mix for you"); });
  it("what one place pays", () => { const t = ans("what does the usdc vault pay"); expect(t).toContain("**USDC Vault pays 2.84% a year now.**"); expect(t).toContain("averaged 2.67%"); });
  it("one chain only", () => { const on = { ...F, floating: [...floating, P("p9", "Venus", "USDT", 3.1, 4e7, { chain: "BNB" })] }; const t = ans("best yield on bnb chain", on); expect(t).toContain("on BNB"); expect(t).toContain("Venus USDT"); expect(t).not.toContain("Apyx"); expect(ans("best yield on tron")).toContain("I don’t see a dollar rate on Tron"); });
  it("a fund has no rate to quote", () => expect(ans("how much does the money market fund pay")).toMatch(/^A fund doesn’t pay a set rate/));
  it("grams of gold, in ringgit when asked", () => { const t = ans("how much is 1 gram of gold in ringgit"); expect(t).toContain("**1 gram of gold is worth about RM481.37, or $115.74.**"); expect(ans("how much is 10g of gold")).toContain("$1,157.43"); expect(ans("berapa harga 5 gram emas")).toContain("RM2,406.87"); expect(ans("price of gold per gram", { ...F, fx: null })).toContain("$115.74"); });
  it("what to save each month for a goal", () => { const t = ans("how much should i save a month to have 50k in 5 years"); expect(t).toContain("**833.33** with no interest at all"); expect(t).toContain("**785.10** at 2.43%"); expect(ans("how do i get 1 million in 10 years")).toContain("**8,333.33** with no interest"); expect(ans("how much do i need to save to reach rm100000 in 10 years at 5%")).toContain("**RM647.82** at 5.00%"); expect(ans("berapa perlu simpan untuk 50000 dalam 5 tahun")).toContain("**785.10** pada 2.43%"); });
  it("how long a goal takes", () => { expect(ans("how long to reach 100k if i save 1000 a month")).toContain("Saving 1,000 a month: **7 years and 8 months**"); expect(ans("if i save rm500 a month how long until i have rm50000")).toContain("Saving RM500 a month: **7 years and 8 months**"); expect(ans("how long to reach 100k")).toContain("Saving 2,000 a month: **4 years**"); });
  it("sums are never read as a question about their own balance", () => { for (const q of ["how much should i save a month to have 50k in 5 years", "how much will i have if i invest 1000 for 5 years", "if i save 500 a month for 10 years how much will i have"]) expect(aboutMine(q), q).toBe(false); for (const q of ["how much do i have", "berapa duit saya ada", "how much do i owe"]) expect(aboutMine(q), q).toBe(true); expect(ans("how much will i have if i invest 1000 for 5 years")).toContain("**1,000 for 5 years**"); });
  it("says which languages it reads, in the language of the question", () => { expect(DONT_KNOW("这个安全吗")).toMatch(/英文和马来文/); expect(DONT_KNOW("สวัสดี")).toMatch(/ภาษาอังกฤษ/); expect(DONT_KNOW("이거 안전해?")).toMatch(/English and Malay/); expect(DONT_KNOW("qwerty")).toMatch(/^I don’t have an answer/); });
  it("Malay questions get the vaults and the top rates in Malay", () => { expect(ans("vault mana paling tinggi")).toMatch(/^Ada 5 peti/); expect(ans("kadar paling tinggi")).toMatch(/Kadar tetap tertinggi/); });
  it("a goal without today's rates still gets an honest sum", () => { const none = { ...F, rates: undefined, picks: null }; expect(ans("how long to reach 100k if i save 1000 a month", none)).toMatch(/with no interest at all:\n- Saving 1,000 a month: \*\*8 years and 4 months/); expect(ans("how much to save for 50000 in 5 years", none)).toContain("**833.33** with no interest at all"); });
  it("waits for the rates only when an answer uses them", () => { const wait = (q: string) => needsRates(understand(q, F)!); for (const q of ["how long to reach 100k", "how should i split 10000", "which yield is better", "how much to save for 50000 in 5 years"]) expect(wait(q), q).toBe(true); for (const q of ["1+1", "what is 15% of 2000", "should i buy bitcoin", "how much is 0.1 btc", "100 usdt in ringgit"]) expect(wait(q), q).toBe(false); });
  it("gold by the gram", () => { expect(ans("how much is gold per gram")).toContain("$115.74, or RM481.37"); });
  it("a fund's price, with the day it was signed", () => { const t = ans("what is the price of the money market fund"); expect(t).toContain("1.0004 USDT a unit, signed on 25 Dec 2026"); expect(t).not.toContain("Bond"); expect(ans("fund prices").match(/USDT a unit/g)).toHaveLength(3); expect(ans("fund prices", { ...F, units: {} })).toMatch(/can’t read/); expect(ans("fund prices", { ...F, units: { "money-market": { price: 1, at: 1_798_163_000, old: true } } })).toContain("buying pauses"); });
  it("ringgit savers hear about the dollar too", () => { const t = ans("i have 5000 ringgit, what should i do"); expect(t).toContain("RM5,000 is about $1,202.21 today"); expect(t).toContain("in ringgit you’d also gain or lose"); });
  it("shares when shares were asked for", () => { const t = ans("what stock should i buy"); expect(t).toContain("NVIDIA"); expect(t).not.toContain("Ethereum"); });
  it("says it when one side of a comparison is missing", () => expect(ans("btc vs eth", { ...F, moves: { BTC: F.moves!.BTC } })).toContain("I can’t read Ethereum right now"));
  it("why a price moved: honest about the news", () => expect(ans("why is btc falling")).toMatch(/^I don’t read the news/));
  it("the vault's interest: who pays it on testnet", () => expect(ans("what are the risks of the vault")).toContain("On testnet our team pays it"));
  it("fetches the exchange rate only when it's needed", () => { expect(needsFx(understand("100 usdt in ringgit", F)!)).toBe(true); expect(needsFx(understand("zakat on my savings", F)!)).toBe(true); expect(needsFx(understand("should i buy bitcoin", F)!)).toBe(false); });
  it("a new pair after a question about one coin", () => { const t = understand("should i buy gold", F); expect(follow("btc or eth?", t, F)).toMatchObject({ skill: "compare" }); });
});

describe("a conversation keeps its thread", () => {
  const talk = (...said: string[]) => { let last: Topic | null = null, text = ""; for (const q of said) { expect(plainly(q)?.id, q).toBeUndefined(); last = follow(q, last, F) ?? understand(q, F); expect(last, q).not.toBeNull(); text = say(last!, F).text; } return text; };
  it("money in another currency, and another amount", () => { expect(talk("100 usdt in ringgit", "and 500", "and in rupiah")).toContain("**500 USDT is about Rp9,214,500.**"); expect(talk("100 usdt in ringgit", "how about 1 btc")).toContain("1 Bitcoin is about RM207,950"); });
  it("one vault after another, then a sum", () => { expect(talk("what does the usdc vault pay", "and the usdt one?")).toContain("**Stablecoin Vault pays 2.47% a year now.**"); expect(talk("what does the usdc vault pay", "what could go wrong?", "what if i put 1000 in it")).toContain("**USDC Vault** at 2.67%: **1,026.70**"); });
  it("a split with another amount and time", () => { const t = talk("how should i split 10000", "and 50000", "for 6 months"); expect(t).toContain("50,000 for 6 months"); expect(t).toContain("**Three equal parts:**"); });
  it("some of a coin, then another, then what to do with it", () => { expect(talk("how much is 0.1 btc", "and 0.5 eth")).toContain("**0.5 Ethereum is worth about $795.00**"); expect(talk("how much is 0.1 btc", "should i buy it")).toContain("**Bitcoin is $50,000.00.**"); expect(talk("how much is 1 gram of gold in ringgit", "and 5 grams")).toContain("RM2,406.87"); });
  it("a savings goal with another time and rate", () => { const t = talk("how much to save for 50000 in 5 years", "and in 10 years", "at 5%"); expect(t).toContain("To reach 50,000 in 10 years"); expect(t).toContain("**323.91** at 5.00%"); });
  it("time, amount and risk after a yield", () => { expect(talk("which yield is better this week", "and for 6 months?", "with 5000")).toContain("**5,000 for 6 months**"); expect(talk("which yield is better this week", "is it safe")).toContain("reinsurance"); });
});
