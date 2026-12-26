/**
 * What a US dollar is worth in the money people use at home around here. The figures are the European Central Bank's reference rates,
 * read through frankfurter.dev, a free service with no key. They're set once each working day, so the day always comes with them.
 */
export type Cur = "MYR" | "IDR" | "PHP" | "THB" | "SGD";
export type Fx = { day: string; rates: Record<Cur, number> };
export type FxResult = { status: "live" | "unavailable"; fx: Fx | null };

export const CURS: readonly { id: Cur; sign: string; words: string; whole: boolean; lo: number; hi: number }[] = [
  { id: "MYR", sign: "RM", words: "ringgit|myr|rm", whole: false, lo: 2, hi: 9 },
  { id: "IDR", sign: "Rp", words: "rupiah|idr|rp", whole: true, lo: 5_000, hi: 60_000 },
  { id: "PHP", sign: "₱", words: "pesos?|php", whole: false, lo: 20, hi: 200 },
  { id: "THB", sign: "฿", words: "baht|thb", whole: false, lo: 15, hi: 100 },
  { id: "SGD", sign: "S$", words: "sgd|singapore dollars?|sing dollars?", whole: false, lo: 0.8, hi: 2.5 },
];
export const curBy = (id: Cur) => CURS.find((c) => c.id === id)!;
export const FX_URL = `https://api.frankfurter.dev/v1/latest?base=USD&symbols=${CURS.map((c) => c.id).join(",")}`;

/** Checks the answer before anyone sees a figure from it. A rate far outside its usual range is a broken feed, not news. */
export function parseFx(x: unknown): Fx {
  const o = x as { base?: unknown; date?: unknown; rates?: Record<string, unknown> } | null;
  if (!o || o.base !== "USD" || typeof o.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(o.date) || !o.rates) throw new Error("not a rate list");
  const rates = Object.fromEntries(CURS.map((c) => {
    const n = o.rates![c.id];
    if (typeof n !== "number" || !(n > c.lo && n < c.hi)) throw new Error(`no good rate for ${c.id}`);
    return [c.id, n];
  })) as Record<Cur, number>;
  return { day: o.date, rates };
}
/** 1663.6 in ringgit is "RM1,663.60". Rupiah has no cents worth showing, and neither does anything over 10,000. */
export function inCur(n: number, cur: Cur): string {
  const c = curBy(cur), d = c.whole || Math.abs(n) >= 10_000 ? 0 : 2;
  return `${c.sign}${n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d })}`;
}

const ANY = CURS.map((c) => c.words).join("|");
const which = (w: string): Cur => CURS.find((c) => new RegExp(`^(${c.words})$`).test(w))!.id;
/** "And in rupiah?" names a currency and nothing else. */
export const curAlone = (s: string): Cur | null => { const m = new RegExp(`^(?:and |or |so |ok |then |but |what about |how about |dan |kalau )*(?:in |to |into |ke |dalam )?(${ANY})$`).exec(s); return m ? which(m[1]) : null; };
const AMOUNT = "(\\d[\\d,]*(?:\\.\\d+)?)\\s?(k|thousand|ribu|m|mil|million|juta)?";
const size = (n: string, k?: string) => Number(n.replace(/,/g, "")) * (!k ? 1 : /^(k|thousand|ribu)$/.test(k) ? 1e3 : 1e6);
const HOME = new RegExp(`\\b(${ANY})\\s?${AMOUNT}\\b|\\b${AMOUNT}\\s?(${ANY})\\b`);
/** An amount in local money, such as "RM500" or "100 ribu rupiah". */
export function homeIn(s: string): { amount: number; cur: Cur } | null {
  const m = HOME.exec(s);
  if (!m) return null;
  const amount = m[1] ? size(m[2], m[3]) : size(m[4], m[5]);
  return amount > 0 && amount < 1e15 ? { amount, cur: which(m[1] ?? m[6]) } : null;
}
export type Swap = { cur: Cur; /** From dollars or a coin into local money, or the other way. */ out: boolean; amount: number };
/** "100 USDT in ringgit", "RM500 to USDT", "dollar rate today". `s` is tidied already. Null when it isn't about changing money. */
export function swapIn(s: string): Swap | null {
  const home = homeIn(s);
  if (home && /\b(in|to|into|as|ke|dalam|jadi|is|berapa)\s+(how (much|many) )?(us )?(t?usdt|usdc|usd|dollars?|dolar|tether|stable ?coins?|bnb|btc|bitcoin|eth(ereum)?|sol(ana)?|gold|emas)\b/.test(s)) return { cur: home.cur, out: false, amount: home.amount };
  const into = new RegExp(`\\b(?:in|to|into|as|ke|dalam|jadi)\\s+(?:malaysian? |indonesian? |philippine |thai |my )?(${ANY})\\b`).exec(s) ?? new RegExp(`\\b(?:how (?:much|many)|berapa)\\s+(${ANY})\\b`).exec(s) ?? new RegExp(`\\b(?:usd|us dollars?|dollars?|dolar|usdt|usdc)\\s?(?:vs|versus|/)?\\s?(${ANY})\\b`).exec(s);
  const rate = /\b(exchange rate|dollar rate|usd rate|kadar (tukaran|dolar)|dollar (today|now))\b/.test(s) && !home;
  if (!into && !rate) return null;
  // "How do I cash out to ringgit" asks for the way, not for a figure.
  const left = into ? s.replace(into[0], " ") : s, n = new RegExp(`(?<![\\w.%])${AMOUNT}(?![\\w%])`).exec(left);
  if (!n && /\b(how (do|can|to)|can i|cash ?out|withdraw|macam ?mana|boleh)\b/.test(s)) return null;
  const amount = n ? size(n[1], n[2]) : 1;
  return amount > 0 && amount < 1e15 ? { cur: into ? which(into[1]) : "MYR", out: true, amount } : null;
}
