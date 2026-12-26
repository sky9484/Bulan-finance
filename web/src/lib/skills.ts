import type { IsoName } from "./art";
import type { Reply } from "./ask";
import { bothOpen } from "./both";
import { SHORT } from "./brand";
import { atRate, type FixedMarket } from "./fixed";
import type { FloatingPool } from "./floating";
import { day, fmtPct, fmtUsdCompact } from "./format";
import { curAlone, curBy, type Fx, inCur, type Swap, swapIn } from "./fx";
import { COINS } from "./halal";
import { isMalay } from "./know";
import { type Move, PRICED, type Priced } from "./moves";
import { type Ask, beside, fitFor, whyNot } from "./fit";
import { failFixed, failFloating, type Picks, RULES, versus, waitOf } from "./picks";
import { tidy } from "./quick";
import { type Listed, rateOfFund, TREASURIES } from "./treasuries";
import { VAULTS, vaultBy, type VaultId, type VaultRates, type Week } from "./vaults";

/**
 * What the assistant can work out by itself, with live figures and no AI. Each skill hears one kind of question, such as "should I buy
 * Bitcoin?" or "what if I put 5,000 in for six months?", and answers from numbers we've read, never from a guess.
 *
 * It never tells anyone to buy, sell or pick something. It lays out what is known, what speaks for and against, and what to ask yourself.
 */
export const SKILLS: { id: string; title: string; art: IsoName; what: string; tries: string[] }[] = [
  { id: "fit", title: "Find what fits you", art: "fit", what: "Your amount, your time, and the sums", tries: ["What fits 5,000 for one year?", "What fits 2,000 for 6 months if I can wait?", "What fits me on the Shariah side?"] },
  { id: "yield", title: "Compare yields", art: "yield", what: "From seven days of real rates", tries: ["Which yield is better this week?", "Fixed or floating?", "Why not the highest rate?", "Which vault should I pick?", "Is this better than a fixed deposit?"] },
  { id: "whatif", title: "Work out a what-if", art: "tools", what: "Any amount, any time", tries: ["What if I put 1,000 in for 6 months?", "What if I put everything in one place?", "What if rates drop?", "How much do I need to earn 100 a month?", "100 USDT in ringgit"] },
  { id: "trade", title: "Think through a buy or sell", art: "stocks", what: "Facts for and against", tries: ["Should I buy Bitcoin?", "Should I sell my BNB?", "Bitcoin or gold?", "How is Apple doing?"] },
  { id: "wallet", title: "Check my wallet", art: "portfolio", what: "Read on this device only", tries: ["Check my wallet", "Is my money working?"] },
  { id: "risk", title: "Explain it simply", art: "order", what: "How it works, and the risks", tries: ["How do I start?", "Who can see my money?", "Is my money insured?", "What could go wrong with the fixed pick?", "What is a fixed rate?"] },
  { id: "do", title: "Get a step ready", art: "swap", what: "You say yes, then sign", tries: ["Put 100 in the vault", "Swap 0.1 tBNB to BUSD", "Buy fund units", "Save some USDC"] },
];

/* ---------- what it reads ---------- */
/** One thing someone holds, in dollars. It's read and used on their own device. */
export type Holding = { name: string; worth: number; kind: "cash" | "vault" | "fund" | "savings" | "loan" | "range" | "gas"; rate?: number | null };
export type Facts = {
  rates?: VaultRates["rates"]; /** Funds of government bills, from the public list. */ bills?: Record<string, Listed>; picks?: Picks | null; fixed?: FixedMarket[]; floating?: FloatingPool[];
  borrow?: Record<"USDC" | "USDT", number>; moves?: Record<string, Move | null>;
  /** The vaults that are open here now. */
  open?: readonly VaultId[]; /** The dollar in local money. */ fx?: Fx | null; /** What one unit of each fund costs, and when that price was signed. */ units?: Record<string, { price: number; at: number; old: boolean }>; holds?: Holding[]; /** Dollar coins ready to use. */ ready?: number;
};
export type Thing =
  | { kind: "price"; id: string } | { kind: "dollar"; id: "USDT" | "USDC" } | { kind: "vault"; id: VaultId } | { kind: "save"; id: "USDT" | "USDC" }
  | { kind: "fund"; id: "money-market" | "govt-bond" | "shariah-income" }
  /** A market's own id, or "" for this week's pick. */
  | { kind: "fixed"; id: string } | { kind: "floating"; id: string };
export type Sum = { kind: "share"; pct: number; of: number } | { kind: "double"; pct: number } | { kind: "need"; month: number; pct: number | null } | { kind: "plan"; each: number; months: number; pct: number | null } | { kind: "goal"; amount: number; months: number; pct: number | null } | { kind: "reach"; amount: number; each: number[]; pct: number | null } | { kind: "grow"; amount: number; pct: number; days: number } | { kind: "plain"; text: string; is: number };
export type Topic = {
  skill: "trade" | "price" | "market" | "yield" | "why" | "highest" | "whatif" | "compare" | "risk" | "vaults" | "funds" | "borrow" | "maths" | "bills" | "wallet" | "start" | "target" | "drop" | "low" | "bank" | "swap" | "zakat" | "dip" | "unit" | "fair" | "amount" | "lockin" | "split" | "rate" | "fit";
  things: Thing[]; side?: "buy" | "sell" | "will" | "why"; amount?: number; cur?: string; all?: boolean; days?: number; ms: boolean; sum?: Sum; coin?: "USDT" | "USDC"; which?: "fixed" | "floating"; unknown?: string; safer?: boolean;
  /** A rate they hope for, whether rates go up instead of down, whether they want to leave at any time, and money to change. */
  pct?: number; up?: boolean; free?: boolean; swap?: Swap;
  /** How many of a coin, a price they imagine it at, one chain only, and whether they asked what a fund pays. */
  n?: number; grams?: number; at?: number; chain?: string; earns?: boolean; /** What they said beside the amount and the time. */ fit?: Pick<Ask, "side" | "leave" | "care">;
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
  // "Tetap" also means "still", so by itself it counts only beside "terapung".
  take(word(`(?:the |a |this |your )?(?:best |top )?(?:fixed|kadar tetap${/\bterapung\b/i.test(s) ? "|tetap" : ""})(?: (?:rate|one|pick|yield|market)s?)?`), () => ({ kind: "fixed", id: "" }));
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
  // "How much to save for 1 million in 20 years?" The amount is where they want to end, not what they put in.
  if (/\bhow long\b|\bberapa lama\b|\bbila boleh\b/.test(s) && /\b(reach|get to|to (have|get|save|make|hit|become)|until i have|capai|sampai|kumpul|dapat)\b/.test(s)) {
    // "How long to reach 100k if I save 1,000 a month?" One amount goes in each month, and the other is where they want to end.
    const month = /((?:rm|usd|\$)?\s?\d[\d,]*(?:\.\d+)?\s?(?:k|thousand|ribu)?)\s?(?:usdt|usdc|usd|ringgit|dollars?)?\s(?:a|per|every|each) month\b/i.exec(free) ?? /((?:rm|usd|\$)?\s?\d[\d,]*(?:\.\d+)?\s?(?:k|thousand|ribu)?)\s?(?:usdt|usdc|usd|ringgit|dollars?)?\s(?:monthly|sebulan|setiap bulan)\b/i.exec(free);
    const end = amountIn(month ? free.replace(month[0], " ") : free).amount, put = month ? amountIn(month[1]).amount : undefined, neat = (n: number) => { const p = 10 ** Math.floor(Math.log10(n)); return Math.max(1, Math.round(n / p) * p); };
    if (end && end >= 100) return { kind: "reach", amount: end, each: put ? [put] : [neat(end / 120), neat(end / 60), neat(end / 24)], pct };
  }
  if (/\b(how much|how many|how (do|can|could|to|long)|berapa|macam ?mana|what (do|should|must))\b/.test(s) && /\b(save|saving|set aside|put (aside|away)|simpan|kumpul|reach|goal|target|to (have|get|make|become|hit)|how (do|can|could|would) (i|we) (get|make|have|hit)|nak (dapat|ada|jadi))\b/.test(s) && !/\b(if|kalau|jika)\b/.test(s)) {
    const left = daysIn(free.replace(/\b(a|per|every|each) (month|week|year)\b|\bmonthly\b|\bsebulan\b|\bsetiap bulan\b/gi, " ")), end = amountIn(left.rest);
    if (end.amount && left.days && left.days >= 60 && new RegExp(`\\b(for|to|have|get|make|reach|hit|become|until|untuk|dapat|ada|jadi|capai|sampai|kumpul|goal of|target of)\\s+(a |an |about |around |over |my first )?(rm|myr|usd|\\$)? ?${esc(String(end.amount >= 1e6 && /(m|million|mil|juta)\b/.test(s) ? end.amount / 1e6 : end.amount >= 1e3 && /\d\s?(k|thousand|ribu)\b/.test(s) ? end.amount / 1e3 : end.amount))}`).test(s.replace(/,/g, ""))) return { kind: "goal", amount: end.amount, months: Math.max(1, Math.round(left.days / (365 / 12))), pct };
  }
  if (each.amount && /\b(a|per|every|each) month\b|\bmonthly\b|\bsebulan\b|\bsetiap bulan\b/.test(s)) { const { days } = daysIn(each.rest.replace(/\b(a|per|every|each) month\b|\bmonthly\b|\bsebulan\b|\bsetiap bulan\b/gi, " ")); if (days || /\b(save|saving|put|invest\w*|simpan|labur\w*|letak)\b/.test(s)) return { kind: "plan", each: each.amount, months: Math.max(1, Math.round((days ?? 365) / (365 / 12))), pct }; }
  if (pct !== null && each.amount && /(%|percent|per cent|peratus) (of|from|on|daripada|dari)\b/i.test(q)) return { kind: "share", pct, of: each.amount };
  if (pct !== null && each.amount && /\b(at|pada|earning|with|dengan|kadar)\s+(a rate of )?\d+(\.\d+)?\s?(%|percent|per cent|peratus)/i.test(q)) return { kind: "grow", amount: each.amount, pct, days: daysIn(each.rest).days ?? 365 };
  return null;
}

const BUY = "buy|get|hold|keep|own|invest(?: in)?|put|use|pick|choose|try|go for|beli|pegang|labur(?:kan)?|letak|dca(?: into)?|accumulate|stack|average (?:down|in)(?: on)?", SELL = "sell|dump|cash out|get rid of|jual|take (?:some |my )?profits?|cut (?:my )?loss(?:es)?|exit|offload";
const TRADE = [
  new RegExp(`\\b(should|shall|can|could|may|must|do|would you|patut\\w*|perlu|wajar|sesuai|better to|(good|right|best|bad) (time|idea|moment) to|when (to|should i|do i)|bila (nak|patut))\\b.*\\b(${BUY}|${SELL})\\b`),
  /\b(is|are|adakah)\b.*\b(good|bad|smart|right|solid|great) (buy|investment|time|moment|idea|bet|entry|pelaburan)\b/, /\bworth (buying|selling|holding|it|investing)\b/, /\btoo late to (buy|sell|get|invest)\b/,
  /\b(buy|sell|beli|jual)\b.*\b(or|atau|now|sekarang|today|hari ini|the dip)\b/, new RegExp(`^(${BUY}|${SELL})\\b[^\\d]{0,40}$`),
];
const WILL = /\b(will|would|is|does|going to|gonna|could|can|akan|bakal)\b.*\b(go(es|ing)? (back )?(up|down|to)|dead|dying|finished|over|rise|rising|fall|falling|drop|dropping|crash|pump|moon|recover|double|reach|hit|naik|turun|jatuh)\b|\b(predict\w*|forecast\w*|price target|ramal\w*)\b/;
const BILLS = /\b(usdy|usyc|buidl|vbill|ustbl|uktbl|eutbl|t-?bills?|(treasury|treasuries|government|govt)( bills?)? (funds?|bills?|rates?|yields?)|treasuries|bil (perbendaharaan|kerajaan))\b/;
const RATE = /\b(yields?|rates?|earn\w*|returns?|interest|apy|apr|pays?|paying|income|hasil|kadar|faedah|pulangan|untung)\b/;
const RISK = /\b(risk\w*|risiko|riski\w*|safe(r|st|ty|ly)?|danger\w*|go(es)? wrong|lose|fail\w*|collapse|de ?peg\w*|selamat|bahaya|scam|trust\w*)\b/;

const CHAINS: Record<string, string> = { bnb: "BNB", bsc: "BNB", ethereum: "Ethereum", eth: "Ethereum", base: "Base", arbitrum: "Arbitrum", monad: "Monad", hyperliquid: "Hyperliquid", solana: "Solana", polygon: "Polygon", avalanche: "Avalanche", sui: "Sui", tron: "Tron" };
const plainNumber = (n: string, k?: string) => Number(n.replace(/,/g, "")) * (!k ? 1 : k === "k" ? 1e3 : 1e6);
/** "How much is 0.1 BTC?", "if BTC goes to 100k, what's 0.1 worth?" and "how many BTC can I buy with 1,000?" */
function few(s: string, named: Thing[]): Partial<Topic> | null {
  const p = named.length === 1 && named[0].kind === "price" ? PRICED.find((x) => x.id === named[0].id) : null;
  if (!p) return null;
  const words = [...p.words, p.id.toLowerCase()].map(esc).join("|"), m = new RegExp(`(?<![\\w.$])(\\d[\\d,]*(?:\\.\\d+)?)\\s?(k|m)?\\s?(?:units? of |ounces? of |shares? of |of )?(?:${words})s?\\b`, "i").exec(s);
  if (m && /\b(how much|worth|value|price|equals?|berapa|nilai|harga|if|kalau)\b/.test(s) && !/\b(swap|convert|send|put|borrow|save|tukar|hantar|letak|pinjam|earn|vault|ringgit|rm|myr)\b/.test(s)) {
    const at = /\b(?:goes|go|gets?|got|reach(?:es)?|hits?|was|were|to|at)\s+(?:to )?\$?(\d[\d,]*(?:\.\d+)?)\s?(k|m)?\b/.exec(s.replace(m[0], " "));
    return { n: plainNumber(m[1], m[2]), ...(at && { at: plainNumber(at[1], at[2]) }) };
  }
  if (/\b(how many|how much|berapa( banyak)?)\b.*\b(can|could|would|do|will|boleh|dapat)\b.*\b(buy|get|have|beli|dapat)\b/.test(s) && /\b(with|for|using|dengan)\b.*\d/.test(s)) return {};
  return null;
}

