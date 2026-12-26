import type { IsoName } from "./art";
import type { Reply } from "./ask";
import { SHORT } from "./brand";
import { atRate, type FixedMarket } from "./fixed";
import type { FloatingPool } from "./floating";
import { day, fmtPct, fmtUsdCompact } from "./format";
import { COINS } from "./halal";
import { isMalay } from "./know";
import { type Move, PRICED, type Priced } from "./moves";
import { failFixed, failFloating, type Picks, versus, waitOf } from "./picks";
import { tidy } from "./quick";
import { VAULTS, vaultBy, type VaultId, type VaultRates, type Week } from "./vaults";

/**
 * What the assistant can work out by itself, with live figures and no AI. Each skill hears one kind of question, such as "should I buy
 * Bitcoin?" or "what if I put 5,000 in for six months?", and answers from numbers we've read, never from a guess.
 *
 * It never tells anyone to buy, sell or pick something. It lays out what is known, what speaks for and against, and what to ask yourself.
 */
export const SKILLS: { id: string; title: string; art: IsoName; what: string; tries: string[] }[] = [
  { id: "yield", title: "Compare yields", art: "yield", what: "From seven days of real rates", tries: ["Which yield is better this week?", "Fixed or floating?", "Why not the highest rate?", "Which vault should I pick?"] },
  { id: "whatif", title: "Work out a what-if", art: "tools", what: "Any amount, any time", tries: ["What if I put 1,000 in for 6 months?", "What if I put everything in one place?", "How long until my money doubles at 5%?", "How much do I need to earn 100 a month?"] },
  { id: "trade", title: "Think through a buy or sell", art: "stocks", what: "Facts for and against", tries: ["Should I buy Bitcoin?", "Should I sell my BNB?", "Bitcoin or gold?", "How is Apple doing?"] },
  { id: "wallet", title: "Check my wallet", art: "portfolio", what: "Read on this device only", tries: ["Check my wallet", "Is my money working?"] },
  { id: "risk", title: "Explain a risk or a word", art: "order", what: "In plain words", tries: ["What could go wrong with the fixed pick?", "What is a fixed rate?", "Should I borrow?", "What is diversification?"] },
  { id: "do", title: "Get a step ready", art: "swap", what: "You say yes, then sign", tries: ["Put 100 in the vault", "Swap 0.1 tBNB to BUSD", "Buy fund units", "Save some USDC"] },
];

/* ---------- what it reads ---------- */
/** One thing someone holds, in dollars. It's read and used on their own device. */
export type Holding = { name: string; worth: number; kind: "cash" | "vault" | "fund" | "savings" | "loan" | "range" | "gas"; rate?: number | null };
export type Facts = {
  rates?: VaultRates["rates"]; picks?: Picks | null; fixed?: FixedMarket[]; floating?: FloatingPool[];
  borrow?: Record<"USDC" | "USDT", number>; moves?: Record<string, Move | null>;
  /** The vaults that are open here now. */
  open?: readonly VaultId[]; holds?: Holding[]; /** Dollar coins ready to use. */ ready?: number;
};
export type Thing =
  | { kind: "price"; id: string } | { kind: "dollar"; id: "USDT" | "USDC" } | { kind: "vault"; id: VaultId } | { kind: "save"; id: "USDT" | "USDC" }
  | { kind: "fund"; id: "money-market" | "govt-bond" | "shariah-income" }
  /** A market's own id, or "" for this week's pick. */
  | { kind: "fixed"; id: string } | { kind: "floating"; id: string };
export type Sum = { kind: "share"; pct: number; of: number } | { kind: "double"; pct: number } | { kind: "need"; month: number; pct: number | null } | { kind: "plan"; each: number; months: number; pct: number | null } | { kind: "plain"; text: string; is: number };
export type Topic = {
  skill: "trade" | "price" | "market" | "yield" | "why" | "highest" | "whatif" | "compare" | "risk" | "vaults" | "funds" | "borrow" | "maths" | "wallet" | "start";
  things: Thing[]; side?: "buy" | "sell" | "will"; amount?: number; cur?: string; all?: boolean; days?: number; ms: boolean; sum?: Sum; coin?: "USDT" | "USDC"; which?: "fixed" | "floating"; unknown?: string; safer?: boolean;
};

/* ---------- reading a question ---------- */
const word = (w: string, exact = false) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${w})(?![\\p{L}\\p{N}])`, exact ? "u" : "iu");
const esc = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Tickers and names that are everyday words too. They only count written the way their owners write them. */
const EXACT = new Set(["LINK", "NEAR", "DOT", "ATOM", "UNI", "TON", "COIN", "SPY", "APT", "ARB", "ADA", "POL", "near", "maker", "the graph", "Compound v3", "Fluid", "Usual", "Re"]);
const COIN_WORD: Record<string, VaultId> = { stablecoin: "USDT", stablecoins: "USDT", usdt: "USDT", usdc: "USDC", bitcoin: "BTC", btc: "BTC", bnb: "BNB", solana: "SOL", sol: "SOL" };
const DOLLARS = new Set(["USDC", "USDT", "USDS", "USDE", "DAI", "USDG", "AUSD", "USD1", "FDUSD", "USDD", "USDAT", "USAT", "U"]);
const NUMBERS: Record<string, number> = { a: 1, an: 1, one: 1, se: 1, satu: 1, two: 2, dua: 2, three: 3, tiga: 3, four: 4, empat: 4, five: 5, lima: 5, six: 6, enam: 6, nine: 9, sembilan: 9, ten: 10, sepuluh: 10, twelve: 12, eighteen: 18, "half a": 0.5, "half an": 0.5, setengah: 0.5 };
const SPAN = new RegExp(`(?<![\\w.])(\\d+(?:\\.\\d+)?|${Object.keys(NUMBERS).sort((a, b) => b.length - a.length).join("|")})[\\s-]?(days?|hari|weeks?|wks?|minggu|months?|mths?|mo|bulan|years?|yrs?|y|tahun)(?![\\p{L}])`, "iu");
const LONG: [RegExp, number][] = [[/^(d|h)/i, 1], [/^(w|mi)/i, 7], [/^(mo|mt|b)/i, 365 / 12], [/^(y|t)/i, 365]];
function daysIn(s: string): { days?: number; rest: string } {
  const m = SPAN.exec(s);
  if (!m) return { rest: s };
  const n = NUMBERS[m[1].toLowerCase()] ?? Number(m[1]), one = LONG.find(([r]) => r.test(m[2]))![1], days = Math.round(n * one);
  return days > 0 && days <= 36_500 ? { days, rest: s.replace(m[0], " ") } : { rest: s };
}
const AMOUNT = /(?<![\w.%])(rm|myr|usd|\$)?\s?(\d[\d,]*(?:\.\d+)?)\s?(k|thousand|ribu|m|mil|million|juta)?(?![\w%]|\.\d)\s*(ringgit|usdt|usdc|busd|dollars?|bucks|usd|myr|rm)?/i;
function amountIn(s: string): { amount?: number; cur?: string; coin?: "USDT" | "USDC"; rest: string } {
  const m = AMOUNT.exec(s);
  if (!m) return { rest: s };
  const amount = Number(m[2].replace(/,/g, "")) * (/^(k|thousand|ribu)$/i.test(m[3] ?? "") ? 1e3 : m[3] ? 1e6 : 1), unit = (m[4] ?? m[1] ?? "").toLowerCase();
  if (!(amount > 0) || amount > 1e12) return { rest: s };
  return { amount, ...(/rm|myr|ringgit/.test(unit) ? { cur: "RM" } : /\$|usd$|dollar|buck/.test(unit) && { cur: "$" }), ...(/usdt|usdc/.test(unit) && { coin: unit.toUpperCase() as "USDT" | "USDC" }), rest: s.replace(m[0], " ") };
}
const pctIn = (s: string) => { const m = /(\d+(?:\.\d+)?)\s?(?:%|percent|per cent|peratus)/i.exec(s); return m ? Number(m[1]) : null; };

const deepest = <T,>(rows: T[], money: (x: T) => number) => [...rows].sort((a, b) => money(b) - money(a))[0];
/** Everything a question names that we have figures for, in the order it names them. What's named is taken out of `rest`. */
export function thingsIn(q: string, f: Facts): { things: Thing[]; rest: string } {
  const found: { at: number; t: Thing }[] = [];
  // In "1,000 USDC in the vault", the coin only says what the 1,000 is.
  let s = q.replace(/[’‘]/g, "'").replace(/(\d[\d,.]*\s?(?:k|m)?\s*)(?:t?usdt|usdc|busd|dollars?|usd)\b/gi, "$1");
  const take = (r: RegExp, make: (m: RegExpExecArray) => Thing | null) => {
    for (let i = 0; i < 4; i++) {
      const m = r.exec(s), t = m && make(m);
      if (!m || !t) return;
      found.push({ at: m.index, t });
      s = s.slice(0, m.index) + " ".repeat(m[0].length) + s.slice(m.index + m[0].length);
    }
  };
  take(word("(stablecoins?|usdt|usdc|bitcoin|btc|bnb|solana|sol) vault"), (m) => ({ kind: "vault", id: COIN_WORD[m[1].toLowerCase()] }));
  take(word("(?:peti|vault) (stablecoin|usdt|usdc|bitcoin|btc|bnb|solana|sol)"), (m) => ({ kind: "vault", id: COIN_WORD[m[1].toLowerCase()] }));
  take(word("(?:the |your |our |a )?vault|peti(?: simpanan)?"), () => ({ kind: "vault", id: "USDT" }));
  take(word("(?:(usdt|usdc) )?(?:on |in |with )?(?:venus|savings?(?: account)?|simpanan)(?: (usdt|usdc))?"), (m) => ({ kind: "save", id: (m[1] ?? m[2] ?? "USDC").toUpperCase() as "USDC" }));
  // Markets and pools by the names their own lists give them. The week's pick wins, then the one with the most money in it.
  const names = [...new Set((f.fixed ?? []).filter((m) => m.kinds.includes("stable") && m.name.length > 2 && !DOLLARS.has(m.name.toUpperCase())).map((m) => m.name))].sort((a, b) => b.length - a.length);
  const floats = /\bfloat\w*\b/i.test(s);
  for (const n of names) take(word(`${esc(n)}(?: (?:fixed|floating))?`), () => {
    const all = f.fixed!.filter((m) => m.name === n), pick = f.picks?.fixed.best?.of, pool = floats && f.floating?.find((p) => p.symbol.toLowerCase() === n.toLowerCase());
    return pool ? { kind: "floating", id: pool.id } : { kind: "fixed", id: (all.find((m) => m.id === pick?.id) ?? deepest(all, (m) => m.liquidity)).id };
  });
  const wheres = [...new Set((f.floating ?? []).filter((p) => p.where !== "Venus").map((p) => p.where))].sort((a, b) => b.length - a.length);
  for (const w of wheres) take(word(`${esc(w.replace(/ v\d$/, ""))}(?: v\\d)?(?: (\\w+))?`, EXACT.has(w)), (m) => {
    const all = f.floating!.filter((p) => p.where === w), named = all.filter((p) => p.symbol.toLowerCase() === m[1]?.toLowerCase()), pick = f.picks?.floating.best?.of;
    return { kind: "floating", id: (deepest(named, (p) => p.money) ?? all.find((p) => p.id === pick?.id) ?? deepest(all, (p) => p.money)).id };
  });
  for (const sym of [...new Set((f.floating ?? []).map((p) => p.symbol))].filter((x) => x.length > 3 && !DOLLARS.has(x.toUpperCase()))) take(word(esc(sym)), () => ({ kind: "floating", id: deepest(f.floating!.filter((p) => p.symbol === sym), (p) => p.money).id }));
  take(word("money market(?: funds?)?|pasaran wang"), () => ({ kind: "fund", id: "money-market" }));
  take(word("(?:government|govt) bonds?(?: funds?)?|bond funds?|bon(?: kerajaan)?"), () => ({ kind: "fund", id: "govt-bond" }));
  take(word("(?:shariah|syariah|sharia)(?: income)? fund|shariah income|dana (?:patuh )?(?:shariah|syariah)"), () => ({ kind: "fund", id: "shariah-income" }));
  take(word("(?:the |a |this |your )?(?:best |top )?(?:fixed|kadar tetap)(?: (?:rate|one|pick|yield|market)s?)?"), () => ({ kind: "fixed", id: "" }));
  take(word("(?:the |a |this |your )?(?:best |top )?(?:floating|variable|terapung)(?: (?:rate|one|pick|yield|pool)s?)?"), () => ({ kind: "floating", id: "" }));
  // The longest name first, so "Bitcoin Cash" isn't read as "Bitcoin".
  const said = PRICED.flatMap((p) => [...p.words, p.id].map((w) => ({ p, w }))).sort((a, b) => b.w.length - a.w.length);
  for (const { p, w } of said) take(word(esc(EXACT.has(w) ? (w === "the graph" ? "The Graph" : w === "maker" ? "Maker" : w.toUpperCase()) : w), EXACT.has(w)), () => ({ kind: "price", id: p.id }));
  take(word("(?:t?usdt|tether)"), () => ({ kind: "dollar", id: "USDT" }));
  take(word("usdc|stable ?coins?|dollars?"), () => ({ kind: "dollar", id: "USDC" }));
  const seen = new Set<string>(), exact = new Set(found.flatMap(({ t }) => (t.id && (t.kind === "fixed" || t.kind === "floating") ? [t.kind] : [])));
  // In "why is reUSD the fixed pick", both words mean the same one.
  return { things: found.sort((a, b) => a.at - b.at).map((x) => x.t).filter((t) => { if (!t.id && exact.has(t.kind as "fixed")) return false; const k = `${t.kind} ${t.id}`; return !seen.has(k) && !!seen.add(k); }), rest: s };
}
const earns = (t: Thing) => t.kind !== "price" && t.kind !== "dollar";
const ALL = /\b(everything|all (of )?(it|my (money|usdt|usdc|cash|savings|funds?)|in)|all in|whole (lot|amount)|semua(nya)?)\b/;

/** One plain sum, such as "1,200 x 1.05". Only digits and the four signs get in, so nothing here can run as code. */
export function plainSum(q: string): { text: string; is: number } | null {
  const text = q.replace(/^(what('?s| is)|how much is|calculate|work out|kira|berapa)\s+/i, "").replace(/[=?]+\s*$/, "").trim();
  if (text.length > 60 || !/\d/.test(text) || !/\d\s*[-+*/x×÷]\s*[\d(]/.test(text) || !/^[\d\s.,+\-*/x×÷()]+$/.test(text)) return null;
  const bits = text.replace(/,(?=\d{3})/g, "").replace(/[x×]/g, "*").replace(/÷/g, "/").match(/\d+(?:\.\d+)?|[-+*/()]/g) ?? [];
  let i = 0;
  const atom = (): number => { const b = bits[i++]; if (b === "(") { const v = sum(); return bits[i++] === ")" ? v : NaN; } if (b === "-") return -atom(); return b === undefined ? NaN : Number(b); };
  const times = (): number => { let v = atom(); while (bits[i] === "*" || bits[i] === "/") v = bits[i++] === "*" ? v * atom() : v / atom(); return v; };
  const sum = (): number => { let v = times(); while (bits[i] === "+" || bits[i] === "-") v = bits[i++] === "+" ? v + times() : v - times(); return v; };
  const is = sum();
  return i === bits.length && Number.isFinite(is) ? { text, is } : null;
}
function sumIn(q: string, s: string): Sum | null {
  const pct = pctIn(q), plain = plainSum(q);
  if (plain) return { kind: "plain", ...plain };
  if (/\b(doubl\w*|two times|twice as much|2x|berganda|gandakan)\b/.test(s) && /\b(how long|when|until|berapa lama|bila|years?)\b/.test(s)) return { kind: "double", pct: pct ?? 5 };
  const free = q.replace(/\d+(?:\.\d+)?\s?(?:%|percent|per cent|peratus)/gi, " "), each = amountIn(free);
  if (each.amount && /\b(need|have to|must|require\w*|perlu)\b/.test(s) && /\b(earn\w*|make|get|income|dapat|pendapatan)\b/.test(s)) return { kind: "need", month: /\b(a|per|every|each|se) ?(year|tahun)|yearly|setahun\b/.test(s) ? each.amount / 12 : each.amount, pct };
  if (each.amount && /\b(a|per|every|each) month\b|\bmonthly\b|\bsebulan\b|\bsetiap bulan\b/.test(s)) { const { days } = daysIn(each.rest.replace(/\b(a|per|every|each) month\b|\bmonthly\b|\bsebulan\b|\bsetiap bulan\b/gi, " ")); if (days) return { kind: "plan", each: each.amount, months: Math.max(1, Math.round(days / (365 / 12))), pct }; }
  if (pct !== null && each.amount && /(%|percent|per cent|peratus) (of|from|on|daripada|dari)\b/i.test(q)) return { kind: "share", pct, of: each.amount };
  return null;
}

const BUY = "buy|get|hold|keep|own|invest(?: in)?|put|use|pick|choose|try|go for|beli|pegang|labur(?:kan)?|letak", SELL = "sell|dump|cash out|get rid of|jual";
const TRADE = [
  new RegExp(`\\b(should|shall|can|could|may|must|do|would you|patut\\w*|perlu|wajar|sesuai|better to|(good|right|best|bad) (time|idea|moment) to|when (to|should i|do i)|bila (nak|patut))\\b.*\\b(${BUY}|${SELL})\\b`),
  /\b(is|are|adakah)\b.*\b(good|bad|smart|right|solid|great) (buy|investment|time|moment|idea|bet|entry|pelaburan)\b/, /\bworth (buying|selling|holding|it|investing)\b/,
  /\b(buy|sell|beli|jual)\b.*\b(or|atau|now|sekarang|today|hari ini|the dip)\b/, new RegExp(`^(${BUY}|${SELL})\\b[^\\d]{0,40}$`),
];
const WILL = /\b(will|would|is|does|going to|gonna|could|can|akan|bakal)\b.*\b(go(ing)? (up|down|to)|rise|rising|fall|falling|drop|dropping|crash|pump|moon|recover|double|reach|hit|naik|turun|jatuh)\b|\b(predict\w*|forecast\w*|price target|ramal\w*)\b/;
const RATE = /\b(yields?|rates?|earn\w*|returns?|interest|apy|apr|pays?|paying|income|hasil|kadar|faedah|pulangan|untung)\b/;
const RISK = /\b(risk\w*|risiko|riski\w*|safe(r|st|ty|ly)?|danger\w*|go(es)? wrong|lose|fail\w*|collapse|de ?peg\w*|selamat|bahaya|scam|trust\w*)\b/;

/** What a question is asking for, or null when it isn't one of these. `f` supplies the names of today's markets. */
export function understand(q: string, f: Facts): Topic | null {
  const s = tidy(q), ms = isMalay(q);
  if (!s || s.length > 400) return null;
  const sum = sumIn(q, s);
  if (sum) return { skill: "maths", things: [], sum, ms };
  const span = daysIn(q.replace(/(\d+(?:\.\d+)?)\s?(?:%|percent)/gi, " ").replace(/\bs&p 500|nasdaq 100\b/gi, (x) => x.replace(/ \d+/, "")));
  const { things } = thingsIn(q, f), named = things.filter((t) => t.kind === "price"), payers = things.filter(earns);
  // "USD3" and "$1" are names, not amounts.
  const money = amountIn(payers.some((t) => t.kind === "fixed" && t.id) ? thingsIn(span.rest, f).rest : span.rest), all = ALL.test(s);
  const t = (skill: Topic["skill"], more: Partial<Topic> = {}): Topic => ({ skill, things, ms, ...(money.amount && { amount: money.amount }), ...(money.cur && { cur: money.cur }), ...(money.coin && { coin: money.coin }), ...(all && { all }), ...(span.days && { days: span.days }), ...more });
  const is = (r: RegExp) => r.test(s), which = things.some((x) => x.kind === "fixed" && !x.id) && !things.some((x) => x.kind === "floating" && !x.id) ? "fixed" as const : things.some((x) => x.kind === "floating" && !x.id) && !things.some((x) => x.kind === "fixed" && !x.id) ? "floating" as const : undefined;

  if (is(/\b(check|review|look at|look over|analy[sz]e|rate|improve|semak|periksa) (my|our|the)? ?(wallet|portfolio|money|holdings|investments?|dompet|duit|pelaburan)\b|\b(my|our) (wallet|money|portfolio|investments?|savings) (is )?(doing|working|earning|idle|ok|okay)\b|\bhow am i doing\b|\bam i (diversified|too risky|doing (ok|okay|well|fine))\b|\bis (my|our) (money|wallet|portfolio) (working|earning|idle|doing|ok|okay|diversified)\b|\b(semak|periksa) (dompet|duit|portfolio)\b/)) return t("wallet");
  if (is(/\b(should|can|is it|worth|patut|perlu|boleh)\b.*\b(borrow\w*|loan|leverage|loop\w*|multiply|pinjam)\b/) && !is(/\bhow (do|can|to)\b|\bmacam ?mana\b/)) return t("borrow");
  if (is(/\bwhy\b.*\b(pick\w*|recommend\w*|chose|choose|chosen)\b|\bkenapa\b.*\b(pilih\w*|cadang\w*)\b/) && !is(/\bbulan\b.*\b(name|called)\b/)) return t("why", { which });
  if (is(/\bwhy not\b.*\b(high\w*|more|better|bigger|other)\b|\bwhy (isn't|aren't)\b.*\bhigh\w*\b/) || (is(/\b(highest|most|top|biggest|maximum|max|paling (tinggi|banyak)|tertinggi)\b/) && is(RATE) && !is(/\bvaults?\b/))) return t("highest", { which, coin: money.coin ?? things.find((x) => x.kind === "dollar" || x.kind === "save")?.id as "USDT" | undefined });
  if (is(/\bwhich vaults?\b|\bvaults\b.*\b(better|best|pick|choose|compare|pays?|highest|difference|are there|have)\b|\b(best|better|highest|compare|all|what|your|how many) (the )?vaults?\b|\bpeti mana\b/) && things.filter((x) => x.kind === "vault").length < 2) return t("vaults", { things: [] });
  if (is(/\bwhich (fund|bond)s?\b|\b(best|better|recommend\w*|compare|pick|choose)\b.*\b(funds?|bonds?)\b|\bdana mana\b|\bfunds?\b.*\b(better|best|compare)\b/) && !payers.some((x) => x.kind !== "fund")) return t("funds");

  if (is(/\b(good|right|best|bad) time to (invest|start|put money)\b|\bhow (do|can|should) i (start|begin) (investing|to invest|saving)\b|\bi('m| am) (new|a beginner) (to|at) (investing|crypto|this)\b.*\b(start|do|begin)\b|\bwhat (should|can|do) i invest in\b|\bnak mula (melabur|labur)\b|\bmacam ?mana nak (melabur|labur)\b/) && !named.length && !payers.length) return t("start");

  const wants = TRADE.some((r) => r.test(s)), will = is(WILL);
  const side = will && !wants ? "will" as const : new RegExp(`\\b(${SELL})\\b`).test(s) && !new RegExp(`\\b(${BUY})\\b.*\\b(${SELL})\\b`).test(s) ? "sell" as const : "buy" as const;
  const pair = is(/\b(or|vs|versus|compare\w*|better|difference|than|against|atau|dengan|banding\w*|beza)\b/);
  const saving = things.length === 2 && things.some((x) => x.kind === "vault") && things.some((x) => x.kind === "save" || x.kind === "fund") && !is(RATE) && !is(/\b(better|more|best)\b/);
  if (pair && things.length >= 2 && !saving && !(payers.length === 2 && which === undefined && payers.every((x) => !x.id))) return t("compare", { side: wants ? side : undefined });
  if ((money.amount || all || is(/\bhow much (would|will|can|could|do|does)\b/)) && (all || span.days || is(/\b(if|how much|what|would|will|could|kalau|jika|berapa)\b/)) && is(/\b(if|put\w*|invest\w*|deposit\w*|leave|left|lend|save|grow|become|earn\w*|make|get|return\w*|after|for|kalau|jika|letak|labur\w*|simpan|dapat|jadi)\b/) && (payers.length || named.length || span.days || is(RATE) || is(/\b(put|invest|deposit|kalau|letak|labur)\b/)) && !is(/\bfees?\b|\byuran\b|\bcost\b/) && !(wants && named.length && !span.days)) return t("whatif");
  if (is(RISK) && (payers.length || named.length) && !is(/\bmy (money|wallet|account)\b/)) return t("risk", { safer: is(/\bsafe(r|st)\b/) });
  if (wants || will) {
    if (named.length) return t("trade", { things: named, side });
    if (payers.length) return t("risk", { side: "buy" });
    if (things.length) return t("trade", { side });
    const other = /\b(?:buy|sell|hold|on|in|beli|jual)\s+(?:some |more |my |the )?\$?([A-Z][A-Za-z0-9]{1,11})\b/.exec(q)?.[1];
    if (other) return t("trade", { side, unknown: other });
    if (is(new RegExp(`^(so |ok |but )?(should|shall|when should|patut\\w*|bila patut) (i|we|saya) ?(${BUY}|${SELL})?( now| today| sekarang)?$|\\b(should|patut) (i|saya) (${BUY}|${SELL})( (or|atau) (${BUY}|${SELL}))?( now| it| something| anything| crypto| coins?| stocks?| sekarang)*$`))) return t("trade", { side });
  }
  if (is(/\b(fixed or floating|floating or fixed|tetap atau terapung)\b|\b(difference|compare|beza|banding\w*)\b.*\b(fixed|floating)\b.*\b(fixed|floating)\b/) || (is(/\b(which|what|where|best|better|good|recommend\w*|suggest\w*|pick\w*|mana|terbaik|bagus|cadang\w*|compare)\b/) && is(RATE) && !named.length && !is(/\bwhat (is|are|does) (an? |the )?(\w+ )?(yields?|rates?|interest|apy|apr|returns?)\b( mean)?$/)) || is(/\bwhere (should|do|can|could) i (put|park|keep|save|invest)\b|\bwhat (should|can|could) i do with (my |this |\$?\d)|\bmana (lebih|lagi) (baik|bagus)\b/)) return t("yield", { which });
  if (is(/\bhow('s| is| are) (the |crypto |stock )?markets?\b|\bmarkets? (today|now|update|summary)\b|\bwhat('s| is) (happening|moving|up) (in|with) (the )?(crypto|markets?)\b|\bpasaran (hari ini|sekarang|macam ?mana)\b|\bhow is crypto\b/)) return t("market");
  const alone = named.length === 1 && !thingsIn(q, f).rest.replace(/[^\p{L}\p{N}]/gu, "");
  if (named.length && (alone || is(/\b(prices?|worth|value|cost|harga|nilai|how much|berapa|doing|today|performance|performing|trend\w*|macam ?mana|hari ini|sekarang)\b/)) && !is(/\b(gas|fees?|yuran|have|own|hold|ada)\b/)) return t("price", { things: named });
  return null;
}

/** "And for 6 months?", "what about BNB?", "why?": a reply that only makes sense beside the last question. */
export function follow(q: string, last: Topic | null, f: Facts): Topic | null {
  const s = tidy(q);
  if (!last || !s || s.split(" ").length > 9) return null;
  const ms = last.ms && (isMalay(q) || s.split(" ").length < 3), base = { ...last, ms };
  if (/^(but |and |ok |so )?(why|why is that|how come|kenapa|mengapa)$/.test(s)) return last.skill === "yield" || last.skill === "whatif" ? { ...base, skill: "why" } : last.things.length ? { ...base, skill: "risk" } : null;
  if (/^(so |and |ok )?(which( one)?( is)?|what('s| is)|mana) (the )?(safer|safest|less risky|lower risk|(lebih|lagi) selamat)( one)?$/.test(s)) return { ...base, skill: "risk", safer: true };
  if (/^(so |and |ok )?(what (could|can|might) go wrong|(what are )?the risks?|risks?|is (it|that|this) safe|apa risikonya?|selamat (ke|tak))$/.test(s)) return { ...base, skill: "risk", safer: false };
  if (/^(so |and |ok )?(which( one)?( is| pays)?|what('s| is)|mana) (the )?(better|best|more|(lebih|lagi) (baik|bagus))( one)?$/.test(s)) return last.things.length > 1 ? { ...base, skill: "compare" } : { ...base, skill: "yield" };
  if (last.skill === "trade" || last.skill === "price") { const m = /^(and |or |should i |patut saya )*(buy|sell|beli|jual)( it| now| then| pula)*$/.exec(s); if (m) return { ...base, skill: "trade", side: /sell|jual/.test(m[2]) ? "sell" : "buy" }; }
  const span = daysIn(q), money = amountIn(span.rest), named = thingsIn(money.rest, f);
  const left = tidy(named.rest).replace(/\b(and|or|so|ok|then|but|what|about|how|if|for|in|into|with|on|instead|the|a|an|of|it|just|only|maybe|say|kalau|macam|mana|dengan|pula|untuk|dalam|bagaimana|i|put|coin|coins|stock)\b/g, "").replace(/[^\p{L}\p{N}]/gu, "");
  const all = ALL.test(s);
  if (left && !(all && !left.replace(/everything|all|my|money|semua/g, ""))) return null;
  if (!span.days && !money.amount && !named.things.length && !all) return null;
  const skill = last.skill === "price" || last.skill === "trade" || last.skill === "risk" || last.skill === "compare" || last.skill === "whatif" ? last.skill : span.days || money.amount || all ? "whatif" : null;
  if (!skill) return null;
  const { amount: _, all: __, ...kept } = base, fresh = money.amount || all;
  const things = named.things.length ? (skill === "compare" && named.things.length === 1 ? [last.things[0], named.things[0]].filter(Boolean) : named.things) : last.things;
  return { ...(fresh ? kept : base), skill: skill === "trade" && !things.some((x) => x.kind === "price" || x.kind === "dollar") ? "risk" : skill, things, unknown: undefined, ...(money.amount && { amount: money.amount, ...(money.cur && { cur: money.cur }) }), ...(all && { all }), ...(span.days && { days: span.days }) };
}
/** The prices a topic needs, which are fetched only then. */
export const pricesFor = (t: Topic): string[] => [...new Set([...t.things.flatMap((x) => (x.kind === "price" ? [x.id] : [])), ...(t.skill === "market" ? ["BTC", "ETH", "BNB", "SOL", "GOLD"] : t.skill === "start" ? ["BTC"] : [])])].slice(0, 5);
export const needsWallet = (t: Topic) => t.skill === "wallet" || !!t.all;

/* ---------- typing slips ---------- */
/** Short slips people make all the time, and real words that only look like one of ours. */
const SLIPS: Record<string, string> = { wich: "which", whch: "which", shud: "should", shld: "should", btcoin: "bitcoin", yeld: "yield", yild: "yield", valt: "vault", fnd: "fund", bst: "best" };
const WORDS = new Set("found bands prime apply apples invent place places plays sound words works world later could boards bound pound rounds round share shares trade trades years weekly monthly risky vaulted".split(" "));
const KNOWN = "should would better which yield yields fixed floating rate rates price prices vault vaults stablecoin bitcoin ethereum solana bnb usdt usdc gold apple tesla nvidia microsoft amazon google money market fund funds bond bonds shariah invest deposit withdraw borrow interest month months year years week weeks everything portfolio wallet compare difference recommend safer risk risks earn double highest swap savings certificate sealed private portfolio security activity".split(" ");
const near = (a: string, b: string): number => {
  if (Math.abs(a.length - b.length) > 2) return 9;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
};
/** The same question with obvious slips put right, or null when there were none. Only tried when nothing understood the first reading. */
export function mend(q: string): string | null {
  let fixed = false;
  const out = q.replace(/\p{L}{3,}/gu, (w) => {
    const l = w.toLowerCase();
    if (SLIPS[l]) { fixed = true; return SLIPS[l]; }
    if (l.length < 5 || KNOWN.includes(l) || WORDS.has(l)) return w;
    const best = KNOWN.filter((k) => k[0] === l[0] || k[1] === l[0]).map((k) => ({ k, d: near(l, k) })).sort((a, b) => a.d - b.d)[0];
    if (!best || best.d > (l.length >= 7 ? 2 : 1) || best.k.length < 4) return w;
    fixed = true;
    return best.k;
  });
  return fixed ? out : null;
}

/* ---------- saying it ---------- */
const places = (n: number) => (n < 0.01 ? 6 : n < 1 ? 4 : 2);
export const price = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: Math.min(places(n), 4), maximumFractionDigits: places(n) })}`;
const cash = (n: number, cur = "") => `${cur}${n.toLocaleString("en-US", { minimumFractionDigits: n < 10_000 && Math.abs(n - Math.round(n)) > 0.004 ? 2 : 0, maximumFractionDigits: n < 10_000 ? 2 : 0 })}`;
const change = (n: number | null, ms = false) => (n === null ? null : Math.abs(n) < 0.05 ? (ms ? "hampir sama" : "about level") : `${n >= 0 ? (ms ? "naik" : "up") : ms ? "turun" : "down"} ${Math.abs(n).toFixed(1)}%`);
const list = (x: (string | null | false | undefined)[], and = "and") => { const a = x.filter((y): y is string => !!y); return a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} ${and} ${a[a.length - 1]}`; };
const bullets = (x: (string | null | false | undefined)[]) => x.filter(Boolean).map((y) => `- ${y}`).join("\n");
const span = (d: number, ms = false) => {
  const n = (k: number, en: string, my: string) => (ms ? (k === 1 ? `se${my}` : `${k} ${my}`) : k === 1 ? `a ${en}` : `${k} ${en}s`), months = d / (365 / 12);
  return d % 365 === 0 ? n(d / 365, "year", "tahun") : Math.abs(months - Math.round(months)) < 0.04 ? n(Math.round(months), "month", "bulan") : d % 7 === 0 ? n(d / 7, "week", "minggu") : n(d, "day", "hari");
};

/** Where a rate comes from and how it fails, for the names people ask about most. Checked 26 Dec 2026 against public write-ups. */
const FROM: [RegExp, string, string][] = [
  [/\breusde\b/i, "It takes the first losses of a reinsurance fund, in return for more income.", "One bad year for insurers can eat into it."],
  [/\breusd\b|re\.xyz/i, "The income comes from reinsurance, the cover that insurance companies buy for themselves, and from dollars kept at work.", "A very bad year for insurers could reach holders."],
  [/maple|syrup/i, "It’s interest from loans to trading firms and other companies, which put up more than they borrow.", "If a borrower fails and what they put up isn’t enough, lenders share the loss."],
  [/ethena|usde\b/i, "The income comes from payments between futures traders, and from staking.", "In a falling market that income can shrink to nothing."],
  [/usd\.ai|usdai/i, "It’s interest on US Treasury bills, and on loans backed by AI computer chips.", "Those loans can’t be sold quickly, so leaving can take weeks."],
  [/\bsky\b|susds/i, "Sky pays it from loans and US Treasury bills, at a rate its own voters set.", "They can cut the rate any day."],
  [/pareto|falconx/i, "It’s interest on loans to one trading company.", "If that company fails, so does the loan."],
  [/aave|compound|fluid|venus|lista|morpho|sparklend/i, "It’s interest paid by people who borrow against other coins.", "If prices crash faster than those loans can be closed, lenders can lose."],
];
type Payer = { name: string; rate: number; week: Week | null; now: number | null; ends: string | null; left: number | null; money: number | null; from: string | null; wrong: string[]; leave: string; link: { label: string; href: string } };
const YIELD = { label: "Open Yield", href: "/app/yield" };
/** Everything we know about one thing that pays a rate. Null when its figures aren't in, or when it doesn't have a rate. */
export function payer(t: Thing, f: Facts): Payer | null {
  if (t.kind === "vault" || t.kind === "save") {
    const v = vaultBy(t.id)!, r = f.rates?.[t.id], rate = t.kind === "vault" ? (r?.week?.avg ?? r?.now) : r?.now;
    if (rate === null || rate === undefined) return null;
    return { name: t.kind === "vault" ? v.name : `${t.id} saved on Venus`, rate, week: r!.week, now: r!.now, ends: null, left: null, money: null, from: `It’s interest from people who borrow ${v.sym} on Venus.`, wrong: [t.kind === "vault" ? "The vault’s code hasn’t been checked by an outside company yet." : "It also backs any loan you take, so it can be sold if the loan passes its limit.", v.dollar ? "Venus could fail, or the coin could slip below a dollar." : `Venus could fail, and ${v.sym} itself rises and falls.`], leave: "You can take it out at once, with no fee.", link: { label: t.kind === "vault" ? "Open Vaults" : "Open Lend and borrow", href: t.kind === "vault" ? "/app/vault" : "/app/lend" } };
  }
  if (t.kind === "fixed") {
    const p = f.picks?.fixed.best, m = t.id ? f.fixed?.find((x) => x.id === t.id) ?? (p?.of.id === t.id ? p.of : undefined) : p?.of;
    if (!m) return null;
    const why = FROM.find(([r]) => r.test(`${m.name} ${m.by}`));
    return { name: `${m.name}, fixed`, rate: m.fixed, week: p?.of.id === m.id ? p.week : null, now: m.fixed, ends: m.ends, left: m.days, money: m.liquidity, from: why?.[1] ?? null, wrong: [why?.[2] ?? `The rate is set, but ${m.by || "the company behind the coin"} can still fail.`], leave: `To get the full rate you stay until ${day(m.ends)}. Leaving earlier means that day’s price.`, link: YIELD };
  }
  if (t.kind === "floating") {
    const p = f.picks?.floating.best, x = t.id ? f.floating?.find((y) => y.id === t.id) ?? (p?.of.id === t.id ? p.of : undefined) : p?.of;
    if (!x) return null;
    const week = p?.of.id === x.id ? p.week : f.picks?.floating.deep?.of.id === x.id ? f.picks.floating.deep.week : null, wait = waitOf(x.note), why = FROM.find(([r]) => r.test(`${x.where} ${x.symbol} ${x.note}`));
    return { name: `${x.where} ${x.symbol}`, rate: week?.avg ?? x.rate, week, now: x.rate, ends: null, left: null, money: x.money, from: why?.[1] ?? null, wrong: [why?.[2] ?? `${x.where} can still fail, whatever the rate says.`, ...(x.rewards > x.rate * 0.2 ? ["Part of the rate is paid in reward coins, which can lose value or stop."] : [])], leave: wait ? `Leaving can take up to ${wait} days.` : "The rate can change any day, and no waiting time is listed.", link: YIELD };
  }
  return null;
}
const FUND_NAME = { "money-market": "Money Market Fund", "govt-bond": "Government Bond Fund", "shariah-income": "Shariah Income Fund" } as const;
const FUND_SAYS = { "money-market": "very short, low-risk loans such as bank deposits. It moves slowly, so people use it for cash they may need soon", "govt-bond": "loans to governments. Its price falls when interest rates rise, and rises when they fall", "shariah-income": "assets chosen without interest. It’s the Shariah side of our funds" } as const;
export const nameOf = (t: Thing, f: Facts = {}): string => (t.kind === "price" ? PRICED.find((p) => p.id === t.id)!.name : t.kind === "dollar" ? t.id : t.kind === "vault" ? vaultBy(t.id)!.name : t.kind === "fund" ? FUND_NAME[t.id] : payer(t, f)?.name ?? (t.kind === "fixed" ? "the fixed pick" : t.kind === "floating" ? "the floating pick" : `${t.id} savings`));
const vaultFor = (t: Topic): Thing => ({ kind: "vault", id: t.coin ?? "USDT" });
const threeWays = (t: Topic): Thing[] => [{ kind: "fixed", id: "" }, { kind: "floating", id: "" }, vaultFor(t)];

const moved = (m: Move, ms: boolean) => list([change(m.d1, ms) && `${change(m.d1, ms)} ${ms ? "sejak semalam" : "since yesterday"}`, change(m.d7, ms) && `${change(m.d7, ms)} ${ms ? "dalam seminggu" : "in a week"}`, change(m.d30, ms) && `${change(m.d30, ms)} ${ms ? "dalam 30 hari" : "in 30 days"}`], ms ? "dan" : "and");
const called = (x: { id: string; name: string }, ms: boolean) => (ms && x.id === "GOLD" ? "Emas" : x.name);
const now = (m: Move, ms: boolean) => (ms ? `**${called(m, ms)} kini ${price(m.price)}.** Ia ${moved(m, ms)}.` : `**${m.name} is ${price(m.price)}.** It’s ${moved(m, ms)}.`);
const range = (m: Move, ms: boolean) => (ms ? `Dalam ${m.days} hari lalu, ia antara ${price(m.lo)} dan ${price(m.hi)}. Ia tutup lebih tinggi daripada hari ini pada ${m.dearer} hari.` : `In the last ${m.days} days it was between ${price(m.lo)} and ${price(m.hi)}. It closed higher than today on ${m.dearer} of them.`);
const worst = (m: Move, amount: number, cur: string, ms: boolean) => (ms ? `Kejatuhan terburuknya dalam tempoh itu ialah ${m.fall.toFixed(0)}%. ${cash(amount, cur)} yang masuk pada saat paling silap menjadi ${cash(amount * (1 - m.fall / 100), cur)}.` : `Its worst fall in that time was ${m.fall.toFixed(0)}%. ${cash(amount, cur)} put in at the worst moment became ${cash(amount * (1 - m.fall / 100), cur)}.`);
const linkOf = (p: Priced) => (p.stock ? [{ label: `Open ${p.name}’s chart`, href: `/app/stocks?s=${p.id}` }] : p.id in COIN_VAULT ? [{ label: "Open Vaults", href: "/app/vault" }] : COINS.some((c) => c.sym === p.id) ? [{ label: "Open Halal check", href: "/app/stocks?tab=halal" }] : []);
const COIN_VAULT: Record<string, VaultId> = { BTC: "BTC", BNB: "BNB", SOL: "SOL" };
const NOT_IN = (what: string, ms = false) => (ms ? `Saya tak dapat baca ${what} sekarang. Cuba lagi sekejap lagi.` : `I can’t read ${what} right now. Try again in a minute.`);

function trade(t: Topic, f: Facts): Reply {
  const { ms } = t, x = t.things.find((y) => y.kind === "price"), amount = t.amount ?? 1000, cur = t.cur ?? "";
  if (!x) {
    const dollar = t.things.find((y) => y.kind === "dollar");
    if (dollar) return { text: `${dollar.id} aims to stay at one dollar, so people don’t buy it to see it rise. They hold it to wait, to pay or to earn. The risk is that the company behind it gets into trouble and it slips below a dollar.${f.rates?.[dollar.id]?.week ? `\nIn the ${vaultBy(dollar.id)!.name} it averaged ${fmtPct(f.rates[dollar.id].week!.avg)} a year this week.` : ""}`, links: [{ label: "Open Vaults", href: "/app/vault" }], next: ["Which yield is better this week?", `What if I put 1,000 ${dollar.id} in for a year?`] };
    return { text: t.unknown ? `I don’t have a price history for ${t.unknown}, so I can’t show you any facts about it. I can for ${PRICED.filter((p) => !p.stock).length} coins, gold and ${PRICED.filter((p) => p.stock).length} companies. If somebody told you to buy something quickly, take that as a warning.` : ms ? "Yang mana satu? Sebut nama syiling atau syarikat, contohnya Bitcoin, BNB, emas atau Apple." : "Which one do you mean? Name a coin or a company, such as Bitcoin, BNB, gold or Apple.", links: [], next: ["Bitcoin", "BNB", "Gold", "Apple"] };
  }
  const p = PRICED.find((y) => y.id === x.id)!, m = f.moves?.[p.id];
  if (!m) return { text: NOT_IN(ms ? `harga ${p.name}` : `${p.name}’s price`, ms), links: linkOf(p) };
  const dear = m.dearer / m.days, fall = Math.round(m.fall), floats = payer({ kind: "floating", id: "" }, f), vault = COIN_VAULT[p.id], adds = vault && f.rates?.[vault]?.week?.avg, basket = p.id === "SPY" || p.id === "QQQ";
  const head = t.side === "will" ? (ms ? "Tiada siapa tahu ke mana harga akan pergi, jadi saya tak akan teka. Ini yang sudah berlaku:" : "Nobody knows where a price goes next, so I won’t guess. This is what it has done:") : ms ? "Itu keputusan anda, kerana tiada siapa tahu ke mana harga akan pergi. Fakta ini boleh membantu:" : "That one is your call, because nobody knows where a price goes next. These facts help:";
  const facts = bullets([now(m, ms), range(m, ms), worst(m, amount, cur, ms)]);
  const nothing = p.stock ? (basket ? (ms ? "Seluruh pasaran pun boleh jatuh." : "A whole market can fall too.") : ms ? "Satu syarikat boleh ada tahun yang teruk. Indeks memegang beratus-ratus." : "One company can have a bad year. An index holds hundreds of them.") : adds ? (ms ? `Ia hampir tidak membayar apa-apa semasa anda memegangnya. ${vaultBy(vault)!.name} menambah kira-kira ${fmtPct(adds)} setahun.` : `It pays almost nothing while you hold it. Our ${vaultBy(vault)!.name} adds about ${fmtPct(adds)} a year.`) : ms ? "Ia tidak membayar apa-apa semasa anda memegangnya." : "It pays nothing while you hold it.";
  let good: (string | false)[], bad: (string | false)[], think: string;
  if (t.side === "sell") {
    good = [(m.d30 ?? 0) > 10 && (ms ? `Anda menjual selepas ia ${change(m.d30, ms)} dalam 30 hari.` : `You’d sell after a rise of ${m.d30!.toFixed(1)}% in 30 days.`), fall >= 20 && (ms ? `Ia pernah jatuh ${fall}% dalam 90 hari.` : `It has shown it can fall ${fall}% in 90 days.`), !!floats && (ms ? `Dolar boleh menjana hasil sementara anda menunggu. Pilihan terapung kami purata ${fmtPct(floats.rate)} minggu ini.` : `Dollars can earn while you wait. The floating pick averaged ${fmtPct(floats.rate)} this week.`)];
    bad = [dear >= 0.55 && (ms ? "Anda menjual lebih murah daripada kebanyakan 90 hari lalu." : "You’d sell for less than on most of the last 90 days."), (m.d7 ?? 0) > 0 && (ms ? `Ia ${change(m.d7, ms)} minggu ini.` : `It has been rising this week, ${change(m.d7)}.`), ms ? "Jika ia naik selepas itu, anda bayar lebih untuk masuk semula." : "If it rises afterwards, coming back costs more."];
    think = ms ? "Adakah sebab anda memegangnya sudah berubah, atau hanya harganya? Adakah anda perlukan wang itu tidak lama lagi?" : "Has your reason for owning it changed, or only the price? Do you need the money soon?";
  } else {
    good = [dear >= 0.55 && (ms ? "Ia lebih murah daripada kebanyakan 90 hari lalu." : "It’s cheaper than on most of the last 90 days."), (m.d7 ?? 0) > 0 && (m.d30 ?? 0) > 0 ? (ms ? "Ia naik minggu ini dan bulan ini." : "It has risen this week and this month.") : (m.d7 ?? 0) > 0 && (ms ? `Ia ${change(m.d7, ms)} minggu ini, selepas bulan yang menurun.` : `It turned up this week, ${change(m.d7)}, after a falling month.`), dear < 0.55 && (m.d7 ?? 0) <= 0 && (ms ? "Anda memilikinya jika ia naik." : "You’d own it if it rises.")];
    bad = [dear <= 0.25 ? (ms ? "Ia hampir dengan harga tertingginya dalam 90 hari." : "It’s close to its highest price in 90 days.") : (m.d30 ?? 0) < -8 && (ms ? `Ia masih ${change(m.d30, ms)} dalam 30 hari, dan kejatuhan boleh berterusan.` : `It’s still ${change(m.d30)} in 30 days, and a fall can go on.`), nothing];
    think = ms ? `Bolehkah anda biarkan wang ini bertahun-tahun, dan kekal tenang jika ia jatuh ${Math.max(fall, 10)}% lagi?` : `Could you leave this money alone for years, and stay calm through another fall of ${Math.max(fall, 10)}%?`;
  }
  const text = [head, facts, `**${t.side === "sell" ? (ms ? "Sebab untuk jual" : "For selling") : ms ? "Sebab untuk beli" : "For buying"}:** ${good.filter(Boolean).join(" ")}`, `**${ms ? "Sebab sebaliknya" : "Against"}:** ${bad.filter(Boolean).join(" ")}`, `**${ms ? "Tanya diri" : "Ask yourself"}:** ${think} ${ms ? "Ramai juga pilih jalan tengah: sedikit demi sedikit, pada hari yang tetap." : "Many people also take a middle way: small equal parts, on set days."}`];
  return { text: (t.side === "will" ? text.slice(0, 2) : text).join("\n") + (p.stock ? (ms ? "\nAnda belum boleh beli saham di sini, tetapi cartanya sudah dibuka." : "\nYou can’t buy shares here yet, but the chart is open.") : ""), links: linkOf(p), next: ms ? [t.side === "sell" ? `Patut saya beli ${called(p, ms).replace("Emas", "emas")}?` : `Patut saya jual ${called(p, ms).replace("Emas", "emas")}?`, "Yield mana lebih baik minggu ini?"] : [t.side === "sell" ? `Should I buy ${p.name}?` : `Should I sell ${p.name}?`, p.id === "GOLD" ? "Gold or Bitcoin?" : `${p.name} or gold?`, "Which yield is better this week?"] };
}
function prices(t: Topic, f: Facts): Reply {
  const { ms } = t, x = t.things.filter((y) => y.kind === "price").slice(0, 3), first = PRICED.find((p) => p.id === x[0].id)!, got = x.flatMap((y) => f.moves?.[y.id] ?? []);
  if (!got.length) return { text: NOT_IN(ms ? `harga ${first.name}` : `${first.name}’s price`, ms), links: linkOf(first) };
  return { text: got.length === 1 ? `${now(got[0], ms)}\n${range(got[0], ms)}` : bullets(got.map((m) => now(m, ms))), links: linkOf(first), next: ms ? [`Patut saya beli ${called(first, ms).replace("Emas", "emas")}?`, `Patut saya jual ${called(first, ms).replace("Emas", "emas")}?`] : [`Should I buy ${first.name}?`, `Should I sell ${first.name}?`, "How is the market today?"] };
}
function market(t: Topic, f: Facts): Reply {
  const { ms } = t, got = pricesFor(t).flatMap((id) => f.moves?.[id] ?? []), a = payer({ kind: "fixed", id: "" }, f), b = payer({ kind: "floating", id: "" }, f);
  if (!got.length) return { text: NOT_IN(ms ? "harga pasaran" : "the market’s prices", ms), links: [] };
  return { text: `${ms ? "Harga sekarang, dan perubahannya:" : "Prices now, and how far they moved:"}\n${bullets(got.map((m) => `**${called(m, ms)}** ${price(m.price)}, ${change(m.d1, ms)} ${ms ? "sehari" : "in a day"}, ${change(m.d7, ms)} ${ms ? "seminggu" : "in a week"}`))}${a && b ? `\n${ms ? "Kadar dolar yang stabil minggu ini" : "Steady dollar rates this week"}: ${fmtPct(a.rate)} ${ms ? "tetap" : "fixed"}, ${fmtPct(b.rate)} ${ms ? "terapung" : "floating"}.` : ""}\n${ms ? "Saya tidak membaca berita, jadi saya tak boleh kata kenapa harga bergerak." : "I don’t read the news, so I can’t say why prices moved."}`, links: [{ label: "Open Stocks", href: "/app/stocks" }, YIELD], next: ms ? ["Yield mana lebih baik minggu ini?", "Patut saya beli Bitcoin?"] : ["Which yield is better this week?", "Should I buy Bitcoin?", "Bitcoin or gold?"] };
}

/** What a payer turns an amount into. A fixed one stops at its end date. */
const grown = (p: Payer, amount: number, days: number) => atRate(amount, p.rate, p.left !== null ? p.left > days ? p.left : Math.min(p.left, days) : days)!;
function yields(t: Topic, f: Facts): Reply {
  const { ms } = t, a = payer({ kind: "fixed", id: "" }, f), b = payer({ kind: "floating", id: "" }, f), v = payer(vaultFor(t), f), says = versus(f.picks ?? null);
  if (!a && !b && !v) return { text: NOT_IN(ms ? "kadar" : "the rates", ms), links: [YIELD] };
  const amount = t.amount, cur = t.cur ?? "", worth = (p: Payer) => (amount ? (ms ? ` ${cash(amount, cur)} jadi ${cash(grown(p, amount, p.left ?? 365), cur)} ${p.ends ? `pada ${day(p.ends)}` : "dalam setahun"}.` : ` ${cash(amount, cur)} becomes ${cash(grown(p, amount, p.left ?? 365), cur)} ${p.ends ? `by ${day(p.ends)}` : "in a year"}.`) : "");
  const same = a && b && f.picks?.fixed.best!.of.name.toLowerCase() === f.picks?.floating.best!.of.symbol.toLowerCase();
  const lead = !says ? "" : ms ? (says.ahead === "level" ? "**Minggu ini hampir sama.**" : `**Minggu ini, kadar ${says.ahead === "fixed" ? "tetap" : "terapung"} nampak lebih baik.**`) : says.ahead === "level" ? "**It’s close this week.**" : `**This week, ${says.ahead} looks better.**`;
  const lines = [
    a && t.which !== "floating" && (ms ? `**Tetap, ${fmtPct(a.rate)}:** ${a.name.split(",")[0]}. Anda tahu hasilnya dari hari pertama. Ia tamat pada ${day(a.ends!)}.${worth(a)}` : `**Fixed, ${fmtPct(a.rate)}:** ${a.name.split(",")[0]}. You know the result on day one. It ends on ${day(a.ends!)}.${worth(a)}`),
    b && t.which !== "fixed" && (ms ? `**Terapung, purata ${fmtPct(b.rate)}:** ${b.name}. Kadarnya boleh berubah bila-bila masa.${worth(b)}` : `**Floating, ${fmtPct(b.rate)} on average:** ${b.name}. It can change any day.${worth(b)}`),
    v && (ms ? `**${v.name}, purata ${fmtPct(v.rate)}:** lebih rendah, tetapi ${f.open?.includes(t.coin ?? "USDT") ? "boleh dicuba di sini hari ini" : "akan dibuka di sini"}.${worth(v)}` : `**${v.name}, ${fmtPct(v.rate)} on average:** lower, ${f.open?.includes(t.coin ?? "USDT") ? "but you can try it here today" : "and it opens here next"}.${worth(v)}`),
  ];
  const need = t.days && a?.left ? (t.days < a.left ? (ms ? `Jika anda perlukan wang itu dalam ${span(t.days, ms)}, yang tetap berlangsung lebih lama. Keluar awal bermakna harga pada hari itu.` : `If you need the money back in ${span(t.days)}, the fixed one runs longer than that. Leaving early means that day’s price.`) : ms ? `Yang tetap tamat sebelum ${span(t.days, ms)}. Selepas itu anda pilih semula.` : `The fixed one ends within ${span(t.days)}. After that you’d choose again.`) : ms ? "Pilih mengikut bila anda perlukan wang itu semula. Jika sebelum tarikh tamat, yang tetap kurang sesuai." : "Choose by when you need the money back. If that’s before the end date, the fixed one doesn’t suit.";
  return { text: [`${lead}${says && !ms ? ` ${says.text}` : ""}`.trim(), bullets(lines), need, same && (ms ? "Minggu ini kedua-duanya bergantung pada syiling yang sama, jadi kedua-duanya boleh gagal bersama." : "This week both depend on the same coin, so they could fail together."), ms ? "Peraturannya sama untuk semua orang. Ini bukan nasihat peribadi." : "The rules are the same for everyone. This isn’t personal advice."].filter(Boolean).join("\n"), links: [YIELD, ...(v ? [v.link] : [])], next: ms ? ["Kalau saya letak 1,000 selama 6 bulan?", "Mana lebih selamat?"] : [amount ? "And for 6 months?" : "What if I put 1,000 in for 6 months?", "Which one is safer?", "Why not the highest rate?"] };
}
function why(t: Topic, f: Facts): Reply {
  const which: Thing[] = t.things.filter((x) => x.kind === "fixed" || x.kind === "floating"), all = (which.length ? which : t.which ? [{ kind: t.which, id: "" } as Thing] : [{ kind: "fixed", id: "" }, { kind: "floating", id: "" }] as Thing[]).slice(0, 2);
  const got = all.flatMap((x) => { const p = payer(x, f); return p ? [{ x, p }] : []; });
  if (!got.length) return { text: NOT_IN("this week’s picks"), links: [YIELD] };
  return { text: `${got.map(({ x, p }) => { const side = x.kind === "fixed" ? f.picks?.fixed : f.picks?.floating, isPick = side?.best && (!x.id || side.best.of.id === x.id); return `**${p.name}, ${fmtPct(p.rate)}.** ${isPick ? `${side!.passed} of ${side!.seen} passed the rules this week, and this had the highest seven-day average.` : "It isn’t a pick this week."}\n${bullets([p.money !== null && `${fmtUsdCompact(p.money)} in it`, p.week && `Its rate moved ${(p.week.hi - p.week.lo).toFixed(2)} points in seven days`, p.from, `**What could go wrong:** ${p.wrong.join(" ")} ${p.leave}`])}`; }).join("\n")}\nThe rules are the same for everyone, and nobody paid to be here.`, links: [YIELD], next: ["Why not the highest rate?", "What if I put 1,000 in for 6 months?", "What does the vault pay?"] };
}
function highest(t: Topic, f: Facts): Reply {
  const coin = t.coin, fixed = !coin && t.which !== "floating", floating = t.which !== "fixed";
  const a = fixed ? [...(f.fixed ?? [])].filter((m) => m.kinds.includes("stable") && m.liquidity >= 1e6).sort((x, y) => y.fixed - x.fixed).slice(0, 3) : [], b = floating ? [...(f.floating ?? [])].filter((p) => p.money >= 1e7 && (!coin || p.symbol.toUpperCase() === coin)).sort((x, y) => y.rate - x.rate).slice(0, 3) : [];
  if (!a.length && !b.length) return { text: NOT_IN("the rates"), links: [YIELD] };
  const pa = f.picks?.fixed.best, pb = f.picks?.floating.best, no = (x: string | null, mine: boolean) => (mine ? "**our pick**" : x ? `not picked, because ${x}` : "it passes the first checks, but its week or its history didn’t");
  return { text: [a.length && `**Highest fixed rates now**, in markets holding over $1M:\n${bullets(a.map((m) => `${m.name} on ${m.chain}, ${fmtPct(m.fixed)}: ${no(failFixed(m), pa?.of.id === m.id)}`))}`, b.length && `**Highest floating rates now**${coin ? ` for ${coin}` : ""}, in places holding over $10M:\n${bullets(b.map((p) => `${p.where} ${p.symbol} on ${p.chain}, ${fmtPct(p.rate)}: ${no(failFloating(p), pb?.of.id === p.id)}`))}`, `A rate far above the rest is nearly always paid for a risk. Our picks this week are ${list([pa && `${pa.of.name} at ${fmtPct(pa.of.fixed)} fixed`, pb && `${pb.of.where} ${pb.of.symbol} at ${fmtPct(pb.week.avg)} floating`]) || "not in yet"}.`].filter(Boolean).join("\n"), links: [YIELD], next: ["Which yield is better this week?", "What if I put 1,000 in for a year?"] };
}
function whatif(t: Topic, f: Facts): Reply {
  const { ms } = t, cur = t.cur ?? "", days = t.days ?? 365, have = t.all && !t.amount ? f.ready : undefined, amount = t.amount ?? (have && have > 0 ? have : 1000), example = !t.amount && !(have && have > 0);
  const asked = t.things.filter((x) => x.kind !== "dollar"), coins = asked.filter((x) => x.kind === "price"), funds = asked.filter((x) => x.kind === "fund"), pays = asked.filter((x) => x.kind !== "price" && x.kind !== "fund");
  const use = (pays.length ? pays : coins.length || funds.length ? [] : threeWays(t)).flatMap((x) => payer(x, f) ?? []).slice(0, 4);
  const out: string[] = [];
  if (t.all && have && have > 0) out.push(ms ? `Anda ada ${cash(amount)} test USDT yang sedia digunakan. Saya baca itu pada peranti ini.` : `You have ${cash(amount)} test USDT ready to use. I read that on this device.`);
  else if (example) out.push(ms ? `Saya guna ${cash(amount, cur)} sebagai contoh.` : `I’ll use ${cash(amount, cur)} as an example.`);
  if (use.length) {
    out.push(ms ? `**${cash(amount, cur)} selama ${span(days, ms)}**, jika kadar minggu ini kekal:` : `**${cash(amount, cur)} for ${span(days)}**, if this week’s rates held:`);
    out.push(bullets(use.map((p) => { const end = grown(p, amount, days), gain = end - amount, early = p.left !== null && p.left > days, short = p.left !== null && p.left < days;
      return ms ? `**${p.name.replace(", fixed", ", tetap")}** pada ${fmtPct(p.rate)}: **${cash(end, cur)}**, tambah ${cash(gain, cur)}${early ? `, jika anda kekal sehingga ${day(p.ends!)}. Keluar dalam ${span(days, ms)} bermakna harga pada hari itu` : short ? ` pada ${day(p.ends!)}, bila ia tamat` : ""}` : `**${p.name}** at ${fmtPct(p.rate)}: **${cash(end, cur)}**, so ${cash(gain, cur)} more${early ? `, if you stay until ${day(p.ends!)}. Leaving in ${span(days)} means that day’s price` : short ? ` by ${day(p.ends!)}, when it ends` : ""}`; })));
    // One that ends early has had less time, so the others are shown for that day too.
    const soon = use.find((p) => p.left !== null && p.left < days), rest = soon ? use.filter((p) => p.left === null) : [];
    if (soon && rest.length) out.push(ms ? `Pada ${day(soon.ends!)}, ${list(rest.map((p) => `${p.name} baru mencapai ${cash(grown(p, amount, soon.left!), cur)}`), "dan")}. Bandingkan pada hari yang sama.` : `To compare them fairly: by ${day(soon.ends!)}, ${list(rest.map((p) => `${p.name} would be at ${cash(grown(p, amount, soon.left!), cur)}`))}.`);
    const one = use.length === 1 ? use[0] : null;
    if (one?.week && one.left === null) out.push(ms ? `Pada kadar terendah minggu ini, tambahannya ${cash(atRate(amount, one.week.lo, days)! - amount, cur)}. Pada yang tertinggi, ${cash(atRate(amount, one.week.hi, days)! - amount, cur)}.` : `At this week’s lowest rate you’d get ${cash(atRate(amount, one.week.lo, days)! - amount, cur)} more. At its highest, ${cash(atRate(amount, one.week.hi, days)! - amount, cur)}.`);
    if (t.all) { const mix = use.reduce((s, p) => s + grown(p, amount / use.length, p.left !== null ? Math.min(p.left, 365) : 365), 0) - amount; out.push(ms ? `**Semua di satu tempat** bermakna satu kegagalan mengambil semuanya.${use.length > 1 ? ` Dibahagi ${use.length}, wang yang sama dapat kira-kira ${cash(mix, cur)} dalam setahun, dan satu kegagalan hanya menyentuh sebahagian.` : ""} Simpan dahulu wang yang anda mungkin perlukan.` : `**Everything in one place** means one failure takes it all.${use.length > 1 ? ` Split into ${use.length} equal parts, the same money would earn about ${cash(mix, cur)} in a year, and one failure would touch only one part.` : ""} Keep money you may need soon out of it first.`); }
    out.push(ms ? "Hanya kadar tetap ditentukan lebih awal. Yuran masuk dan keluar tidak dikira." : `${use.some((p) => p.left !== null) ? "Only the fixed rate is set in advance. " : "The rate moves every day. "}Fees to get in and out aren’t counted.`);
  }
  for (const c of coins.slice(0, 2)) { const m = f.moves?.[c.id]; out.push(!m ? NOT_IN(`${nameOf(c)}’s price`, ms) : ms ? `**${m.name}:** tiada siapa boleh kata. ${cash(amount, cur)} yang masuk seminggu lalu kini ${cash(amount * (1 + (m.d7 ?? 0) / 100), cur)}, dan 90 hari lalu, ${cash(amount * (1 + (m.d90 ?? 0) / 100), cur)}. Itu saiz perubahannya, bukan ramalan.` : `**${m.name}:** nobody can say. ${cash(amount, cur)} put in a week ago is ${cash(amount * (1 + (m.d7 ?? 0) / 100), cur)} now, and 90 days ago, ${cash(amount * (1 + (m.d90 ?? 0) / 100), cur)}. That shows how far it swings, not where it goes.`); }
  for (const x of funds) out.push(`**${nameOf(x)}:** it holds ${FUND_SAYS[(x as { id: keyof typeof FUND_SAYS }).id]}. Our demo funds have test prices, so a yearly figure would mean nothing.`);
  if (!out.length || (!use.length && !coins.length && !funds.length)) return { text: NOT_IN(ms ? "kadar" : "the rates", ms), links: [YIELD] };
  return { text: out.join("\n"), links: use.length === 1 ? [use[0].link] : [YIELD], next: ms ? [days === 365 ? "Kalau 6 bulan?" : "Kalau setahun?", "Mana lebih selamat?"] : [days === 365 ? "And for 6 months?" : "And for a year?", t.all ? "Which one is safer?" : "What if I put everything in?", "Which yield is better this week?"] };
}
function compare(t: Topic, f: Facts): Reply {
  const { ms } = t, all = t.things.slice(0, 4), coins = all.flatMap((x) => (x.kind === "price" ? f.moves?.[x.id] ?? [] : [])), pays = all.flatMap((x) => payer(x, f) ?? []), funds = all.filter((x) => x.kind === "fund"), dollars = all.filter((x) => x.kind === "dollar");
  const lines = [
    ...coins.map((m) => `**${m.name}**, ${price(m.price)}: ${list([change(m.d7) && `${change(m.d7)} in a week`, change(m.d90) && `${change(m.d90)} in 90 days`, `worst fall ${m.fall.toFixed(0)}%`])}`),
    ...pays.map((p) => `**${p.name}**, ${fmtPct(p.rate)}${p.ends ? ` until ${day(p.ends)}` : p.week ? " on average this week" : " now"}: ${list([p.money !== null && `${fmtUsdCompact(p.money)} in it`, p.week && `moved ${(p.week.hi - p.week.lo).toFixed(2)} points in seven days`]) || p.leave}${p.money !== null || p.week ? `. ${p.leave}` : ""}`.replace(/\.\.$/, ".")),
    ...funds.map((x) => `**${nameOf(x)}:** it holds ${FUND_SAYS[(x as { id: keyof typeof FUND_SAYS }).id]}`),
    ...dollars.map((x) => `**${x.id}:** aims to stay at one dollar, so it only grows if you lend it`),
  ];
  if (!lines.length) return { text: NOT_IN("those figures", ms), links: [YIELD] };
  const ends: string[] = [];
  if (coins.length > 1) { const calm = [...coins].sort((a, b) => a.fall - b.fall)[0], best = [...coins].sort((a, b) => (b.d90 ?? -999) - (a.d90 ?? -999))[0]; ends.push(best === calm ? `Over 90 days, ${best.name} did better and fell less. The next 90 can be the other way round.` : `Over 90 days, ${best.name} did better, and ${calm.name} fell less at its worst. The next 90 can be the other way round.`); }
  if (pays.length > 1) { const top = [...pays].sort((a, b) => b.rate - a.rate), deep = [...pays].filter((p) => p.money !== null).sort((a, b) => b.money! - a.money!)[0], calm = [...pays].filter((p) => p.week).sort((a, b) => a.week!.hi - a.week!.lo - (b.week!.hi - b.week!.lo))[0]; ends.push(`On the rate alone, ${top[0].name} is ahead by ${(top[0].rate - top[1].rate).toFixed(2)} points.${deep && deep !== top[0] ? ` ${deep.name} has more money in it.` : ""}${calm && calm !== top[0] && calm !== deep ? ` ${calm.name} moved least.` : ""}`); }
  if ((coins.length || dollars.length) && (pays.length || funds.length)) ends.push("They do different jobs. One pays a rate, and the other rises or falls with its own price.");
  if (coins.length || t.side) ends.push("Which one is up to you, and holding some of each is also an answer.");
  return { text: `${bullets(lines)}\n${ends.join("\n")}`.trim(), links: coins.length && !pays.length ? linkOf(PRICED.find((p) => p.id === coins[0].id)!) : pays.length ? [pays[0].link] : [{ label: "Open Funds and bonds", href: "/app/markets" }], next: [...(coins.length ? [`Should I buy ${coins[0].name}?`] : []), "Which one is safer?", ...(pays.length ? ["What if I put 1,000 in for a year?"] : ["Which yield is better this week?"])] };
}
function risk(t: Topic, f: Facts): Reply {
  const all = (t.things.length ? t.things : threeWays(t)).slice(0, 3), out: string[] = [], pays: Payer[] = [], coins: Move[] = [];
  for (const x of all) {
    const p = payer(x, f), m = x.kind === "price" ? f.moves?.[x.id] : null;
    if (p) { pays.push(p); out.push(`**${p.name}, ${fmtPct(p.rate)}${p.week && p.left === null ? " on average" : ""}.** ${[p.from, ...p.wrong, p.leave].filter(Boolean).join(" ")}`); }
    else if (m) { coins.push(m); out.push(`**${m.name}.** Its price is the risk. In the last ${m.days} days its worst fall was ${m.fall.toFixed(0)}%, so 1,000 became ${cash(1000 * (1 - m.fall / 100))}.`); }
    else if (x.kind === "fund") out.push(`**${nameOf(x)}.** It holds ${FUND_SAYS[x.id]}. A unit’s price can fall, and you’d get back less. A trustee, not the manager, holds the money. Today it’s a demo on testnet.`);
    else if (x.kind === "dollar") out.push(`**${x.id}.** It can slip below a dollar if the company behind it gets into trouble.`);
  }
  if (!out.length) return { text: NOT_IN("those figures", t.ms), links: [YIELD] };
  const deep = pays.filter((p) => p.money !== null).sort((a, b) => b.money! - a.money!)[0], calm = pays.filter((p) => p.week).sort((a, b) => a.week!.hi - a.week!.lo - (b.week!.hi - b.week!.lo))[0], tame = [...coins].sort((a, b) => a.fall - b.fall)[0];
  const tail = t.safer || all.length > 1 ? [`Nobody can promise that any of these is safe.${pays.length > 1 && deep ? ` What can be measured: ${deep.name} has the most money in it${calm ? `, and ${calm === deep ? "it also" : calm.name} moved least this week` : ""}.` : coins.length > 1 && tame ? ` What can be measured: ${tame.name} fell least at its worst.` : ""} Money in more than one place means one failure can’t take it all.`] : t.side ? ["Whether it suits you depends on when you need the money back, and how you’d feel if some of it were gone. That part is your call."] : ["Only put in what you could stand to lose, and not all in one place."];
  return { text: [...out, ...tail].join("\n"), links: [pays[0]?.link ?? { label: "See the live checks", href: "/security" }], next: ["Which yield is better this week?", all.length > 1 ? "What if I put 1,000 in for a year?" : "What if I put everything in one place?"] };
}
function vaults(t: Topic, f: Facts): Reply {
  const rows = VAULTS.flatMap((v) => { const r = f.rates?.[v.id], rate = r?.week?.avg ?? r?.now; return rate === null || rate === undefined ? [] : [{ v, rate }]; }).sort((a, b) => b.rate - a.rate);
  if (!rows.length) return { text: NOT_IN("the vaults’ rates", t.ms), links: [{ label: "Open Vaults", href: "/app/vault" }] };
  const top = rows[0];
  return { text: `There are ${VAULTS.length} vaults, one for each coin. This is what they averaged in the last seven days:\n${bullets(rows.map(({ v, rate }) => `**${v.name}**, ${fmtPct(rate, rate < 0.1 ? 3 : 2)} a year${f.open?.includes(v.id) ? ", open now" : ", opens next"}`))}\n**${top.v.name}** paid the most this week. You earn in the coin you put in, so the bigger question is which coin you want to hold. Dollar coins aim to stay at a dollar. Bitcoin, BNB and Solana rise and fall far more than any vault pays.`, links: [{ label: "Open Vaults", href: "/app/vault" }], next: [`What if I put 1,000 in the ${top.v.name} for a year?`, "What could go wrong with the vault?", "Which yield is better this week?"] };
}
function funds(t: Topic): Reply {
  return { text: `There are three demo funds here, and they do different jobs:\n${bullets((["money-market", "govt-bond", "shariah-income"] as const).map((k) => `**${FUND_NAME[k]}** holds ${FUND_SAYS[k]}`))}\nTwo questions usually decide it: when do you need the money back, and does it need to follow Shariah? None of them promises a return, and today they run on testnet with test prices.`, links: [{ label: "Open Funds and bonds", href: "/app/markets" }], next: ["What is a money market fund?", "What is a bond?", "Vault or fund?"], ...(t.ms && {}) };
}
function borrow(t: Topic, f: Facts): Reply {
  const b = f.borrow, best = payer({ kind: "floating", id: "" }, f);
  return { text: `Borrowing makes sense only when you know how you’ll pay it back. Here’s what to weigh:\n${bullets([b ? `**It costs you every day.** On Venus, ${fmtPct(b.USDT)} a year for USDT and ${fmtPct(b.USDC)} for USDC today. That can rise.` : "**It costs you every day**, at a rate that can rise.", "**Your savings back the loan.** If the loan passes its limit, part of them is sold, plus a penalty.", `**Borrowing to earn more is a bet.** It works only while what you earn stays above what you pay${b && best ? `. The floating pick averaged ${fmtPct(best.rate)}, and it can drop below the loan any week` : ""}.`])}\nIf a small fall in price would make you lose sleep, that’s an answer too.`, links: [{ label: "Open Lend and borrow", href: "/app/lend" }], next: ["What is liquidation?", "Which yield is better this week?", "What is a loan limit?"], ...(t.ms && {}) };
}
function maths(t: Topic, f: Facts): Reply {
  const x = t.sum!, link = [{ label: "Open Tools", href: "/app/tools" }], v = payer({ kind: "vault", id: "USDT" }, f), b = payer({ kind: "floating", id: "" }, f), cur = t.cur ?? "";
  const rates: [string, number][] = [...(v ? [[v.name, v.rate] as [string, number]] : []), ...(b ? [[`${b.name}, the floating pick`, b.rate] as [string, number]] : [])];
  if (x.kind === "plain") return { text: `${x.text} = **${x.is.toLocaleString("en-US", { maximumFractionDigits: 8 })}**`, links: [] };
  if (x.kind === "share") return { text: `${x.pct}% of ${cash(x.of, cur)} is **${cash((x.of * x.pct) / 100, cur)}**. As a yearly rate, that’s about ${cash((x.of * x.pct) / 1200, cur)} a month.`, links: link };
  if (x.kind === "double") { const years = x.pct > 0 ? Math.log(2) / Math.log(1 + x.pct / 100) : Infinity, y = Math.floor(years), m = Math.round((years - y) * 12); return { text: Number.isFinite(years) && years < 5000 ? `At ${x.pct}% a year it takes about **${y ? `${y} year${y === 1 ? "" : "s"}` : ""}${m ? `${y ? " and " : ""}${m} month${m === 1 ? "" : "s"}` : ""}**, if the rate holds and you leave the interest in. A quick way to check: 72 divided by the rate.${rates.length ? `\n${bullets(rates.map(([n, r]) => `At ${fmtPct(r)}, ${n}: about ${Math.round(Math.log(2) / Math.log(1 + r / 100))} years`))}` : ""}` : "At that rate it never doubles.", links: link, next: ["Which yield is better this week?", "What if I put 1,000 in for a year?"] }; }
  if (x.kind === "need") { const at = x.pct !== null ? [[`${x.pct}%`, x.pct] as [string, number]] : rates; return { text: `To earn about ${cash(x.month, cur)} a month, you’d need:\n${bullets(at.map(([n, r]) => `**${cash((x.month * 1200) / r, cur)}** at ${fmtPct(r)}${x.pct === null ? `, ${n}` : ""}`))}\nThat’s only while the rate holds. If it halves, so does what you earn.`, links: link, next: ["Which yield is better this week?", "What could go wrong with the floating pick?"] }; }
  const at = x.pct !== null ? [["", x.pct] as [string, number]] : rates, paid = x.each * x.months, end = (r: number) => { const i = (1 + r / 100) ** (1 / 12) - 1; return i > 0 ? x.each * (((1 + i) ** x.months - 1) / i) : paid; };
  return { text: `${cash(x.each, cur)} a month for ${span(Math.round((x.months * 365) / 12))} is ${cash(paid, cur)} of your own money. With interest it would become:\n${bullets(at.map(([n, r]) => `**${cash(end(r), cur)}** at ${fmtPct(r)}${n ? `, ${n}` : ""}`))}\nSmall amounts on set days also mean you never buy everything at the worst moment.`, links: link, next: ["Which yield is better this week?"] };
}
function wallet(f: Facts): Reply {
  const all = (f.holds ?? []).filter((h) => h.worth > 0.005), own = all.filter((h) => h.kind !== "loan"), loans = all.filter((h) => h.kind === "loan"), total = own.reduce((s, h) => s + h.worth, 0);
  if (total < 0.01) return { text: "There’s nothing to check yet. Get free test coins on the Money page, then ask me again.", links: [{ label: "Open Money", href: "/app/money" }], next: ["How do I add money?", "Which yield is better this week?"] };
  const big = [...own].sort((a, b) => b.worth - a.worth)[0], idle = own.filter((h) => h.kind === "cash").reduce((s, h) => s + h.worth, 0), part = (n: number) => `${Math.round((n / total) * 100)}%`, v = payer({ kind: "vault", id: "USDT" }, f), group = (k: Holding["kind"][], name: string) => { const n = own.filter((h) => k.includes(h.kind)).reduce((s, h) => s + h.worth, 0); return n > total * 0.005 ? `${part(n)} ${name}` : null; };
  return { text: `This is what stands out in your wallet. I read it on this device, and it stays here.\n${bullets([`**In all:** about ${cash(total, "$")}. ${list([group(["vault"], "in vaults"), group(["savings"], "saved on Venus"), group(["fund"], "in funds"), group(["range"], "in pools"), group(["cash", "gas"], "ready to use")])}`, own.length > 1 && `**Biggest part:** ${big.name}, ${part(big.worth)}.${big.worth / total > 0.5 && big.kind !== "cash" ? " More than half depends on that one thing." : ""}`, idle > 1 && (v ? `**Not earning:** ${cash(idle, "$")}. In the ${v.name} it would earn about ${cash((idle * v.rate) / 100, "$")} a year at this week’s average.` : `**Not earning:** ${cash(idle, "$")}.`), loans.length > 0 && `**Owed:** ${cash(loans.reduce((s, h) => s + h.worth, 0), "$")}. It costs interest every day, so keep an eye on its limit.`])}\nWhat’s right depends on you. Three things most people check: some money they can reach today, no single place holding it all, and no loan they couldn’t pay back. Sealed amounts aren’t counted here.`, links: [{ label: "Open Portfolio", href: "/app" }], next: ["Which yield is better this week?", "What if I put everything in one place?", ...(loans.length ? ["Should I borrow?"] : [])] };
}

function start(t: Topic, f: Facts): Reply {
  const { ms } = t, v = payer({ kind: "vault", id: "USDT" }, f), a = payer({ kind: "fixed", id: "" }, f), b = f.moves?.BTC;
  return { text: ms
    ? `Tiada siapa tahu bila masa terbaik. Soalan yang lebih berguna ialah sama ada anda sudah bersedia:\n${bullets(["**Wang kecemasan dahulu.** Ramai orang simpan tiga hingga enam bulan perbelanjaan sebelum melabur.", "**Bila anda perlukannya?** Wang untuk tahun depan patut berada di tempat yang hampir tidak bergerak.", "**Berapa banyak anda sanggup lihat ia jatuh?** Itu menentukan berapa banyak yang boleh naik turun."])}\nDari yang tenang ke yang bergelora di sini: ${list([v && `${v.name}, purata ${fmtPct(v.rate)}`, a && `kadar tetap, ${fmtPct(a.rate)} sehingga ${day(a.ends!)}`, "syiling seperti Bitcoin"], "dan")}. Hari ini semuanya ujian, jadi ini tempat yang baik untuk belajar.`
    : `Nobody knows the best time. A more useful question is whether you’re ready:\n${bullets(["**Money for bad days first.** Many people keep three to six months of costs before they invest anything.", "**When will you need it?** Money for next year belongs somewhere that hardly moves.", "**How far could you watch it fall?** That decides how much can go into things that swing."])}\nFrom calm to rough here: ${list([v && `the ${v.name}, ${fmtPct(v.rate)} on average`, a && `a fixed rate, ${fmtPct(a.rate)} until ${day(a.ends!)}`, b ? `coins like Bitcoin, which fell as much as ${b.fall.toFixed(0)}% in the last 90 days` : "coins like Bitcoin"])}. Today it’s all test money, so this is a good place to learn.`,
    links: [{ label: "Open Vaults", href: "/app/vault" }, { label: "Open Funds and bonds", href: "/app/markets" }], next: ms ? ["Yield mana lebih baik minggu ini?", "Apa itu wang kecemasan?"] : ["Which yield is better this week?", "What is an emergency fund?", "What if I put 1,000 in for 6 months?"] };
}

/** The answer to a topic, from figures that were read for it. */
export function say(t: Topic, f: Facts): Reply {
  const r = { trade: () => trade(t, f), price: () => prices(t, f), market: () => market(t, f), yield: () => yields(t, f), why: () => why(t, f), highest: () => highest(t, f), whatif: () => whatif(t, f), compare: () => compare(t, f), risk: () => risk(t, f), vaults: () => vaults(t, f), funds: () => funds(t), borrow: () => borrow(t, f), maths: () => maths(t, f), wallet: () => wallet(f), start: () => start(t, f) }[t.skill]();
  return { ...r, text: r.text.replace(/\n{2,}/g, "\n").trim(), next: r.next?.slice(0, 3) };
}

/** Questions to offer while someone types, closest first. */
const EXAMPLES = [...SKILLS.flatMap((s) => s.tries), "How is the market today?", "Should I buy gold?", "What does the Bitcoin Vault pay?", "Which fund should I pick?", "What is liquidation?", `Why ${SHORT}?`, "How do I add money?", "Can I lose money?", "Is Apple a good buy?", `What are the rules for ${SHORT}’s picks?`];
export function hints(typed: string, most = 3): string[] {
  const s = tidy(typed), w = s.split(" ").filter((x) => x.length > 1);
  if (s.length < 2) return [];
  return EXAMPLES.map((e) => { const t = tidy(e), words = t.split(" "); return { e, score: t.startsWith(s) ? 100 : w.reduce((n, x, i) => n + (words.includes(x) ? 2 : words.some((y) => y.startsWith(x)) ? (i === w.length - 1 ? 1.5 : 1) : -1), 0) }; }).filter((x) => x.score > 0 && tidy(x.e) !== s).sort((a, b) => b.score - a.score).slice(0, most).map((x) => x.e);
}
/** The closest questions we can answer, for when we couldn't make sense of one. */
export const closest = (q: string): string[] => { const h = hints(q, 3); return h.length ? h : [SKILLS[0].tries[0], SKILLS[1].tries[0], SKILLS[2].tries[0]]; };