/** "What fits 5,000 for a year?", "which one suits me?", "apa yang sesuai untuk saya?" */
const FITS = /\b(what|which|whats|show|find|anything|something|apa|mana)\b.*\b(fits?|suits?|sesuai|padan)\b|\b(best|better|good|perfect|right|closest) (fit|match)\b/;
/** What a question is asking for, or null when it isn't one of these. `f` supplies the names of today's markets. */
export function understand(q: string, f: Facts): Topic | null {
  const s = tidy(q), ms = isMalay(q);
  if (!s || s.length > 400) return null;
  // Gold is priced by the ounce, and people here ask by the gram.
  const grams = /\b(gold|emas)\b/.test(s) ? /(?<![\w.])(\d[\d,]*(?:\.\d+)?|a|one|per|se)?\s?(?:g|gm|grams?|gramme)\b/.exec(s) : null;
  if (grams && !/\b(zakat|nisab)\b/.test(s)) { const n = plainNumber(/\d/.test(grams[1] ?? "") ? grams[1] : "1"); return { skill: "amount", things: [{ kind: "price", id: "GOLD" }], n: n / OUNCE, grams: n, ms, ...(/\b(rm|myr|ringgit)\b/.test(s) && { cur: "RM" }) }; }
  const swap = swapIn(s);
  if (swap) return { skill: "swap", things: thingsIn(q, f).things.filter((x) => x.kind === "price").slice(0, 1), swap, ms, ...(/\busdc\b/.test(s) ? { coin: "USDC" as const } : /\b(t?usdt|tether)\b/.test(s) && { coin: "USDT" as const }) };
  const sum = sumIn(q, s);
  if (sum) { const { cur } = amountIn(q); return { skill: "maths", things: [], sum, ms, ...(cur && { cur }) }; }
  const span = daysIn(q.replace(/(\d+(?:\.\d+)?)\s?(?:%|percent)/gi, " ").replace(/\bs&p 500|nasdaq 100\b/gi, (x) => x.replace(/ \d+/, "")));
  const { things } = thingsIn(q, f), named = things.filter((t) => t.kind === "price"), payers = things.filter(earns);
  // "USD3" and "$1" are names, not amounts.
  const money = amountIn(payers.some((t) => t.kind === "fixed" && t.id) ? thingsIn(span.rest, f).rest : span.rest), all = ALL.test(s);
  const t = (skill: Topic["skill"], more: Partial<Topic> = {}): Topic => ({ skill, things, ms, ...(money.amount && { amount: money.amount }), ...(money.cur && { cur: money.cur }), ...(money.coin && { coin: money.coin }), ...(all && { all }), ...(span.days && { days: span.days }), ...more });
  const is = (r: RegExp) => r.test(s), which = things.some((x) => x.kind === "fixed" && !x.id) && !things.some((x) => x.kind === "floating" && !x.id) ? "fixed" as const : things.some((x) => x.kind === "floating" && !x.id) && !things.some((x) => x.kind === "fixed" && !x.id) ? "floating" as const : undefined;

  if (is(/\b(check|review|look at|look over|analy[sz]e|rate|improve|semak|periksa) (my|our|the)? ?(wallet|portfolio|money|holdings|investments?|dompet|duit|pelaburan)\b|\b(my|our) (wallet|money|portfolio|investments?|savings) (is )?(doing|working|earning|idle|ok|okay)\b|\bhow am i doing\b|\bwhat am i doing wrong\b|\b(is|are) my (portfolio|wallet|money|investments?|holdings) (good|ok|okay|fine|healthy|balanced|safe enough)\b|\bam i (diversified|too risky|doing (ok|okay|well|fine))\b|\bis (my|our) (money|wallet|portfolio) (working|earning|idle|doing|ok|okay|diversified)\b|\b(semak|periksa) (dompet|duit|portfolio)\b/)) return t("wallet");
  if (is(/\bzakat\b/)) return t("zakat");
  if (!named.length && ((is(FITS) && (money.amount || span.days || is(/\b(me|my|us|saya|kami|money|duit)\b/))) || (money.amount && span.days && is(/\b(suggest\w*|recommend\w*|calculate|work out|cadang\w*|kira\w*|find|show)\b/) && is(/\b(best|better|good|right|where|place|option|terbaik|sesuai|bagus)\b/))))
    return t("fit", { fit: { side: is(/\b(shariah|syariah|sharia|halal|islamic|patuh)\b/) ? "shariah" : "conv", leave: is(/\b(can wait|lock\w*|no (rush|hurry)|(don'?t|won'?t|do not) need (it|the money)|leave it|boleh tunggu|kunci)\b/) ? "end" : "any", care: is(/\b(earn (the )?more|earn (the )?most|risk more|more risk|more risky|highest|aggressive|maximum|don'?t mind (the )?risk|paling (tinggi|banyak))\b/) ? "more" : "steady" } });
  // "Best for 2,000 for 6 months" names no place, so it's a question for all of them.
  if (money.amount && span.days && !named.length && !payers.length && is(/\b(which|what|where|mana|apa)\b.*\b(best|better|safest|terbaik|sesuai|selamat|bagus)\b/) && !is(/\b(yields?|rates?|vaults?|funds?|coins?|apy|pay(s|ing)?|kadar|peti|dana)\b/))
    return t("fit", { fit: { side: is(/\b(shariah|syariah|sharia|halal|islamic|patuh)\b/) ? "shariah" : "conv", leave: "any", care: "steady" } });
  if (is(BILLS) && !money.amount && (is(RATE) || is(/\b(best|highest|top|compare|today|now|which|terbaik|tertinggi|mana|hari ini)\b/))) return t("bills", { things: [] });
  const coin = few(s, named), chain = /\b(?:on|in|di) (?:the )?(bnb(?: smart)?(?: chain)?|bsc|ethereum|eth|base|arbitrum|monad|hyperliquid|solana|polygon|avalanche|sui|tron)(?: chain| network)?\b/.exec(s)?.[1];
  if (coin) return t("amount", { things: named.slice(0, 1), ...coin });
  if (named.length && is(/\bif i( had|'d| would have)? (bought|put|invested|got)\b|\bkalau saya (dah |sudah )?beli\b/)) return t("whatif");
  if (is(/\b(best|better|smartest|right) (thing|way|place|use)\b.*\b(my|with|for) (my )?(money|savings|cash|usdt|dollars?)\b/) && !named.length) return t("yield", { which });
  if (money.amount && span.days && !named.length && is(/\b(how much|berapa)\b.*\b(if|kalau|jika)\b|\b(if|kalau|jika)\b.*\b(how much|berapa)\b/)) return t("whatif");
  if (chain && is(RATE) && is(/\b(best|highest|top|good|which|what|any|where|mana|terbaik|tertinggi)\b/) && !payers.length) return t("highest", { things: [], chain: CHAINS[chain.replace(/ .*/, "")] ?? chain, coin: undefined });
  if ((is(/\b(lock|fix|kunci)\b/) && is(/\b(now|wait|later|today|rate|in|tunggu|sekarang)\b/) && is(/\b(should|or|is it|when|worth|better|patut|atau|bila)\b/) && !is(/\b(app|wallet|screen|phone|account|settings?|minutes?)\b/)) || (is(/\b(will|going to|gonna|akan|expect)\b/) && is(/\b(rates?|yields?|apy|interest|kadar)\b/) && is(/\b(go|rise|fall|drop|change|up|down|higher|lower|increase|decrease|naik|turun)\b/) && !named.length)) return t("lockin");
  if (is(/\b(split|divide|spread|diversif\w*|half|50[ /]?50|separuh|bahagi\w*|plan|allocat\w*|strategy|rancang\w*)\b/) && is(/\b(how|what|give|make|should|if|put|need|want|macam ?mana|kalau|patut|nak|buat)\b/) && !named.length && !is(/^(what('s| is)|explain|apa itu) (a |an |the )?(split|diversif\w*|plan|strategy)$|\b(stock split|bill|floor plan|(your|the|bulan's) (plan|strategy))\b/)) return t("split");
  if (payers.length === 1 && (payers[0].id || payers[0].kind === "vault") && !money.amount && !span.days && !all && !is(/\b(why|kenapa|should|patut|safe\w*|risk\w*|better|best|or|vs|versus|atau|if|kalau|pick\w*|pilih\w*|wrong|work|how (do|can) i|mana)\b/) && (is(RATE) || is(/\b(doing|now|today|percent|sekarang|hari ini)\b/))) return payers[0].kind === "fund" ? t("unit", { earns: true }) : t("rate");
  if (is(/\b(asb|asnb|amanah saham|epf|kwsp|tabung haji|fixed deposits?|fd|term deposits?|simpanan tetap|savings account|akaun simpanan)\b/) || (is(/\b(better|vs|versus|than|or|compare\w*|instead of|why not|more|beza|lebih|atau|daripada)\b.*\b(banks?|bank interest)\b|\bbanks?\b.*\b(better|vs|versus|than|or|compare\w*|more|atau|lebih)\b/) && !is(/\b(bank negara|central bank|withdraw|transfer|send|cash ?out|keluarkan)\b/))) return t("bank");
  const pct = pctIn(q), idle = !named.length && !payers.length;
  if (pct !== null && !money.amount && !named.length && is(/\b(good|bad|high|low|normal|enough|ok|okay|fair|decent|worth it|too good|realistic|legit|bagus|tinggi|rendah|berbaloi)\b/) && !is(/\b(fees?|tax|loan|borrow\w*|drop\w*|fall\w*|down|zakat)\b/)) return t("fair", { pct });
  if (pct !== null && !money.amount && !named.length && is(/\b(can|could|get|earn\w*|make|is|possible|any\w*|find|want|need|where|how|boleh|nak|dapat|above|over|at least|more than|lebih|mana)\b/) && (is(RATE) || is(/\b(a|per) year\b|\bsetahun\b|\b(get|make|dapat)\b/)) && !is(/\b(fees?|tax|drop\w*|fall\w*|fell|down|loan|borrow\w*|limit|zakat|cukai|yuran)\b/)) return t("target", { pct });
  if (is(/\b(rates?|yields?|interest|apy|kadar|hasil|faedah)\b/) && is(/\b(drop(s|ped|ping)?|falls?|falling|fell|go(es)? (down|up)|halv\w*|half|crash\w*|cuts?|lower|rises?|rising|increase\w*|turun|jatuh|naik)\b/) && is(/\b(if|when|what|happen\w*|kalau|jika|bila|apa)\b/) && !named.length) return t("drop", { up: is(/\b(go(es)? up|rises?|rising|increase\w*|naik)\b/) });
  if (is(/\b(why|kenapa|mengapa)\b/) && is(/\b(low|lower|small|little|tiny|bad|less|only|rendah|kecil|sikit|sedikit)\b/) && (is(RATE) || payers.length)) return t("low");
  if (is(/\b(price|prices|worth|cost|costs|nav|harga|nilai)\b/) && (payers.some((x) => x.kind === "fund") || is(/\b(unit|fund|funds|dana)\b/)) && !payers.some((x) => x.kind !== "fund") && !named.length && !money.amount && !is(/\b(why|how is|how are|how do|how does|who|kenapa|siapa|change[sd]?|fall|rise|set|signed|checked)\b/)) return t("unit");
  if (is(/\b(dip|bottom(ed)?)\b/) && idle) return t("dip");
  // "What if Bitcoin crashes?" is about how far it can fall. "What is reUSD?" is about what pays it.
  if (is(/\b(if|kalau|jika)\b.*\b(crash\w*|collapse\w*|halv\w*|falls?|drops?|goes? (down|to zero)|tanks?|jatuh|runtuh)\b/) && (named.length || payers.length) && !span.days && !money.amount) return t("risk", { side: "buy" });
  if (/^(what('s| is)|who is|tell me about|explain|apa itu|apa) /.test(s) && payers.length === 1 && things.length === 1 && (payers[0].kind === "fixed" || payers[0].kind === "floating") && payers[0].id && !is(/\b(rates?|pay\w*|yield|price|best)\b/)) return t("risk", { side: "buy" });
  if (is(/\b(why|kenapa|mengapa)\b/) && is(/\b(high|higher|so much|more|tinggi|banyak)\b/) && payers.some((x) => x.id) && !is(/\bwhy not\b/)) return t("risk", { side: "buy" });
  if (is(/\b(is|are|adakah)\b.*\b(good|worth it|any good|decent|bagus|berbaloi)$/) && (named.length || payers.length) && !is(/\b(or|vs|than|better|atau)\b/)) return named.length ? t("trade", { things: named, side: "buy" }) : t("risk", { side: "buy" });
  if (is(/\b(safest|less risky|least risky|low(est|er)? risk|no risk|risk ?free|without (any )?risk|paling selamat|(lebih|lagi) selamat|kurang risiko)\b/) && idle && !is(/\b(wallets?|phrase|password|keys?|dompet)\b/)) return t("risk", { safer: true, things: [] });
  if (is(/\b(should|can|is it|worth|patut|perlu|boleh)\b.*\b(borrow\w*|loan|leverage|loop\w*|multiply|pinjam)\b/) && !is(/\bhow (do|can|to|much)\b|\bmacam ?mana\b|\bberapa\b/)) return t("borrow");
  if (is(/\bwhy\b.*\b(pick\w*|recommend\w*|chose|choose|chosen)\b|\bkenapa\b.*\b(pilih\w*|cadang\w*)\b/) && !is(/\bbulan\b.*\b(name|called)\b/)) return t("why", { which });
  if (is(/\bwhy not\b.*\b(high\w*|more|better|bigger|other)\b|\bwhy (isn't|aren't)\b.*\bhigh\w*\b/) || (is(/\b(highest|most|top|biggest|maximum|max|paling (tinggi|banyak)|tertinggi)\b/) && is(RATE) && !is(/\bvaults?\b/))) return t("highest", { which, coin: money.coin ?? things.find((x) => x.kind === "dollar" || x.kind === "save")?.id as "USDT" | undefined });
  if (is(/\bwhich vaults?\b|\bvaults\b.*\b(better|best|pick|choose|compare|pays?|highest|difference|are there|have)\b|\b(best|better|highest|compare|all|what|your|how many) (the )?vaults?\b|\bpeti mana\b|\b(vaults?|peti) (yang )?(mana|apa)\b/) && things.filter((x) => x.kind === "vault").length < 2) return t("vaults", { things: [] });
  if (is(/\bwhich (fund|bond)s?\b|\b(best|better|recommend\w*|compare|pick|choose)\b.*\b(funds?|bonds?)\b|\bdana mana\b|\b(difference|differences|beza)\b.*\b(funds|dana)\b|\bfunds?\b.*\b(better|best|compare)\b/) && !payers.some((x) => x.kind !== "fund")) return t("funds");

  if (is(/\b(good|right|best|bad) time to (invest|start|put money)\b|\bhow (do|can|should) i (start|begin) (investing|to invest|saving)\b|\bi('m| am) (new|a beginner) (to|at) (investing|crypto|this)\b.*\b(start|do|begin)\b|\bwhat (should|can|do) i invest in\b|\bnak mula (melabur|labur)\b|\bmacam ?mana nak (melabur|labur)\b/) && !named.length && !payers.length) return t("start");

  if (is(/\b(which|what|best|top|good|mana|apa)\b.*\b(coins?|crypto\w*|tokens?|stocks?|shares?|syiling|saham)\b.*\b(buy|invest\w*|hold|beli|labur)\b|\b(what|apa) (should|can|do|could|patut|boleh) (i|we|saya) (buy|beli)\b|\b(best|top|terbaik) (coin|crypto\w*|token|stock|saham|syiling)s?\b|\b(syiling|saham) (apa|mana|terbaik)\b/) && idle) return t("market", { side: "buy", things: is(/\b(stocks?|shares?|saham)\b/) ? ["NVDA", "AAPL", "MSFT", "TSLA", "SPY"].map((id): Thing => ({ kind: "price", id })) : [] });
  // "I have 1,000 dollars, where should I put it?" is about money, not about which coin to buy.
  if (!!money.amount && idle && is(/\b(have|got|saved|ada|simpan)\b/) && is(/\b(what|where|how|apa|mana|macam ?mana)\b/) && is(/\b(should|can|could|do|put|invest\w*|start|buat|patut|letak|labur|nak)\b/)) return t("yield", { which });
  // Why a price moved. The answer is honest about not reading the news.
  if (named.length && (is(/\b(news|berita)\b|\bwhat happened (to|with)\b|\bapa jadi\b/) || (is(/\b(why|kenapa|mengapa|how come)\b/) && is(/\b(fall\w*|fell|drop\w*|down|crash\w*|dump\w*|ris(e|es|ing)|rose|up|pump\w*|jump\w*|mov\w*|low|high|red|green|turun|jatuh|naik|rendah|tinggi)\b/)))) return t("trade", { things: named, side: "why" });

  // "Saving for three months, which is good?"
  if ((span.days || money.amount) && idle && is(/\b(mana|which|where)\b/) && is(/\b(simpan|letak|labur|save|put|park|keep|invest)\b/) && is(/\b(good|better|best|bagus|baik|elok|sesuai|should|patut)\b/)) return t("yield", { which });
  if (idle && is(/\bwhat (do|would|did) you (recommend|suggest|do|pick|choose|buy)\b|\bwhich( one)? (do|would) you (pick|choose|recommend|suggest|buy)\b|\b(any|your) (recommendations?|suggestions?)\b|\bapa (cadangan|pilihan) (awak|kamu|anda|bulan)\b/)) return t("yield", { which });
  const wants = TRADE.some((r) => r.test(s)), will = is(WILL);
  const side = will && !wants ? "will" as const : new RegExp(`\\b(${SELL})\\b`).test(s) && !new RegExp(`\\b(${BUY})\\b.*\\b(${SELL})\\b`).test(s) ? "sell" as const : "buy" as const;
  const pair = is(/\b(or|vs|versus|compare\w*|better|difference|than|against|atau|dengan|banding\w*|beza)\b/);
  const saving = things.length === 2 && things.some((x) => x.kind === "vault") && things.some((x) => x.kind === "save" || x.kind === "fund") && !is(RATE) && !is(/\b(better|more|best)\b/);
  if (pair && things.length >= 2 && !saving && !(payers.length === 2 && which === undefined && payers.every((x) => !x.id))) return t("compare", { side: wants ? side : undefined });
  if ((money.amount || all || is(/\bhow much (would|will|can|could|do|does)\b/)) && (all || span.days || is(/\b(if|how much|what|would|will|could|kalau|jika|berapa)\b/)) && is(/\b(if|put\w*|invest\w*|deposit\w*|leave|left|lend|save|grow|become|earn\w*|make|get|return\w*|after|for|kalau|jika|letak|labur\w*|simpan|dapat|jadi)\b/) && (payers.length || named.length || span.days || is(RATE) || is(/\b(put|invest|deposit|kalau|letak|labur)\b/)) && !is(/\bfees?\b|\byuran\b|\bcost\b/) && !(wants && named.length && !span.days)) return t("whatif");
  if (is(RISK) && (payers.length || named.length) && !is(/\bmy (money|wallet|account)\b/)) return t("risk", { safer: is(/\bsafe(r|st)\b/) });
  // "All in on fixed?" and "sell now or wait?" leave most of the question out.
  if (all && payers.length && s.split(" ").length < 8) return t("whatif");
  if (wants || will) {
    if (named.length) return t("trade", { things: named, side });
    if (payers.length) return t("risk", { side: "buy" });
    if (things.length) return t("trade", { side });
    const other = /\b(?:buy|sell|hold|on|in|beli|jual)\s+(?:some |more |my |the )?\$?([A-Z][A-Za-z0-9]{1,11})\b/.exec(q)?.[1];
    if (other) return t("trade", { side, unknown: other });
    if (is(new RegExp(`^(so |ok |but )?(should|shall|when should|patut\\w*|bila patut) (i|we|saya) ?(${BUY}|${SELL})?( now| today| sekarang)?$|\\b(should|patut) (i|saya) (${BUY}|${SELL})( (or|atau) (${BUY}|${SELL}))?( now| it| something| anything| crypto| coins?| stocks?| more| sekarang| lagi)*$`)) || (wants && s.split(" ").length < 8 && !is(/\bstop ?loss/) && is(/\b(wait|tunggu|loss\w*|profits?|rugi|untung|hold|now|sekarang)\b/))) return t("trade", { side });
  }
  if (is(/\bfixed (or|vs|versus|and|against) floating\b|\bfloating (or|vs|versus|and|against) fixed\b|\btetap (atau|dan|lawan) terapung\b|\b(difference|compare|beza|banding\w*)\b.*\b(fixed|floating|tetap|terapung)\b.*\b(fixed|floating|tetap|terapung)\b/) || (is(/\b(which|what|where|best|better|good|recommend\w*|suggest\w*|pick\w*|mana|terbaik|bagus|cadang\w*|compare)\b/) && is(RATE) && !named.length && !is(/\bwhat (is|are|does) (an? |the )?(\w+ )?(yields?|rates?|interest|apy|apr|returns?)\b( mean)?$/)) || is(/\bwhere (should|do|can|could) i (put|park|keep|save|invest)\b|\bwhat (should|can|could) i do with (my |this |\$?\d)|\bmana (lebih|lagi) (baik|bagus)\b/)) return t("yield", { which, free: is(/\b(no|without|any) lock\w*|\bunlocked\b|\bflexible\b|\bany ?time\b|\bwhenever\b|\bleave early\b|\bbila-bila\b|\btanpa (kunci|had)\b/) });
  if (is(/\bhow('s| is| are) (the |crypto |stock )?markets?\b|\bmarkets? (today|now|update|summary)\b|\bwhat('s| is) (happening|moving|up) (in|with) (the )?(crypto|markets?)\b|\bpasaran (hari ini|sekarang|macam ?mana)\b|\b(macam ?mana|camne|apa khabar) (dengan )?(market|pasaran|harga)\b|\bhow is crypto\b/)) return t("market");
  const alone = named.length === 1 && !thingsIn(q, f).rest.replace(/[^\p{L}\p{N}]/gu, "");
  if (named.length && (alone || is(/\b(prices?|worth|value|cost|harga|nilai|how much|berapa|doing|today|performance|performing|trend\w*|macam ?mana|hari ini|sekarang)\b/)) && !is(/\b(gas|fees?|yuran|have|own|hold|ada)\b/)) return t("price", { things: named });
  return null;
}

/** Bulan's sums for one amount and one time, on live rates, with the reasons and what could go wrong. The same rules for everybody. */
function fits(t: Topic, f: Facts): Reply {
  const { ms } = t, said = t.fit ?? { side: "conv", leave: "any", care: "steady" }, myr = t.cur === "RM" ? f.fx?.rates.MYR : undefined, typed = t.amount ?? 1000;
  if (t.cur === "RM" && !myr) return { text: NOT_IN(ms ? "kadar ringgit" : "the ringgit rate", ms), links: [] };
  const ask: Ask = { amount: Math.round((myr ? typed / myr : typed) * 100) / 100, days: t.days ?? 365, ...said }, open = { label: ms ? "Buka What fits" : "Change the answers", href: `/app/both/fit#${[ask.amount, ask.days, ask.side, ask.leave, ask.care].join("-")}` }, time = span(ask.days, ms), sum = `${cash(ask.amount)} USDT`;
  if (ask.side === "shariah") {
    const u = f.units?.["shariah-income"];
    return { text: ms ? `Di bahagian Shariah ada satu dana di sini: **Shariah Income Fund**.${u ? ` Satu unit berharga ${u.price.toFixed(4)} USDT.` : ""}\nDana tidak membayar kadar yang tetap, jadi tiada kiraan yang jujur untuk ${sum} dalam ${time}. Anda untung bila harga unitnya naik, dan rugi bila ia turun. Di testnet ia dana demo.` : `On the Shariah side there’s one fund here: the **Shariah Income Fund**.${u ? ` One unit costs ${u.price.toFixed(4)} USDT.` : ""}\nA fund doesn’t pay a set rate, so there’s no honest sum to make for ${sum} over ${time}. You gain when its unit price rises, and lose when it falls. On testnet it’s a demo.`,
      links: [{ label: ms ? "Buka dana" : "Open the fund", href: "/app/funds/shariah-income" }], next: ms ? ["Adakah Bitcoin halal?", "Apa itu dana Shariah?"] : ["Is Bitcoin halal?", "What does the Shariah fund hold?"] };
  }
  const a = fitFor(ask, f, f.bills), b = a.best, plain = beside(ask, f.bills);
  if (!b) return { text: f.rates || f.picks ? (ms ? "Tiada yang memenuhi semuanya buat masa ini. Tukar satu jawapan dan saya kira semula." : "Nothing fits all of that right now. Change one answer and I’ll run it again.") : NOT_IN(ms ? "kadar" : "the rates", ms), links: [open] };
  const others = a.others.slice(0, 2), how = [t.amount ? null : ms ? "jumlah 1,000 USDT" : "an amount of 1,000 USDT", t.days ? null : ms ? "setahun" : "one year", ask.leave === "any" ? (ms ? "wang yang mungkin anda perlukan pada bila-bila masa" : "money you may need any day") : ms ? "wang yang boleh menunggu" : "money that can wait", ask.care === "steady" ? (ms ? "hasil yang stabil" : "keeping it steady") : ms ? "hasil lebih tinggi dengan risiko lebih tinggi" : "earning more, with more risk"];
  return {
    text: ms
      ? `**Paling hampir dengan apa yang anda kata: ${b.name}.** ${sum} selama ${time} akan menambah kira-kira **${cash(b.earns)} USDT**, pada ${fmtPct(b.rate)} setahun.\n${bullets([...others.map((x) => `**${x.name}:** +${cash(x.earns)}`), plain && `**Bil kerajaan AS:** kira-kira +${cash(plain.earns)}, tetapi pengurusnya menentukan siapa boleh membeli`])}\nSaya kira untuk ${list(how, "dan")}. Kadar berubah setiap hari. Ini kiraan, bukan nasihat, dan kami bukan penasihat berlesen.`
      : `**Closest to what you said: ${b.name}.** ${sum} for ${time} would add about **${cash(b.earns)} USDT**, at ${fmtPct(b.rate)} a year.\n${bullets([`**Why:** ${b.why.slice(0, 2).map((w, i) => (i ? w[0].toLowerCase() + w.slice(1) : w)).join(", and ")}`, `**What could go wrong:** ${b.wrong}`, ...others.map((x) => `**${x.name}:** +${cash(x.earns)}. ${whyNot(x, b)}`), plain && `**US government bills:** about +${cash(plain.earns)}, but each manager decides who may buy`])}\nI counted on ${list(how)}. Rates move every day. This is a sum, not advice, and we aren’t a licensed adviser.`,
    links: [open, b.link.href.startsWith("/") ? b.link : YIELD], next: ms ? ["Mana lebih selamat?", "Bagaimana kalau kadar turun?"] : [ask.leave === "any" ? `What fits ${cash(typed)} for ${time} if I can wait?` : "Which one is safer?", "What if rates drop?", "What fits me on the Shariah side?"],
  };
}

/** What the funds of government bills pay today, highest first, and who may buy them. */
function billsNow(t: Topic, f: Facts): Reply {
  const { ms } = t, rows = TREASURIES.flatMap((x) => { const r = rateOfFund(x, f.bills); return r ? [{ x, r }] : []; }).sort((a, b) => b.r.rate - a.r.rate), links = [{ label: ms ? "Bandingkan" : "Compare them", href: "/app/markets#treasuries" }];
  if (!rows.length) return { text: NOT_IN(ms ? "kadar" : "the rates", ms), links };
  const [top] = rows, home = { us: ms ? "AS" : "US", uk: "UK", eu: ms ? "Eropah" : "Europe" } as const;
  return {
    text: ms
      ? `**${top.x.by} ${top.x.symbol} membayar paling tinggi hari ini: ${fmtPct(top.r.rate)} setahun.**\n${bullets(rows.map(({ x, r }) => `**${x.symbol}, ${home[x.home]}:** ${fmtPct(r.rate)}, di ${x.chains.map((c) => c.chain).join(", ")}`))}\nPengurus setiap dana menentukan siapa boleh membeli, dan kebanyakannya hanya untuk pelabur besar. Anda belum boleh membelinya di Bulan. Kadar daripada DefiLlama, dan berubah setiap hari.`
      : `**${top.x.by} ${top.x.symbol} pays the most today: ${fmtPct(top.r.rate)} a year.** ${top.x.who} may buy it.\n${bullets(rows.map(({ x, r }) => `**${x.symbol}, ${home[x.home]}:** ${fmtPct(r.rate)}, on ${x.chains.map((c) => c.chain).join(" and ")}`))}\nEach fund’s manager decides who may buy, and most are only for large investors. You can’t buy them in Bulan yet. The rates come from DefiLlama, and move every day.`,
    links, next: ms ? ["Apa yang sesuai untuk 5,000 selama setahun?"] : ["What fits 5,000 for one year?", "Can I buy USDY from Malaysia?"],
  };
}
/** "And for 6 months?", "what about BNB?", "why?": a reply that only makes sense beside the last question. */
export function follow(q: string, last: Topic | null, f: Facts): Topic | null {
  const s = tidy(q);
  if (!last || !s || s.split(" ").length > 9) return null;
  const ms = last.ms && (isMalay(q) || s.split(" ").length < 3), base = { ...last, ms };
  if (/^(but |and |ok |so )?(why|why is that|how come|kenapa|mengapa)$/.test(s)) return ["yield", "whatif", "split", "lockin", "highest", "fit"].includes(last.skill) ? { ...base, skill: "why" } : last.things.length ? { ...base, skill: "risk" } : null;
  if (/^(so |and |ok )?(which( one)?( is)?|what('s| is)|mana) (the )?(safer|safest|less risky|lower risk|(lebih|lagi) selamat)( one)?$/.test(s)) return { ...base, skill: "risk", safer: true };
  if (/^(so |and |ok )?(what (could|can|might) go wrong|(what are )?the risks?|risks?|is (it|that|this) safe|apa risikonya?|selamat (ke|tak))$/.test(s)) return { ...base, skill: "risk", safer: false };
  if (/^(so |and |ok )?(which( one)?( is| pays)?|what('s| is)|mana) (the )?(better|best|more|(lebih|lagi) (baik|bagus))( one)?$/.test(s)) return last.things.length > 1 ? { ...base, skill: "compare" } : { ...base, skill: "yield" };
  if (last.skill === "trade" || last.skill === "price" || last.skill === "amount" || last.skill === "dip") { const m = /^(and |or |should i |patut saya )*(buy|sell|beli|jual)( it| now| then| pula)*$/.exec(s); if (m) return { ...base, skill: "trade", side: /sell|jual/.test(m[2]) ? "sell" : "buy" }; }
  const bare = s.replace(/^(?:and |or |so |ok |then |but |what about |how about |dan |kalau )+/, "");
  // "And in rupiah?" keeps the amount they asked about.
  const money2 = last.skill === "swap" && last.swap ? curAlone(s) : null;
  if (money2) return { ...base, swap: { ...last.swap!, cur: money2 } };
  // "And 0.5 ETH?" or "and 5 grams?" after what some of a coin is worth.
  if (last.skill === "amount" && /\d/.test(bare)) { const again = understand(`how much is ${bare}${last.grams && !/\b(gold|emas)\b/.test(bare) ? " of gold" : ""}${last.cur === "RM" ? " in ringgit" : ""}`, f); if (again?.skill === "amount") return { ...again, ms }; }
  // "And the USDC one?" after one vault's rate.
  if (last.skill === "rate") { const m = /^(?:the |dengan |yang )?(usdt|stablecoin|usdc|btc|bitcoin|bnb|sol|solana)(?: one| vault| peti)*$/.exec(bare); if (m) return { ...base, things: [{ kind: "vault", id: ({ usdt: "USDT", stablecoin: "USDT", usdc: "USDC", btc: "BTC", bitcoin: "BTC", bnb: "BNB", sol: "SOL", solana: "SOL" } as const)[m[1] as "usdt"] }] }; }
  // "And in 10 years?" or "at 5%?" after a savings sum.
  const x = last.sum;
  if (last.skill === "maths" && x && x.kind !== "plain" && x.kind !== "share") {
    const p = pctIn(q), days = daysIn(q.replace(/\d+(?:\.\d+)?\s?(?:%|percent|per cent|peratus)/gi, " ")), sum = amountIn(days.rest), months = days.days ? Math.max(1, Math.round(days.days / (365 / 12))) : null;
    const rest = tidy(sum.rest).replace(/\b(and|or|so|ok|then|but|what|about|how|if|for|in|at|with|a|month|only|just|say|i|save|put|rate|instead|kalau|pada|dalam|sebulan|simpan|dan)\b/g, "").replace(/[^\p{L}\p{N}]/gu, "");
    if (!rest && (p !== null || months || sum.amount)) {
      const rate = p !== null && { pct: p }, next: Sum | null = x.kind === "goal" ? { ...x, ...rate, ...(months && { months }), ...(sum.amount && { amount: sum.amount }) } : x.kind === "plan" ? { ...x, ...rate, ...(months && { months }), ...(sum.amount && { each: sum.amount }) } : x.kind === "grow" ? { ...x, ...rate, ...(days.days && { days: days.days }), ...(sum.amount && { amount: sum.amount }) } : x.kind === "reach" ? { ...x, ...rate, ...(sum.amount && { each: [sum.amount] }) } : x.kind === "need" ? { ...x, ...rate, ...(sum.amount && { month: sum.amount }) } : p !== null ? { kind: "double", pct: p } : null;
      if (next) return { ...base, sum: next };
    }
  }
  const span = daysIn(q), money = amountIn(span.rest), named = thingsIn(money.rest, f);
  const left = tidy(named.rest).replace(/\b(and|or|so|ok|then|but|what|about|how|if|for|in|into|with|on|instead|the|a|an|of|it|just|only|maybe|say|kalau|macam|mana|dengan|pula|untuk|dalam|bagaimana|i|put|coin|coins|stock)\b/g, "").replace(/[^\p{L}\p{N}]/gu, "");
  const all = ALL.test(s);
  if (left && !(all && !left.replace(/everything|all|my|money|semua/g, ""))) return null;
  if (!span.days && !money.amount && !named.things.length && !all) return null;
  if (last.skill === "swap" && last.swap) { const coin = named.things.filter((x) => x.kind === "price").slice(0, 1); return money.amount || coin.length ? { ...base, things: coin.length ? coin : last.things, swap: { ...last.swap, amount: money.amount ?? 1 } } : null; }
  // "BTC or ETH?" after a question about gold is a new pair, not one more question about gold.
  if (named.things.length > 1 && /\b(or|vs|versus|and|atau|dan)\b/.test(s)) return { skill: "compare", things: named.things, ms };
  const more = !!(money.amount || span.days);
  const skill = last.skill === "fit" && more && !named.things.length ? "fit" : last.skill === "split" && more && !named.things.length ? "split" : (last.skill === "risk" || last.skill === "compare") && more && last.things.some(earns) ? "whatif" : last.skill === "price" || last.skill === "trade" || last.skill === "risk" || last.skill === "compare" || last.skill === "whatif" || last.skill === "zakat" ? last.skill : span.days || money.amount || all ? "whatif" : null;
  if (!skill) return null;
  const { amount: _, all: __, ...kept } = base, fresh = money.amount || all;
  const things = named.things.length ? (skill === "compare" && named.things.length === 1 ? [last.things[0], named.things[0]].filter(Boolean) : named.things) : last.things;
  return { ...(fresh ? kept : base), skill: skill === "trade" && !things.some((x) => x.kind === "price" || x.kind === "dollar") ? "risk" : skill, things, unknown: undefined, ...(money.amount && { amount: money.amount, ...(money.cur && { cur: money.cur }) }), ...(all && { all }), ...(span.days && { days: span.days }) };
}
/** The prices a topic needs, which are fetched only then. */
export const pricesFor = (t: Topic): string[] => [...new Set([...t.things.flatMap((x) => (x.kind === "price" ? [x.id] : [])), ...(t.skill === "market" || t.skill === "dip" ? ["BTC", "ETH", "BNB", "SOL", "GOLD"] : t.skill === "start" ? ["BTC"] : t.skill === "zakat" ? ["GOLD"] : [])])].slice(0, 5);
/** Whether it needs the dollar in local money. */
/** Whether an answer uses this week's rates. A plain sum, a price or an exchange rate doesn't, so it needn't wait for them. */
export const needsRates = (t: Topic) => (t.skill === "maths" ? t.sum!.kind !== "plain" && t.sum!.kind !== "share" : !["trade", "price", "swap", "zakat", "dip", "unit", "amount"].includes(t.skill));
export const needsFx = (t: Topic) => (t.skill === "amount" && (t.ms || !!t.grams || t.cur === "RM")) || (t.skill === "price" && t.things.some((x) => x.id === "GOLD")) || t.skill === "swap" || t.skill === "zakat" || t.cur === "RM";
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
const FROM: [RegExp, string, string, string, string][] = [
  [/\breusde\b/i, "It takes the first losses of a reinsurance fund, in return for more income.", "One bad year for insurers can eat into it.", "Ia menanggung kerugian pertama sebuah dana insurans semula, sebagai balasan untuk hasil lebih tinggi.", "Satu tahun buruk bagi syarikat insurans boleh mengurangkannya."],
  [/\breusd\b|re\.xyz/i, "The income comes from reinsurance, the cover that insurance companies buy for themselves, and from dollars kept at work.", "A very bad year for insurers could reach holders.", "Hasilnya daripada insurans semula, iaitu perlindungan yang dibeli oleh syarikat insurans sendiri, dan daripada simpanan dolar.", "Tahun yang sangat buruk bagi syarikat insurans boleh menjejaskan pemegangnya."],
  [/maple|syrup/i, "It’s interest from loans to trading firms and other companies, which put up more than they borrow.", "If a borrower fails and what they put up isn’t enough, lenders share the loss.", "Ia faedah daripada pinjaman kepada syarikat dagangan dan syarikat lain, yang mencagarkan lebih daripada yang dipinjam.", "Jika peminjam gagal dan cagarannya tidak cukup, pemberi pinjaman berkongsi kerugian."],
  [/ethena|usde\b/i, "The income comes from payments between futures traders, and from staking.", "In a falling market that income can shrink to nothing.", "Hasilnya daripada bayaran antara pedagang niaga hadapan, dan daripada staking.", "Bila pasaran jatuh, hasil itu boleh hilang."],
  [/usd\.ai|usdai/i, "It’s interest on US Treasury bills, and on loans backed by AI computer chips.", "Those loans can’t be sold quickly, so leaving can take weeks.", "Ia faedah daripada bil perbendaharaan AS, dan pinjaman bercagarkan cip komputer AI.", "Pinjaman itu tidak boleh dijual dengan cepat, jadi keluar boleh mengambil masa berminggu-minggu."],
  [/\bsky\b|susds/i, "Sky pays it from loans and US Treasury bills, at a rate its own voters set.", "They can cut the rate any day.", "Sky membayarnya daripada pinjaman dan bil perbendaharaan AS, pada kadar yang ditetapkan oleh pengundinya.", "Mereka boleh memotong kadar itu bila-bila masa."],
  [/pareto|falconx/i, "It’s interest on loans to one trading company.", "If that company fails, so does the loan.", "Ia faedah daripada pinjaman kepada satu syarikat dagangan.", "Jika syarikat itu gagal, pinjaman itu juga gagal."],
  [/aave|compound|fluid|venus|lista|morpho|sparklend/i, "It’s interest paid by people who borrow against other coins.", "If prices crash faster than those loans can be closed, lenders can lose.", "Ia faedah yang dibayar oleh orang yang meminjam dengan mencagarkan syiling lain.", "Jika harga jatuh lebih cepat daripada pinjaman itu boleh ditutup, pemberi pinjaman boleh rugi."],
];
type Payer = { name: string; rate: number; week: Week | null; now: number | null; ends: string | null; left: number | null; money: number | null; from: string | null; wrong: string[]; leave: string; /** The same three in Malay. */ ms: string; link: { label: string; href: string } };
const YIELD = { label: "Open Yield", href: "/app/yield" };
/** Everything we know about one thing that pays a rate. Null when its figures aren't in, or when it doesn't have a rate. */
export function payer(t: Thing, f: Facts): Payer | null {
  if (t.kind === "vault" || t.kind === "save") {
    const v = vaultBy(t.id)!, r = f.rates?.[t.id], rate = t.kind === "vault" ? (r?.week?.avg ?? r?.now) : r?.now;
    if (rate === null || rate === undefined) return null;
    return { name: t.kind === "vault" ? v.name : `${t.id} saved on Venus`, rate, week: r!.week, now: r!.now, ends: null, left: null, money: null, from: t.kind === "vault" && t.id === "USDT" ? "It pays the rate that USDT earns on Venus, which comes from people who borrow there. On testnet our team pays it in test USDT, and the vault doesn’t lend yet." : `It’s interest from people who borrow ${v.sym} on Venus.`, wrong: [t.kind === "vault" ? "The vault’s code hasn’t been checked by an outside company yet." : "It also backs any loan you take, so it can be sold if the loan passes its limit.", v.dollar ? "Venus could fail, or the coin could slip below a dollar." : `Venus could fail, and ${v.sym} itself rises and falls.`], leave: "You can take it out at once, with no fee.", ms: `${t.kind === "vault" && t.id === "USDT" ? "Ia membayar kadar USDT di Venus, yang datang daripada orang yang meminjam di situ. Di testnet, pasukan kami membayarnya dalam test USDT, dan peti ini belum memberi pinjaman." : `Ia faedah daripada orang yang meminjam ${v.sym} di Venus.`} ${t.kind === "vault" ? "Kod peti ini belum diperiksa oleh syarikat luar." : "Ia juga mencagarkan pinjaman anda, jadi ia boleh dijual jika pinjaman melebihi had."} ${v.dollar ? "Venus boleh gagal, atau syiling itu boleh jatuh bawah satu dolar." : `Venus boleh gagal, dan ${v.sym} sendiri naik dan turun.`} Anda boleh keluarkannya serta-merta, tanpa caj.`, link: { label: t.kind === "vault" ? "Open Vaults" : "Open Lend and borrow", href: t.kind === "vault" ? "/app/vault" : "/app/lend" } };
  }
  if (t.kind === "fixed") {
    const p = f.picks?.fixed.best, m = t.id ? f.fixed?.find((x) => x.id === t.id) ?? (p?.of.id === t.id ? p.of : undefined) : p?.of;
    if (!m) return null;
    const why = FROM.find(([r]) => r.test(`${m.name} ${m.by}`));
    return { name: `${m.name}, fixed`, rate: m.fixed, week: p?.of.id === m.id ? p.week : null, now: m.fixed, ends: m.ends, left: m.days, money: m.liquidity, from: why?.[1] ?? null, wrong: [why?.[2] ?? `The rate is set, but ${m.by || "the company behind the coin"} can still fail.`], leave: `To get the full rate you stay until ${day(m.ends)}. Leaving earlier means that day’s price.`, ms: `${why ? `${why[3]} ${why[4]}` : `Kadarnya tetap, tetapi ${m.by || "syarikat di belakang syiling itu"} masih boleh gagal.`} Untuk kadar penuh, anda kekal sehingga ${day(m.ends)}. Keluar awal bermakna harga pada hari itu.`, link: YIELD };
  }
  if (t.kind === "floating") {
    const p = f.picks?.floating.best, x = t.id ? f.floating?.find((y) => y.id === t.id) ?? (p?.of.id === t.id ? p.of : undefined) : p?.of;
    if (!x) return null;
    const week = p?.of.id === x.id ? p.week : f.picks?.floating.deep?.of.id === x.id ? f.picks.floating.deep.week : null, wait = waitOf(x.note), why = FROM.find(([r]) => r.test(`${x.where} ${x.symbol} ${x.note}`));
    return { name: `${x.where} ${x.symbol}`, rate: week?.avg ?? x.rate, week, now: x.rate, ends: null, left: null, money: x.money, from: why?.[1] ?? null, wrong: [why?.[2] ?? `${x.where} can still fail, whatever the rate says.`, ...(x.rewards > x.rate * 0.2 ? ["Part of the rate is paid in reward coins, which can lose value or stop."] : [])], leave: wait ? `Leaving can take up to ${wait} days.` : "The rate can change any day, and no waiting time is listed.", ms: `${why ? `${why[3]} ${why[4]}` : `${x.where} masih boleh gagal, walau apa pun kadarnya.`} ${wait ? `Keluar boleh mengambil masa sehingga ${wait} hari.` : "Kadarnya boleh berubah bila-bila masa."}`, link: YIELD };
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
  const past = t.side === "will" || t.side === "why", head = t.side === "why" ? (ms ? "Saya tidak membaca berita, jadi saya tak boleh kata kenapa. Inilah yang berlaku pada harganya:" : "I don’t read the news, so I can’t say why. This is what the price did:") : t.side === "will" ? (ms ? "Tiada siapa tahu ke mana harga akan pergi, jadi saya tak akan teka. Ini yang sudah berlaku:" : "Nobody knows where a price goes next, so I won’t guess. This is what it has done:") : ms ? "Itu keputusan anda, kerana tiada siapa tahu ke mana harga akan pergi. Fakta ini boleh membantu:" : "That one is your call, because nobody knows where a price goes next. These facts help:";
  const to = t.side === "will" && t.amount && !t.cur?.startsWith("RM") && t.amount > m.price * 0.02 && t.amount < m.price * 200 && Math.abs(t.amount / m.price - 1) > 0.01 ? (t.amount / m.price - 1) * 100 : null;
  const facts = bullets([now(m, ms), to !== null && (ms ? `Untuk sampai ke ${price(t.amount!)}, ia perlu ${to > 0 ? "naik" : "turun"} ${Math.abs(to).toFixed(0)}%.` : `To reach ${price(t.amount!)} it would have to ${to > 0 ? "rise" : "fall"} ${Math.abs(to).toFixed(0)}%.`), range(m, ms), worst(m, to === null ? amount : 1000, cur, ms)]);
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
  return { text: (past ? text.slice(0, 2) : text).join("\n") + (p.stock ? (ms ? "\nAnda belum boleh beli saham di sini, tetapi cartanya sudah dibuka." : "\nYou can’t buy shares here yet, but the chart is open.") : ""), links: linkOf(p), next: ms ? [t.side === "sell" ? `Patut saya beli ${called(p, ms).replace("Emas", "emas")}?` : `Patut saya jual ${called(p, ms).replace("Emas", "emas")}?`, "Yield mana lebih baik minggu ini?"] : [t.side === "sell" ? `Should I buy ${p.name}?` : `Should I sell ${p.name}?`, p.id === "GOLD" ? "Gold or Bitcoin?" : `${p.name} or gold?`, "Which yield is better this week?"] };
}
function prices(t: Topic, f: Facts): Reply {
  const { ms } = t, x = t.things.filter((y) => y.kind === "price").slice(0, 3), first = PRICED.find((p) => p.id === x[0].id)!, got = x.flatMap((y) => f.moves?.[y.id] ?? []);
  if (!got.length) return { text: NOT_IN(ms ? `harga ${first.name}` : `${first.name}’s price`, ms), links: linkOf(first) };
  const gold = got.find((m) => m.id === "GOLD"), gram = gold && gold.price / OUNCE, rm = f.fx?.rates.MYR, weigh = gram ? `\n${ms ? "Harga itu bagi satu auns. Segram" : "That’s for one ounce. A gram"} ${ms ? "kira-kira" : "is about"} ${price(gram)}${rm ? `${ms ? ", atau" : ", or"} ${inCur(gram * rm, "MYR")}` : ""}.` : "";
  return { text: got.length === 1 ? `${now(got[0], ms)}\n${range(got[0], ms)}${weigh}` : bullets(got.map((m) => now(m, ms))), links: linkOf(first), next: ms ? [`Patut saya beli ${called(first, ms).replace("Emas", "emas")}?`, `Patut saya jual ${called(first, ms).replace("Emas", "emas")}?`] : [`Should I buy ${first.name}?`, `Should I sell ${first.name}?`, "How is the market today?"] };
}
function market(t: Topic, f: Facts): Reply {
  const { ms } = t, got = pricesFor(t).flatMap((id) => f.moves?.[id] ?? []), a = payer({ kind: "fixed", id: "" }, f), b = payer({ kind: "floating", id: "" }, f);
  if (!got.length) return { text: NOT_IN(ms ? "harga pasaran" : "the market’s prices", ms), links: [] };
  return { text: `${t.side ? (ms ? "Saya tidak memilih untuk sesiapa, kerana tiada siapa tahu yang mana akan naik. Beginilah pergerakan yang besar:" : "I don’t pick one for anybody, because nobody knows which will rise. This is how some big ones have moved:") : ms ? "Harga sekarang, dan perubahannya:" : "Prices now, and how far they moved:"}\n${bullets(got.map((m) => `**${called(m, ms)}** ${price(m.price)}, ${change(m.d1, ms)} ${ms ? "sehari" : "in a day"}, ${change(m.d7, ms)} ${ms ? "seminggu" : "in a week"}`))}${a && b ? `\n${ms ? "Kadar dolar yang stabil minggu ini" : "Steady dollar rates this week"}: ${fmtPct(a.rate)} ${ms ? "tetap" : "fixed"}, ${fmtPct(b.rate)} ${ms ? "terapung" : "floating"}.` : ""}\n${ms ? "Saya tidak membaca berita, jadi saya tak boleh kata kenapa harga bergerak." : "I don’t read the news, so I can’t say why prices moved."}`, links: [{ label: "Open Stocks", href: "/app/stocks" }, YIELD], next: ms ? ["Yield mana lebih baik minggu ini?", "Patut saya beli Bitcoin?"] : ["Which yield is better this week?", "Should I buy Bitcoin?", "Bitcoin or gold?"] };
}

/** What a payer turns an amount into. A fixed one stops at its end date. */
const grown = (p: Payer, amount: number, days: number) => atRate(amount, p.rate, p.left !== null ? p.left > days ? p.left : Math.min(p.left, days) : days)!;
function yields(t: Topic, f: Facts): Reply {
  const { ms } = t, a = payer({ kind: "fixed", id: "" }, f), b = payer({ kind: "floating", id: "" }, f), v = payer(vaultFor(t), f), says = versus(f.picks ?? null);
  if (!a && !b && !v) return { text: NOT_IN(ms ? "kadar" : "the rates", ms), links: [YIELD] };
  const amount = t.amount, cur = t.cur ?? "", worth = (p: Payer) => (amount ? (ms ? ` ${cash(amount, cur)} jadi ${cash(grown(p, amount, p.left ?? 365), cur)} ${p.ends ? `pada ${day(p.ends)}` : "dalam setahun"}.` : ` ${cash(amount, cur)} becomes ${cash(grown(p, amount, p.left ?? 365), cur)} ${p.ends ? `by ${day(p.ends)}` : "in a year"}.`) : "");
  const same = a && b && f.picks?.fixed.best!.of.name.toLowerCase() === f.picks?.floating.best!.of.symbol.toLowerCase();
  const free = !!t.free && !!b, lead = free ? (ms ? "**Jika anda mahu keluar bila-bila masa, lihat yang terapung.** Kadar tetap menahan wang anda sehingga tarikh tamatnya." : "**To be free to leave, look at the floating ones.** A fixed rate holds your money until its end date.") : !says ? "" : ms ? (says.ahead === "level" ? "**Minggu ini hampir sama.**" : `**Minggu ini, kadar ${says.ahead === "fixed" ? "tetap" : "terapung"} nampak lebih baik.**`) : says.ahead === "level" ? "**It’s close this week.**" : `**This week, ${says.ahead} looks better.**`;
  const lines = [
    a && t.which !== "floating" && !free && (ms ? `**Tetap, ${fmtPct(a.rate)}:** ${a.name.split(",")[0]}. Anda tahu hasilnya dari hari pertama. Ia tamat pada ${day(a.ends!)}.${worth(a)}` : `**Fixed, ${fmtPct(a.rate)}:** ${a.name.split(",")[0]}. You know the result on day one. It ends on ${day(a.ends!)}.${worth(a)}`),
    b && t.which !== "fixed" && (ms ? `**Terapung, purata ${fmtPct(b.rate)}:** ${b.name}. Kadarnya boleh berubah bila-bila masa.${worth(b)}` : `**Floating, ${fmtPct(b.rate)} on average:** ${b.name}. It can change any day.${worth(b)}`),
    v && (ms ? `**${v.name}, purata ${fmtPct(v.rate)}:** lebih rendah, tetapi ${f.open?.includes(t.coin ?? "USDT") ? "boleh dicuba di sini hari ini" : "akan dibuka di sini"}.${worth(v)}` : `**${v.name}, ${fmtPct(v.rate)} on average:** lower, ${f.open?.includes(t.coin ?? "USDT") ? "but you can try it here today" : "and it opens here next"}.${worth(v)}`),
  ];
  const need = t.days && a?.left ? (t.days < a.left ? (ms ? `Jika anda perlukan wang itu dalam ${span(t.days, ms)}, yang tetap berlangsung lebih lama. Keluar awal bermakna harga pada hari itu.` : `If you need the money back in ${span(t.days)}, the fixed one runs longer than that. Leaving early means that day’s price.`) : ms ? `Yang tetap tamat sebelum ${span(t.days, ms)}. Selepas itu anda pilih semula.` : `The fixed one ends within ${span(t.days)}. After that you’d choose again.`) : ms ? "Pilih mengikut bila anda perlukan wang itu semula. Jika sebelum tarikh tamat, yang tetap kurang sesuai." : "Choose by when you need the money back. If that’s before the end date, the fixed one doesn’t suit.";
  return { text: [`${lead}${says && !ms && !free ? ` ${says.text}` : ""}`.trim(), bullets(lines), free ? (ms ? "Kadar terapung boleh turun pada bila-bila masa. Itulah harga kebebasan untuk keluar." : "A floating rate can drop on any day. That’s the price of being free to leave.") : need, inRinggit(t, f), same && !free && (ms ? "Minggu ini kedua-duanya bergantung pada syiling yang sama, jadi kedua-duanya boleh gagal bersama." : "This week both depend on the same coin, so they could fail together."), ms ? "Peraturannya sama untuk semua orang. Ini bukan nasihat peribadi." : "The rules are the same for everyone. This isn’t personal advice."].filter(Boolean).join("\n"), links: [YIELD, ...(v ? [v.link] : [])], next: ms ? ["Kalau saya letak 1,000 selama 6 bulan?", "Mana lebih selamat?"] : [amount ? "And for 6 months?" : "What if I put 1,000 in for 6 months?", "Which one is safer?", "Why not the highest rate?"] };
}
function why(t: Topic, f: Facts): Reply {
  const which: Thing[] = t.things.filter((x) => x.kind === "fixed" || x.kind === "floating"), all = (which.length ? which : t.which ? [{ kind: t.which, id: "" } as Thing] : [{ kind: "fixed", id: "" }, { kind: "floating", id: "" }] as Thing[]).slice(0, 2);
  const got = all.flatMap((x) => { const p = payer(x, f); return p ? [{ x, p }] : []; });
  if (!got.length) return { text: NOT_IN("this week’s picks"), links: [YIELD] };
  return { text: `${got.map(({ x, p }) => { const side = x.kind === "fixed" ? f.picks?.fixed : f.picks?.floating, isPick = side?.best && (!x.id || side.best.of.id === x.id); return `**${p.name}, ${fmtPct(p.rate)}.** ${isPick ? `${side!.passed} of ${side!.seen} passed the rules this week, and this had the highest seven-day average.` : "It isn’t a pick this week."}\n${bullets([p.money !== null && `${fmtUsdCompact(p.money)} in it`, p.week && `Its rate moved ${(p.week.hi - p.week.lo).toFixed(2)} points in seven days`, p.from, `**What could go wrong:** ${p.wrong.join(" ")} ${p.leave}`])}`; }).join("\n")}\nThe rules are the same for everyone, and nobody paid to be here.`, links: [YIELD], next: ["Why not the highest rate?", "What if I put 1,000 in for 6 months?", "What does the vault pay?"] };
}
function highest(t: Topic, f: Facts): Reply {
  const coin = t.coin, on = t.chain, fixed = !coin && t.which !== "floating", floating = t.which !== "fixed";
  const a = fixed ? [...(f.fixed ?? [])].filter((m) => m.kinds.includes("stable") && m.liquidity >= (on ? 2e5 : 1e6) && (!on || m.chain === on)).sort((x, y) => y.fixed - x.fixed).slice(0, 3) : [], b = floating ? [...(f.floating ?? [])].filter((p) => p.money >= (on ? 1e6 : 1e7) && (!on || p.chain === on) && (!coin || p.symbol.toUpperCase() === coin)).sort((x, y) => y.rate - x.rate).slice(0, 3) : [];
  if (!a.length && !b.length) return on && (f.fixed || f.floating) ? { text: `I don’t see a dollar rate on ${on} with real money behind it. The lists cover ${list([...new Set([...(f.fixed ?? []).map((m) => m.chain), ...(f.floating ?? []).map((p) => p.chain)])].slice(0, 6))}.`, links: [YIELD], next: ["Which yield is better this week?"] } : { text: NOT_IN("the rates"), links: [YIELD] };
  const pa = f.picks?.fixed.best, pb = f.picks?.floating.best, no = (x: string | null, mine: boolean) => (mine ? "**our pick**" : x ? `not picked, because ${x}` : "it passes the first checks, but its week or its history didn’t");
  if (t.ms) return { text: [a.length && `**Kadar tetap tertinggi${on ? ` di ${on}` : ""} sekarang**, dalam pasaran yang memegang lebih ${on ? "$200,000" : "$1M"}:\n${bullets(a.map((m) => `${m.name} di ${m.chain}, ${fmtPct(m.fixed)} sehingga ${day(m.ends)}${pa?.of.id === m.id ? ": **pilihan kami**" : ""}`))}`, b.length && `**Kadar terapung tertinggi${on ? ` di ${on}` : ""} sekarang**${coin ? ` untuk ${coin}` : ""}, di tempat yang memegang lebih ${on ? "$1M" : "$10M"}:\n${bullets(b.map((p) => `${p.where} ${p.symbol} di ${p.chain}, ${fmtPct(p.rate)}${pb?.of.id === p.id ? ": **pilihan kami**" : ""}`))}`, `Kadar yang jauh lebih tinggi daripada yang lain hampir selalu dibayar kerana ada risiko. Kami tidak memilih yang melebihi ${RULES.top}%.`].filter(Boolean).join("\n"), links: [YIELD], next: ["Yield mana lebih baik minggu ini?", "Mana lebih selamat?"] };
  return { text: [a.length && `**Highest fixed rates${on ? ` on ${on}` : ""} now**, in markets holding over ${on ? "$200,000" : "$1M"}:\n${bullets(a.map((m) => `${m.name} on ${m.chain}, ${fmtPct(m.fixed)} until ${day(m.ends)}: ${no(failFixed(m), pa?.of.id === m.id)}`))}`, b.length && `**Highest floating rates${on ? ` on ${on}` : ""} now**${coin ? ` for ${coin}` : ""}, in places holding over ${on ? "$1M" : "$10M"}:\n${bullets(b.map((p) => `${p.where} ${p.symbol} on ${p.chain}, ${fmtPct(p.rate)}: ${no(failFloating(p), pb?.of.id === p.id)}`))}`, `A rate far above the rest is nearly always paid for a risk. Our picks this week are ${list([pa && `${pa.of.name} at ${fmtPct(pa.of.fixed)} fixed`, pb && `${pb.of.where} ${pb.of.symbol} at ${fmtPct(pb.week.avg)} floating`]) || "not in yet"}.`].filter(Boolean).join("\n"), links: [YIELD], next: ["Which yield is better this week?", "What if I put 1,000 in for a year?"] };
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
    const rm = inRinggit(t, f); if (rm) out.push(rm);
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
    ...dollars.map((x) => { const r = x.kind === "dollar" ? payer({ kind: "vault", id: x.id }, f) : null; return `**${x.id}** ${x.id === "USDT" ? "is made by Tether, and it’s the most used dollar coin" : "is made by Circle, a company listed in the US"}. It aims to stay at one dollar${r ? `, and our vault for it averaged ${fmtPct(r.rate)} this week` : ""}`; }),
  ];
  if (!lines.length) return { text: NOT_IN("those figures", ms), links: [YIELD] };
  const ends: string[] = [], lost = all.filter((x) => (x.kind === "price" && !f.moves?.[x.id]) || (earns(x) && x.kind !== "fund" && !payer(x, f)));
  if (lost.length) ends.push(`I can’t read ${list(lost.map((x) => nameOf(x, f)))} right now, so this is only part of the picture. Try again in a minute.`);
  if (coins.length > 1) { const calm = [...coins].sort((a, b) => a.fall - b.fall)[0], best = [...coins].sort((a, b) => (b.d90 ?? -999) - (a.d90 ?? -999))[0]; ends.push(best === calm ? `Over 90 days, ${best.name} did better and fell less. The next 90 can be the other way round.` : `Over 90 days, ${best.name} did better, and ${calm.name} fell less at its worst. The next 90 can be the other way round.`); }
  if (pays.length > 1) { const top = [...pays].sort((a, b) => b.rate - a.rate), deep = [...pays].filter((p) => p.money !== null).sort((a, b) => b.money! - a.money!)[0], calm = [...pays].filter((p) => p.week).sort((a, b) => a.week!.hi - a.week!.lo - (b.week!.hi - b.week!.lo))[0]; ends.push(`On the rate alone, ${top[0].name} is ahead by ${(top[0].rate - top[1].rate).toFixed(2)} points.${deep && deep !== top[0] ? ` ${deep.name} has more money in it.` : ""}${calm && calm !== top[0] && calm !== deep ? ` ${calm.name} moved least.` : ""}`); }
  if ((coins.length || dollars.length) && (pays.length || funds.length)) ends.push("They do different jobs. One pays a rate, and the other rises or falls with its own price.");
  if (dollars.length > 1) ends.push("Either one can slip below a dollar if its company gets into trouble, so holding some of each is also an answer.");
  if (coins.length || t.side) ends.push("Which one is up to you, and holding some of each is also an answer.");
  return { text: `${bullets(lines)}\n${ends.join("\n")}`.trim(), links: coins.length && !pays.length ? linkOf(PRICED.find((p) => p.id === coins[0].id)!) : pays.length ? [pays[0].link] : [{ label: "Open Funds and bonds", href: "/app/markets" }], next: [...(coins.length ? [`Should I buy ${coins[0].name}?`] : []), "Which one is safer?", ...(pays.length ? ["What if I put 1,000 in for a year?"] : ["Which yield is better this week?"])] };
}
function risk(t: Topic, f: Facts): Reply {
  const all = (t.things.length ? t.things : threeWays(t)).slice(0, 3), out: string[] = [], pays: Payer[] = [], coins: Move[] = [];
  for (const x of all) {
    const p = payer(x, f), m = x.kind === "price" ? f.moves?.[x.id] : null;
    if (p) { pays.push(p); out.push(t.ms ? `**${p.name.replace(", fixed", ", tetap")}, ${p.week && p.left === null ? "purata " : ""}${fmtPct(p.rate)}.** ${p.ms}` : `**${p.name}, ${fmtPct(p.rate)}${p.week && p.left === null ? " on average" : ""}.** ${[p.from, ...p.wrong, p.leave].filter(Boolean).join(" ")}`); }
    else if (m) { coins.push(m); out.push(t.ms ? `**${called(m, true)}.** Risikonya ialah harganya. Dalam ${m.days} hari lalu, kejatuhan terburuknya ${m.fall.toFixed(0)}%, jadi 1,000 menjadi ${cash(1000 * (1 - m.fall / 100))}.` : `**${m.name}.** Its price is the risk. In the last ${m.days} days its worst fall was ${m.fall.toFixed(0)}%, so 1,000 became ${cash(1000 * (1 - m.fall / 100))}.`); }
    else if (x.kind === "fund") out.push(`**${nameOf(x)}.** It holds ${FUND_SAYS[x.id]}. A unit’s price can fall, and you’d get back less. A trustee, not the manager, holds the money. Today it’s a demo on testnet.`);
    else if (x.kind === "dollar") out.push(`**${x.id}.** It can slip below a dollar if the company behind it gets into trouble.`);
  }
  if (!out.length) return { text: NOT_IN("those figures", t.ms), links: [YIELD] };
  const deep = pays.filter((p) => p.money !== null).sort((a, b) => b.money! - a.money!)[0], calm = pays.filter((p) => p.week).sort((a, b) => a.week!.hi - a.week!.lo - (b.week!.hi - b.week!.lo))[0], tame = [...coins].sort((a, b) => a.fall - b.fall)[0];
  const none = !!t.safer && !t.things.length;
  if (none) out.unshift(t.ms ? "**Tiada satu pun yang pasti selamat, dan tiada siapa menginsuranskannya.** Inilah sandaran setiap satu:" : "**None of these is safe for certain, and nobody insures them.** This is what each one depends on:");
  const tail = t.ms ? [t.safer || all.length > 1 ? `${none ? "" : "Tiada siapa boleh janji mana-mana satu ini selamat."}${pays.length > 1 && deep ? ` Yang boleh diukur: ${deep.name} memegang paling banyak wang.` : ""} Wang di lebih daripada satu tempat bermakna satu kegagalan tidak mengambil semuanya.` : "Masukkan hanya jumlah yang anda sanggup rugi, dan jangan semuanya di satu tempat."] : t.safer || all.length > 1 ? [`${none ? "" : "Nobody can promise that any of these is safe."}${pays.length > 1 && deep ? ` What can be measured: ${deep.name} has the most money in it${calm ? `, and ${calm === deep ? "it also" : calm.name} moved least this week` : ""}.` : coins.length > 1 && tame ? ` What can be measured: ${tame.name} fell least at its worst.` : ""} Money in more than one place means one failure can’t take it all.`] : t.side ? ["Whether it suits you depends on when you need the money back, and how you’d feel if some of it were gone. That part is your call."] : ["Only put in what you could stand to lose, and not all in one place."];
  return { text: [...out, ...tail].join("\n"), links: [pays[0]?.link ?? { label: "See the live checks", href: "/security" }], next: t.ms ? ["Yield mana lebih baik minggu ini?", "Kalau saya letak 1,000 setahun?"] : ["Which yield is better this week?", all.length > 1 ? "What if I put 1,000 in for a year?" : "What if I put everything in one place?"] };
}
function vaults(t: Topic, f: Facts): Reply {
  const rows = VAULTS.flatMap((v) => { const r = f.rates?.[v.id], rate = r?.week?.avg ?? r?.now; return rate === null || rate === undefined ? [] : [{ v, rate }]; }).sort((a, b) => b.rate - a.rate);
  if (!rows.length) return { text: NOT_IN("the vaults’ rates", t.ms), links: [{ label: "Open Vaults", href: "/app/vault" }] };
  const top = rows[0];
  if (t.ms) return { text: `Ada ${VAULTS.length} peti, satu untuk setiap syiling. Ini purata tujuh hari lalu:\n${bullets(rows.map(({ v, rate }) => `**${v.name}**, ${fmtPct(rate, rate < 0.1 ? 3 : 2)} setahun${f.open?.includes(v.id) ? ", sudah dibuka" : ", dibuka selepas ini"}`))}\n**${top.v.name}** membayar paling tinggi minggu ini. Hasilnya dibayar dalam syiling yang anda masukkan, jadi soalan yang lebih besar ialah syiling mana yang anda mahu pegang. Syiling dolar cuba kekal pada satu dolar. Bitcoin, BNB dan Solana naik turun jauh lebih besar daripada hasil mana-mana peti.`, links: [{ label: "Open Vaults", href: "/app/vault" }], next: ["Yield mana lebih baik minggu ini?", "Kalau saya letak 1,000 setahun?"] };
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
  if (x.kind === "grow") { const end = x.amount * (1 + x.pct / 100) ** (x.days / 365); return { text: `${cash(x.amount, cur)} at ${x.pct}% a year for ${span(x.days)} becomes **${cash(end, cur)}**, so ${cash(end - x.amount, cur)} more. That counts interest on your interest, and it holds only if the rate does.${rates.length ? `\nAt this week’s rates it would be:\n${bullets(rates.map(([n, r]) => `${cash(x.amount * (1 + r / 100) ** (x.days / 365), cur)} at ${fmtPct(r)}, ${n}`))}` : ""}`, links: link, next: ["Which yield is better this week?", `Can I get ${x.pct}% a year?`] }; }
  if (x.kind === "double") { const years = x.pct > 0 ? Math.log(2) / Math.log(1 + x.pct / 100) : Infinity, y = Math.floor(years), m = Math.round((years - y) * 12); return { text: Number.isFinite(years) && years < 5000 ? `At ${x.pct}% a year it takes about **${y ? `${y} year${y === 1 ? "" : "s"}` : ""}${m ? `${y ? " and " : ""}${m} month${m === 1 ? "" : "s"}` : ""}**, if the rate holds and you leave the interest in. A quick way to check: 72 divided by the rate.${rates.length ? `\n${bullets(rates.map(([n, r]) => `At ${fmtPct(r)}, ${n}: about ${Math.round(Math.log(2) / Math.log(1 + r / 100))} years`))}` : ""}` : "At that rate it never doubles.", links: link, next: ["Which yield is better this week?", "What if I put 1,000 in for a year?"] }; }
  if (x.kind === "need") { const at = x.pct !== null ? [[`${x.pct}%`, x.pct] as [string, number]] : rates; return { text: `To earn about ${cash(x.month, cur)} a month, you’d need:\n${bullets(at.map(([n, r]) => `**${cash((x.month * 1200) / r, cur)}** at ${fmtPct(r)}${x.pct === null ? `, ${n}` : ""}`))}\nThat’s only while the rate holds. If it halves, so does what you earn.`, links: link, next: ["Which yield is better this week?", "What could go wrong with the floating pick?"] }; }
  if (x.kind === "reach") {
    const use = x.pct !== null ? x.pct : v?.rate ?? 0, i = (1 + use / 100) ** (1 / 12) - 1, months = (put: number) => Math.ceil(i > 0 ? Math.log(1 + (x.amount * i) / put) / Math.log(1 + i) : x.amount / put), at = x.pct !== null ? `at ${fmtPct(use)} a year` : v ? `at ${fmtPct(use)} a year, what the ${v.name} averaged this week` : "with no interest at all";
    const long = (n: number) => { const y = Math.floor(n / 12), m = n % 12; return t.ms ? [y && `${y} tahun`, m && `${m} bulan`].filter(Boolean).join(" ") : [y && `${y} year${y === 1 ? "" : "s"}`, m && `${m} month${m === 1 ? "" : "s"}`].filter(Boolean).join(" and "); };
    return t.ms
      ? { text: `Untuk mencapai ${cash(x.amount, cur)}, ${use > 0 ? `pada ${fmtPct(use)} setahun` : "tanpa sebarang hasil"}:\n${bullets(x.each.map((put) => `Simpan ${cash(put, cur)} sebulan: **${long(months(put))}**`))}\nTiada kadar yang kekal selama itu. Jumlah yang anda simpan setiap bulan lebih penting daripada kadarnya.`, links: link, next: ["Yield mana lebih baik minggu ini?"] }
      : { text: `To reach ${cash(x.amount, cur)}, ${at}:\n${bullets(x.each.map((put) => `Saving ${cash(put, cur)} a month: **${long(months(put))}**`))}\nNo rate stays the same for that long. How much you put in each month matters more than the rate does.`, links: link, next: ["Which yield is better this week?", "How long to double my money at 8%?"] };
  }
  if (x.kind === "goal") {
    const at = x.pct !== null ? [["", x.pct] as [string, number]] : rates, each = (r: number) => { const i = (1 + r / 100) ** (1 / 12) - 1; return i > 0 ? (x.amount * i) / ((1 + i) ** x.months - 1) : x.amount / x.months; }, time = span(Math.round((x.months * 365) / 12), t.ms);
    return t.ms
      ? { text: `Untuk mencapai ${cash(x.amount, cur)} dalam ${time}, anda perlu simpan setiap bulan:\n${bullets([`**${cash(x.amount / x.months, cur)}** tanpa sebarang hasil`, ...at.map(([n, r]) => `**${cash(each(r), cur)}** pada ${fmtPct(r)}${n ? `, ${n.replace("the floating pick", "pilihan terapung")}` : ""}`)])}\nTiada kadar yang kekal selama itu, jadi semak semula setiap tahun. Harga barang juga naik, jadi ${cash(x.amount, cur)} nanti membeli kurang daripada hari ini.`, links: link, next: ["Yield mana lebih baik minggu ini?"] }
      : { text: `To reach ${cash(x.amount, cur)} in ${time}, you’d save this much every month:\n${bullets([`**${cash(x.amount / x.months, cur)}** with no interest at all`, ...at.map(([n, r]) => `**${cash(each(r), cur)}** at ${fmtPct(r)}${n ? `, ${n}` : ""}`)])}\nNo rate stays the same for that long, so check again every year. Prices rise too, so ${cash(x.amount, cur)} will buy less by then.`, links: link, next: ["Which yield is better this week?", "What is inflation?"] };
  }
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

/** For anyone who counts in ringgit: these coins follow the dollar, so the exchange rate is part of the result. */
const inRinggit = (t: Topic, f: Facts): string | false => t.cur === "RM" && (t.ms
  ? `${t.amount && f.fx ? `${cash(t.amount, "RM")} kira-kira ${cash(t.amount / f.fx.rates.MYR, "$")} hari ini. ` : ""}Syiling ini mengikut dolar AS, jadi dalam ringgit anda juga untung atau rugi bila dolar bergerak.`
  : `${t.amount && f.fx ? `${cash(t.amount, "RM")} is about ${cash(t.amount / f.fx.rates.MYR, "$")} today. ` : ""}These coins follow the US dollar, so in ringgit you’d also gain or lose as the dollar moves.`);

/** "Can I get 10% a year?" Yes or no first, then what pays that much and why it isn't a pick. */
function target(t: Topic, f: Facts): Reply {
  const { ms } = t, want = t.pct ?? 10, a = payer({ kind: "fixed", id: "" }, f), b = payer({ kind: "floating", id: "" }, f), best = [a, b].filter((p): p is Payer => !!p).sort((x, y) => y.rate - x.rate)[0];
  if (!best) return { text: NOT_IN(ms ? "kadar" : "the rates", ms), links: [YIELD] };
  const over = (f.fixed ?? []).filter((m) => m.kinds.includes("stable") && m.liquidity >= 1e6 && m.fixed >= want).sort((x, y) => x.fixed - y.fixed), flows = (f.floating ?? []).filter((p) => p.money >= 1e7 && p.rate >= want).sort((x, y) => x.rate - y.rate), some = over.length + flows.length;
  const till = best.ends ? (ms ? `, sehingga ${day(best.ends)}` : ` until ${day(best.ends)}`) : "", yes = best.rate >= want;
  const rows = yes ? [] : [...over.slice(0, 2).map((m) => { const no = failFixed(m); return `**${m.name}** on ${m.chain}, ${fmtPct(m.fixed)} fixed${no ? `: not a pick, because ${no}` : ""}`; }), ...flows.slice(0, 2).map((p) => { const no = failFloating(p); return `**${p.where} ${p.symbol}**, ${fmtPct(p.rate)} floating${no ? `: not a pick, because ${no}` : ""}`; })];
  return { text: ms
    ? `${yes ? `**Ya, pada kadar minggu ini.** ${best.name.replace(", fixed", "")} membayar ${fmtPct(best.rate)}${till}.` : `**Tidak dengan pilihan minggu ini.** Yang tertinggi ialah ${best.name.replace(", fixed", "")} pada ${fmtPct(best.rate)}${till}.${some ? ` Ada ${some} pasaran yang membayar ${want}% atau lebih, tetapi tiada satu pun lulus peraturan kami.` : ` Saya tak nampak pasaran besar yang membayar ${want}%.`}`}\nKadar yang jauh lebih tinggi hampir selalu dibayar kerana risiko. Sesiapa yang menjanjikan ${want}% tanpa risiko patut diragui.`
    : [yes ? `**Yes, at this week’s rates.** ${best.name.replace(", fixed", "")} pays ${fmtPct(best.rate)}${till}. ${best.wrong.join(" ")}` : `**Not with this week’s picks.** The highest is ${best.name.replace(", fixed", "")} at ${fmtPct(best.rate)}${till}.${some ? ` ${some} ${some === 1 ? "place pays" : "places pay"} ${want}% or more with real money in ${some === 1 ? "it" : "them"}, and none is a pick:` : ` I don’t see a place with real money in it that pays ${want}%.`}`, rows.length && bullets(rows), `A rate far above the rest is nearly always paid for a risk. If somebody promises ${want}% with no risk, take that as a warning.`].filter(Boolean).join("\n"),
    links: [YIELD], next: ms ? ["Yield mana lebih baik minggu ini?", "Mana lebih selamat?"] : ["Why not the highest rate?", "Which one is safer?", "What if I put 1,000 in for a year?"] };
}
/** What some of a coin is worth, or how much of it an amount buys. */
function amountOf(t: Topic, f: Facts): Reply {
  const { ms } = t, x = t.things[0], p = PRICED.find((y) => y.id === x.id)!, m = f.moves?.[p.id], name = called(p, ms), rm = f.fx?.rates.MYR, n = (v: number) => v.toLocaleString("en-US", { maximumFractionDigits: v < 1 ? 6 : 4 });
  if (!m) return { text: NOT_IN(ms ? `harga ${name}` : `${p.name}’s price`, ms), links: linkOf(p) };
  if (t.n === undefined) {
    const amount = t.amount ?? 1000, cur = t.cur ?? "$", usd = cur === "RM" ? (rm ? amount / rm : null) : amount;
    if (usd === null) return { text: NOT_IN(ms ? "kadar tukaran" : "the exchange rate", ms), links: linkOf(p) };
    return { text: ms ? `**${cash(amount, cur)} boleh membeli kira-kira ${n(usd / m.price)} ${name}** pada harga hari ini, ${price(m.price)}. Bursa mengambil yuran, jadi anda dapat kurang sedikit.` : `**${cash(amount, cur)} buys about ${n(usd / m.price)} ${p.stock ? `${name} shares` : name}** at today’s price of ${price(m.price)}. An exchange takes a fee, so you’d get a little less.`, links: linkOf(p), next: ms ? [`Patut saya beli ${name.replace("Emas", "emas")}?`] : [`Should I buy ${p.name}?`, "How is the market today?"] };
  }
  if (t.grams) { const each = m.price / OUNCE, worth = each * t.grams, some = `${t.grams.toLocaleString("en-US")} gram${t.grams === 1 || ms ? "" : "s"}`, home = !!rm, asked = ms || t.cur === "RM", both = !rm ? price(worth) : asked ? `${inCur(worth * rm, "MYR")}, ${ms ? "atau" : "or"} ${price(worth)}` : `${price(worth)}, or ${inCur(worth * rm, "MYR")}`; return { text: ms
    ? `**${some} emas bernilai kira-kira ${both}.**\n${bullets([`Emas kini ${price(m.price)} seauns, dan satu auns ialah 31.1 gram`, home && `Satu dolar AS bernilai RM${rm.toFixed(3)} pada ${day(f.fx!.day)}`])}\nItu harga pasaran emas tulen. Kedai menambah upah, dan membeli balik pada harga yang lebih rendah.`
    : `**${some} of gold ${t.grams === 1 ? "is" : "are"} worth about ${both}.**\n${bullets([`Gold is ${price(m.price)} an ounce now, and an ounce is 31.1 grams`, home && `One US dollar was RM${rm.toFixed(3)} on ${day(f.fx!.day)}`])}\nThat’s the market price of pure gold. A shop adds its own charge, and buys back for less.`, links: linkOf(p), next: ms ? ["Patut saya beli emas?"] : ["Should I buy gold?", "Bitcoin or gold?"] }; }
  const now = t.n * m.price, then = t.at ? t.n * t.at : null, up = t.at ? (t.at / m.price - 1) * 100 : 0, home = rm && (ms || t.cur === "RM") ? `, ${ms ? "atau" : "or"} ${inCur(now * rm, "MYR")}` : "";
  return { text: ms
    ? `**${n(t.n)} ${name} bernilai kira-kira ${price(now)}${home}** sekarang, pada ${price(m.price)} setiap satu.${then !== null ? `\nJika harganya sampai ke ${price(t.at!)}, ia bernilai ${price(then)}. Itu ${up > 0 ? "kenaikan" : "kejatuhan"} ${Math.abs(up).toFixed(0)}%, dan tiada siapa boleh kata sama ada ia akan berlaku.` : ""}`
    : `**${n(t.n)} ${name} is worth about ${price(now)}${home}** now, at ${price(m.price)} each.${then !== null ? `\nAt ${price(t.at!)} it would be worth ${price(then)}. That’s a ${up > 0 ? "rise" : "fall"} of ${Math.abs(up).toFixed(0)}%, and nobody can say if it comes.` : ""}`,
    links: linkOf(p), next: ms ? [`Patut saya beli ${name.replace("Emas", "emas")}?`, `Patut saya jual ${name.replace("Emas", "emas")}?`] : [`Should I buy ${p.name}?`, `Should I sell ${p.name}?`] };
}
/** "Should I lock now or wait?" Nobody knows where rates go, but there's a line to compare with. */
function lockin(t: Topic, f: Facts): Reply {
  const { ms } = t, a = payer({ kind: "fixed", id: "" }, f), b = payer({ kind: "floating", id: "" }, f);
  if (!a || !b) return { text: NOT_IN(ms ? "kadar" : "the rates", ms), links: [YIELD] };
  const week = b.week ? (ms ? `, antara ${fmtPct(b.week.lo)} dan ${fmtPct(b.week.hi)}` : `, between ${fmtPct(b.week.lo)} and ${fmtPct(b.week.hi)}`) : "", end = day(a.ends!);
  return { text: ms
    ? `Tiada siapa tahu ke mana kadar akan pergi, jadi bandingkan dengan satu garisan. Pilihan tetap mengunci **${fmtPct(a.rate)}** sehingga ${end}. Yang terapung hanya menang jika puratanya melebihi ${fmtPct(a.rate)} sehingga tarikh itu. Minggu ini puratanya ${fmtPct(b.rate)}${week}.\n${bullets(["**Kunci** sesuai jika anda tidak perlukan wang itu sebelum tarikh itu dan mahu tahu hasilnya", "**Biar terapung** sesuai jika anda mungkin perlukannya lebih awal"])}\nRamai juga membahagi dua, supaya tidak tersilap sepenuhnya.`
    : `Nobody knows where rates go, so compare them with a line you can check. The fixed pick locks **${fmtPct(a.rate)}** until ${end}. Floating only beats that if it averages more than ${fmtPct(a.rate)} until then. This week it averaged ${fmtPct(b.rate)}${week}.\n${bullets(["**Locking** suits you if you won’t need the money before that date and want to know the result", "**Floating** suits you if you may need it sooner"])}\nMany people do half and half, so they’re never completely wrong.`,
    links: [YIELD], next: ms ? ["Yield mana lebih baik minggu ini?", "Kalau separuh tetap dan separuh terapung?"] : ["What if I put half in fixed and half in floating?", "What if rates drop?", "Can I sell the fixed one early?"] };
}
/** What each way of dividing the same money would do. It doesn't pick one. */
function split(t: Topic, f: Facts): Reply {
  const { ms } = t, a = payer({ kind: "fixed", id: "" }, f), b = payer({ kind: "floating", id: "" }, f), v = payer(vaultFor(t), f), amount = t.amount ?? 1000, cur = t.cur ?? "", days = t.days ?? 365;
  if (!v || !(a || b)) return { text: NOT_IN(ms ? "kadar" : "the rates", ms), links: [YIELD] };
  // The fixed part stops earning on its end date, so a year counts only the days it runs.
  const end = (ps: (Payer | null)[]) => { const got = ps.filter((p): p is Payer => !!p); return got.reduce((s, p) => s + atRate(amount / got.length, p.rate, p.left !== null ? Math.min(p.left, days) : days)!, 0); };
  const same = !!a && !!b && f.picks?.fixed.best?.of.name.toLowerCase() === f.picks?.floating.best?.of.symbol.toLowerCase(), three = [a, b, v].filter(Boolean).length;
  return { text: ms
    ? `Saya tidak boleh memilih pembahagian untuk anda, tetapi saya boleh tunjukkan hasil setiap satu. ${cash(amount, cur)} selama ${span(days, ms)}, pada kadar minggu ini:\n${bullets([`**Semua dalam ${v.name}:** ${cash(end([v]), cur)}. Satu tempat, dan boleh keluar serta-merta`, a && b && `**Separuh tetap, separuh terapung:** ${cash(end([a, b]), cur)}. Yang tetap menunggu sehingga ${day(a.ends!)}`, three > 2 && `**Tiga bahagian sama:** ${cash(end([a, b, v]), cur)}. Satu kegagalan menyentuh satu pertiga`])}\nAsingkan dahulu perbelanjaan tiga hingga enam bulan.${same ? " Minggu ini pilihan tetap dan terapung bergantung pada syiling yang sama, jadi membahagi antara dua itu sahaja tidak banyak melindungi anda." : ""}`
    : `I can’t choose the mix for you, but I can show what each one does. ${cash(amount, cur)} for ${span(days)}, at this week’s rates:\n${bullets([`**All in the ${v.name}:** ${cash(end([v]), cur)}. One place, and you can leave at once`, a && b && `**Half fixed, half floating:** ${cash(end([a, b]), cur)}. The fixed half waits until ${day(a.ends!)}`, three > 2 && `**Three equal parts:** ${cash(end([a, b, v]), cur)}. One failure touches a third of it`])}\nFirst put aside what you’d need for three to six months.${same ? " This week the fixed and the floating pick depend on the same coin, so splitting between those two alone doesn’t protect you much." : ""}`,
    links: [...(bothOpen() ? [{ label: ms ? "Buka Both Sides" : "Split it in one go", href: "/app/both" }] : []), YIELD, v.link], next: ms ? ["Mana lebih selamat?", "Yield mana lebih baik minggu ini?"] : ["What is the safest way to earn?", "Should I lock now or wait?", "Which yield is better this week?"] };
}
/** What one place pays, now and over the week. */
function rateOf(t: Topic, f: Facts): Reply {
  const { ms } = t, p = payer(t.things.find(earns)!, f);
  if (!p) return { text: NOT_IN(ms ? "kadar itu" : "that rate", ms), links: [YIELD] };
  const name = p.name.replace(", fixed", ""), year = cash((1000 * p.rate) / 100, t.cur ?? "");
  return { text: ms
    ? `**${name} membayar ${fmtPct(p.now)} setahun${p.ends ? `, sehingga ${day(p.ends)}` : " sekarang"}.**${p.week ? ` Dalam tujuh hari, puratanya ${fmtPct(p.week.avg)}, antara ${fmtPct(p.week.lo)} dan ${fmtPct(p.week.hi)}.` : ""}\nPada kadar itu, 1,000 menjana kira-kira ${year} setahun. ${p.ms}`
    : `**${name} pays ${fmtPct(p.now)} a year${p.ends ? ` until ${day(p.ends)}` : " now"}.**${p.week ? ` Over seven days it averaged ${fmtPct(p.week.avg)}, between ${fmtPct(p.week.lo)} and ${fmtPct(p.week.hi)}.` : ""}\nAt that rate, 1,000 earns about ${year} in a year. ${[p.from, p.leave].filter(Boolean).join(" ")}`,
    links: [p.link], next: ms ? ["Yield mana lebih baik minggu ini?", "Kalau saya letak 1,000 setahun?"] : ["What could go wrong?", "Which yield is better this week?", "What if I put 1,000 in for a year?"] };
}
/** "Is 7.5% good?" Beside what steady dollar places pay this week. */
function fair(t: Topic, f: Facts): Reply {
  const { ms } = t, x = t.pct!, rows = threeWays(t).flatMap((y) => payer(y, f) ?? []).sort((a, b) => b.rate - a.rate);
  if (!rows.length) return { text: NOT_IN(ms ? "kadar" : "the rates", ms), links: [YIELD] };
  const top = rows[0].rate, low = rows.at(-1)!.rate, said = x > top * 1.5 ? (ms ? "jauh lebih tinggi daripada" : "far above") : x > top * 1.05 ? (ms ? "lebih tinggi daripada" : "above") : x < low * 0.95 ? (ms ? "lebih rendah daripada" : "below") : ms ? "dalam lingkungan" : "in line with";
  return { text: ms
    ? `**${fmtPct(x)} ${said} apa yang dibayar oleh tempat dolar yang stabil minggu ini:**\n${bullets(rows.map((p) => `${p.name.replace(", fixed", ", tetap")}, ${fmtPct(p.rate)}`))}\nKadar sahaja tidak menentukannya. Tanya siapa yang membayarnya, siapa yang rugi jika ia gagal, dan bila anda boleh keluar.${x > top * 1.5 ? " Kadar setinggi ini hampir selalu dibayar kerana risiko yang besar." : ""}`
    : `**${fmtPct(x)} is ${said} what steady dollar places pay this week:**\n${bullets(rows.map((p) => `${p.name}, ${fmtPct(p.rate)}${p.week && p.left === null ? " on average" : ""}`))}\nThe number alone doesn’t settle it. Ask who pays it, who loses if that fails, and when you can leave.${x > top * 1.5 ? " A rate this far above the rest is nearly always paid for a big risk." : ""}`,
    links: [YIELD], next: ms ? ["Yield mana lebih baik minggu ini?", "Mana lebih selamat?"] : ["Which yield is better this week?", "Which one is safer?", "Is this better than a fixed deposit?"] };
}
/** What one unit of a fund costs, as its contract says now. */
function unit(t: Topic, f: Facts): Reply {
  const { ms } = t, asked = t.things.filter((x) => x.kind === "fund").map((x) => x.id as string), rows = Object.keys(FUND_NAME).filter((k) => !asked.length || asked.includes(k)).flatMap((k) => (f.units?.[k] ? [{ k, ...f.units[k] }] : []));
  if (!rows.length) return { text: NOT_IN(ms ? "harga dana" : "the fund’s price", ms), links: [{ label: ms ? "Buka Funds and bonds" : "Open Funds and bonds", href: "/app/markets" }] };
  const when = (at: number) => day(new Date(at * 1000).toISOString().slice(0, 10)), old = rows.some((r) => r.old);
  return { text: `${t.earns ? (ms ? "Dana tidak membayar kadar yang tetap. Anda untung bila harga unitnya naik, dan rugi bila ia turun.\n" : "A fund doesn’t pay a set rate. You gain when its unit price rises, and lose when it falls.\n") : ""}${bullets(rows.map((r) => `**${FUND_NAME[r.k as keyof typeof FUND_NAME]}:** ${r.price.toFixed(4)} USDT ${ms ? `seunit, ditandatangani pada ${when(r.at)}` : `a unit, signed on ${when(r.at)}`}`))}\n${old ? (ms ? "Harga yang terlalu lama tidak diterima, jadi pembelian berhenti sehingga ada harga baharu." : "A price that’s too old isn’t accepted, so buying pauses until there’s a new one.") : ms ? "Anda beli pada harga ini. Bila keluar, anda dibayar pada harga hari itu." : "You buy at this price. When you leave, you’re paid at that day’s price."} ${ms ? "Ini dana demo di testnet." : "These are demo funds on testnet."}`,
    links: [rows.length === 1 ? { label: ms ? "Buka dana" : "Open the fund", href: `/app/funds/${rows[0].k}` } : { label: ms ? "Buka Funds and bonds" : "Open Funds and bonds", href: "/app/markets" }], next: ms ? ["Macam mana nak beli dana?"] : ["How do I buy a fund?", "What does the fund hold?", "Which fund should I buy?"] };
}
/** What a change in rates does to 1,000, or to the amount they named. */
function drop(t: Topic, f: Facts): Reply {
  const { ms } = t, a = payer({ kind: "fixed", id: "" }, f), b = payer({ kind: "floating", id: "" }, f), v = payer(vaultFor(t), f), amount = t.amount ?? 1000, cur = t.cur ?? "", up = !!t.up;
  if (!v && !b) return { text: NOT_IN(ms ? "kadar" : "the rates", ms), links: [YIELD] };
  const row = (p: Payer) => { const was = (amount * p.rate) / 100, then = up ? was * 2 : was / 2; return ms ? `**${p.name}:** ${cash(then, cur)} setahun, bukan ${cash(was, cur)}` : `**${p.name}:** ${cash(then, cur)} a year instead of ${cash(was, cur)}`; };
  return { text: ms
    ? `Kadar tetap tidak berubah, dan kadar terapung berubah. Jika kadar terapung ${up ? "berganda" : "tinggal separuh"}, bagi setiap ${cash(amount, cur)}:\n${bullets([v && row(v), b && row(b), a && `**${a.name.replace(", fixed", ", tetap")}:** masih ${cash((amount * a.rate) / 100, cur)} setahun, sehingga ${day(a.ends!)}`])}\n${v?.week ? `Dalam tujuh hari lalu, ${v.name} bergerak antara ${fmtPct(v.week.lo)} dan ${fmtPct(v.week.hi)}. ` : ""}Itulah gunanya kadar tetap: anda melepaskan peluang kadar lebih tinggi untuk kepastian.`
    : `A fixed rate stays, and a floating one moves. If floating rates ${up ? "doubled" : "halved"}, this is what ${cash(amount, cur)} would earn:\n${bullets([v && row(v), b && row(b), a && `**${a.name}:** still ${cash((amount * a.rate) / 100, cur)} a year, until ${day(a.ends!)}`])}\n${v?.week ? `In the last seven days the ${v.name} moved between ${fmtPct(v.week.lo)} and ${fmtPct(v.week.hi)}. ` : ""}That’s what fixing is for: you give up the chance of ${up ? "this" : "a higher rate"} to know your result.`,
    links: [YIELD], next: ms ? ["Yield mana lebih baik minggu ini?", "Mana lebih selamat?"] : ["Which yield is better this week?", up ? "What if rates drop?" : "What if rates go up?", "Which one is safer?"] };
}
/** Why the vault pays what it pays. */
function low(t: Topic, f: Facts): Reply {
  const { ms } = t, v = payer(vaultFor(t), f), b = payer({ kind: "floating", id: "" }, f), a = payer({ kind: "fixed", id: "" }, f);
  if (!v) return { text: NOT_IN(ms ? "kadar" : "the rates", ms), links: [YIELD] };
  return { text: ms
    ? `Kerana dari mana ia datang. Peti ini membayar apa yang Venus bayar, dan itu datang daripada orang yang meminjam di situ. Bila sedikit orang meminjam, kadarnya turun.\n${bullets([v.week ? `**${v.name}:** antara ${fmtPct(v.week.lo)} dan ${fmtPct(v.week.hi)} minggu ini` : `**${v.name}:** ${fmtPct(v.rate)} sekarang`, b && `**${b.name}:** ${fmtPct(b.rate)} minggu ini. ${b.ms}`])}\nKadar lebih tinggi tidak semestinya lebih baik. Ia harga bagi risiko yang berbeza.`
    : `Because of where it comes from. The vault pays what Venus pays, and that comes from people who borrow there. When few people borrow, the rate falls.\n${bullets([v.week ? `**${v.name}:** between ${fmtPct(v.week.lo)} and ${fmtPct(v.week.hi)} this week` : `**${v.name}:** ${fmtPct(v.rate)} now`, b && `**${b.name}:** ${fmtPct(b.rate)} this week. ${[b.from, ...b.wrong].filter(Boolean).join(" ")}`, a && `**${a.name}:** ${fmtPct(a.rate)}. ${a.leave}`])}\nA higher rate isn’t a better deal by itself. It’s the price of a different risk.`,
    links: [YIELD, v.link], next: ms ? ["Yield mana lebih baik minggu ini?", "Mana lebih selamat?"] : ["Which yield is better this week?", "Which one is safer?", "What if rates drop?"] };
}
/**
 * Beside what people in Malaysia save in. Checked on 26 Dec 2026: ASB paid 6.00 sen for 2026 (PNB, 17 December), EPF paid 6.15% for 2025
 * (28 February), and 12-month fixed deposits ran from about 2% to 4% while the policy rate was 2.75%. PIDM covers RM250,000 a bank.
 */
function bank(t: Topic, f: Facts): Reply {
  const { ms } = t, b = payer({ kind: "floating", id: "" }, f), v = payer(vaultFor(t), f), here = list([b && `${b.name}, ${fmtPct(b.rate)}`, v && `${v.name}, ${fmtPct(v.rate)}`], ms ? "dan" : "and");
  return { text: ms
    ? `Kerjanya berbeza, jadi angka lebih tinggi tidak semestinya lebih baik. Di Malaysia:\n${bullets(["**Simpanan tetap:** kira-kira 2% hingga 4% untuk 12 bulan. Dalam ringgit, dan PIDM melindungi sehingga RM250,000 di setiap bank", "**ASB:** 6.00 sen seunit untuk 2026. Untuk Bumiputera, dan harga unitnya kekal RM1", "**KWSP:** 6.15% untuk 2025. Kebanyakannya kekal di situ sehingga anda lebih berusia", `**Di sini:** ${here || "kadar yang berubah setiap hari"}. Dalam dolar AS, kadarnya berubah, dan tiada siapa menanggung kerugian`])}\nApa yang sesuai bergantung pada bila anda perlukan wang itu, dan dalam mata wang apa anda akan membelanjakannya. Angka Malaysia ini disemak pada 26 Disember 2026. Di sini semuanya masih wang ujian.`
    : `They do different jobs, so a higher number isn’t a better deal by itself. In Malaysia:\n${bullets(["**Fixed deposit:** about 2% to 4% for 12 months. It’s in ringgit, and PIDM covers up to RM250,000 at each bank", "**ASB:** 6.00 sen a unit for 2026. It’s for Bumiputera, and its unit price stays at RM1", "**EPF:** 6.15% for 2025. Most of it stays there until you’re older", `**Here:** ${here || "rates that move every day"}. It’s in US dollars, the rate moves, and nobody covers a loss`])}\nWhat suits you depends on when you need the money, and which currency you’ll spend it in. The Malaysian figures were checked on 26 December 2026. Here it’s still all test money.`,
    links: [YIELD], next: ms ? ["Yield mana lebih baik minggu ini?", "Mana lebih selamat?"] : ["Is my money insured?", "Which one is safer?", "What if I put 1,000 in for a year?"] };
}
/** Dollars or a coin in local money, or the other way. */
function swapped(t: Topic, f: Facts): Reply {
  const { ms } = t, w = t.swap!, x = t.things[0], p = x?.kind === "price" ? PRICED.find((y) => y.id === x.id)! : null, m = p ? f.moves?.[p.id] : null, one = curBy(w.cur);
  if (!f.fx || (p && !m)) return { text: NOT_IN(ms ? "kadar tukaran" : p && !m ? `${p.name}’s price` : "the exchange rate", ms), links: [] };
  const rate = f.fx.rates[w.cur], each = m?.price ?? 1, name = p ? (p.stock ? `${p.name} share` : p.name) : t.coin, n = (v: number) => v.toLocaleString("en-US", { maximumFractionDigits: v < 1 ? 6 : v < 100 && p ? 4 : 2 }), some = (v: number) => (name ? `${n(v)} ${name}` : cash(v, "$"));
  const said = w.out ? some(w.amount) : inCur(w.amount, w.cur), is = w.out ? inCur(w.amount * each * rate, w.cur) : some(w.amount / rate / each);
  return { text: ms
    ? `**${said} kira-kira ${is}.**\n${bullets([m && `${name} kini ${price(m.price)}`, `Satu dolar AS bernilai ${one.sign}${rate.toLocaleString("en-US", { maximumFractionDigits: 4 })} pada ${day(f.fx.day)}, kadar rujukan Bank Pusat Eropah`])}\nBank atau bursa biasanya memberi kurang sedikit.`
    : `**${said} is about ${is}.**\n${bullets([m && `${name} is ${price(m.price)} now`, `One US dollar was ${one.sign}${rate.toLocaleString("en-US", { maximumFractionDigits: 4 })} on ${day(f.fx.day)}, the European Central Bank’s reference rate`])}\nA bank or an exchange usually gives you a little less.`,
    links: p ? linkOf(p) : [], next: ms ? ["Yield mana lebih baik minggu ini?"] : ["How do I cash out to my bank?", "Which yield is better this week?"] };
}
const GRAMS = 85, OUNCE = 31.1034768;
/** General facts about zakat on savings, with today's gold price. Each state's own centre has the last word, and we say so. */
function zakat(t: Topic, f: Facts): Reply {
  const { ms } = t, gold = f.moves?.GOLD, line = gold ? (gold.price / OUNCE) * GRAMS : null, rm = f.fx?.rates.MYR, cur = t.cur ?? "", amount = t.amount, usd = amount ? (cur === "RM" ? (rm ? amount / rm : null) : amount) : null, under = usd !== null && line !== null && usd < line;
  const worth = line !== null ? `${cash(line, "$")}${rm ? (ms ? `, atau ${cash(line * rm, "RM")}` : `, or ${cash(line * rm, "RM")}`) : ""}` : null;
  return { text: ms
    ? `Kebanyakan pusat zakat mengambil **2.5%** daripada simpanan yang disimpan genap setahun hijrah, bila nilainya mencapai harga ${GRAMS} gram emas.${worth ? ` Pada harga emas hari ini, itu kira-kira **${worth}**.` : ""}${amount ? `\nBagi ${cash(amount, cur)}, 2.5% ialah **${cash(amount * 0.025, cur)}**.${under ? " Jumlah itu di bawah paras tadi, jadi biasanya ia sahaja belum wajib." : ""}` : ""}\nBagi syiling, Tunai Zakat di Wilayah Persekutuan mengira nilainya pada akhir tahun itu. Setiap negeri menetapkan sendiri, jadi tanya pusat zakat anda.`
    : `Most zakat centres take **2.5%** of savings you’ve kept for a full lunar year, once they’re worth ${GRAMS} grams of gold.${worth ? ` At today’s gold price that’s about **${worth}**.` : ""}${amount ? `\nOn ${cash(amount, cur)}, 2.5% is **${cash(amount * 0.025, cur)}**.${under ? " That amount is below the line, so on its own it usually isn’t due." : ""}` : ""}\nFor coins, the Federal Territories’ Tunai Zakat service counts what they’re worth at the end of that year. Each state decides for itself, so ask your own zakat centre.`,
    links: [], next: ms ? ["Berapa harga emas hari ini?", "Yield mana lebih baik minggu ini?"] : ["How much is gold today?", "Is Bitcoin halal?"] };
}
/** "Should I buy the dip?" with no coin named. */
function dip(t: Topic, f: Facts): Reply {
  const { ms } = t, got = pricesFor(t).flatMap((id) => f.moves?.[id] ?? []);
  if (!got.length) return { text: NOT_IN(ms ? "harga pasaran" : "the market’s prices", ms), links: [] };
  return { text: ms
    ? `Penurunan hanya kelihatan seperti peluang selepas ia berlalu. Hari ini, tiada siapa boleh membezakannya daripada permulaan kejatuhan yang lebih panjang. Sejauh mana setiap satu di bawah harga tertingginya dalam 90 hari:\n${bullets(got.map((m) => `**${called(m, true)}:** ${((1 - m.price / m.hi) * 100).toFixed(0)}% di bawah ${price(m.hi)}`))}\n**Tanya diri:** Adakah anda masih mahu memegangnya jika ia jatuh separuh lagi? Ramai orang membeli sedikit demi sedikit pada hari yang tetap, supaya tidak perlu meneka paras terendah.`
    : `A dip only looks like one afterwards. Today nobody can tell it from the start of a longer fall. This is how far each one is below its highest price in 90 days:\n${bullets(got.map((m) => `**${m.name}:** ${((1 - m.price / m.hi) * 100).toFixed(0)}% below ${price(m.hi)}`))}\n**Ask yourself:** Would you still want to own it if it halved again? Many people buy small equal parts on set days, so they never have to guess the lowest day.`,
    links: [{ label: "Open Vaults", href: "/app/vault" }], next: ms ? ["Patut saya beli Bitcoin?", "Yield mana lebih baik minggu ini?"] : ["Should I buy Bitcoin?", "Bitcoin or gold?", "Which yield is better this week?"] };
}

const MONTH_MS: Record<string, string> = { Mar: "Mac", May: "Mei", Aug: "Ogos", Oct: "Okt", Dec: "Dis" };
/** The answer to a topic, from figures that were read for it. */
export function say(t: Topic, f: Facts): Reply {
  const r = { trade: () => trade(t, f), price: () => prices(t, f), market: () => market(t, f), yield: () => yields(t, f), why: () => why(t, f), highest: () => highest(t, f), bills: () => billsNow(t, f), whatif: () => whatif(t, f), compare: () => compare(t, f), risk: () => risk(t, f), vaults: () => vaults(t, f), funds: () => funds(t), borrow: () => borrow(t, f), maths: () => maths(t, f), wallet: () => wallet(f), start: () => start(t, f), target: () => target(t, f), drop: () => drop(t, f), low: () => low(t, f), bank: () => bank(t, f), swap: () => swapped(t, f), zakat: () => zakat(t, f), dip: () => dip(t, f), unit: () => unit(t, f), fair: () => fair(t, f), amount: () => amountOf(t, f), lockin: () => lockin(t, f), split: () => split(t, f), rate: () => rateOf(t, f), fit: () => fits(t, f) }[t.skill]();
  const text = r.text.replace(/\n{2,}/g, "\n").replace(/\n +/g, "\n").trim();
  return { ...r, text: t.ms ? text.replace(/\b(Mar|May|Aug|Oct|Dec)(?= \d{4}\b)/g, (m) => MONTH_MS[m]) : text, next: r.next?.slice(0, 3) };
}

/** Questions to offer while someone types, closest first. */
const EXAMPLES = [...SKILLS.flatMap((s) => s.tries), "How is the market today?", "Should I buy gold?", "What does the Bitcoin Vault pay?", "How do I start?", "Can I get 10% a year?", "Who can see my money?", "Is my money insured?", "Why did my transaction fail?", "How do I buy in private?", "How much is 1 BNB in ringgit?", "How much zakat do I pay?", "What if USDT loses its peg?", "Which fund should I pick?", "What is liquidation?", `Why ${SHORT}?`, "How do I add money?", "Can I lose money?", "Is Apple a good buy?", `What are the rules for ${SHORT}’s picks?`];
export function hints(typed: string, most = 3): string[] {
  const s = tidy(typed), w = s.split(" ").filter((x) => x.length > 1);
  if (s.length < 2) return [];
  return EXAMPLES.map((e) => { const t = tidy(e), words = t.split(" "); return { e, score: t.startsWith(s) ? 100 : w.reduce((n, x, i) => n + (words.includes(x) ? 2 : words.some((y) => y.startsWith(x)) ? (i === w.length - 1 ? 1.5 : 1) : -1), 0) }; }).filter((x) => x.score > 0 && tidy(x.e) !== s).sort((a, b) => b.score - a.score).slice(0, most).map((x) => x.e);
}
/** The closest questions we can answer, for when we couldn't make sense of one. */
export const closest = (q: string): string[] => { const h = hints(q, 3); return h.length ? h : [SKILLS[0].tries[0], SKILLS[1].tries[0], SKILLS[2].tries[0]]; };
