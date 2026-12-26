import { hideWallets } from "./actions";
import { isInterval, type Candle, type Interval } from "./candles";
import { measure, quickMarks, quickParts, type Part } from "./chartread";
import { cleanShapes, type Shape } from "./draw";
import { FAQ } from "./faq";
import { highestFixed, justListed, type FixedMarket } from "./fixed";
import type { FloatingPool } from "./floating";
import { day, fmtPct, fmtUsdCompact } from "./format";
import { coinAsked, statusAnswer } from "./halal";
import { DONT_KNOW, know } from "./know";
import { SCREENS, statusNow } from "./nav";
import { PUBLISHED } from "./sealed";
import { STOCKS } from "./stocks";

export type Turn = { role: "user" | "assistant"; text: string };
export type Link = { label: string; href: string };
export type Reply = { text: string; links: Link[]; marks?: Shape[]; /** Questions that follow from this answer. */ next?: string[] };

/** Any button can open the assistant. With `a`, the answer is ours and is shown as it is, with nothing sent anywhere. */
export const ASK_EVENT = "bulan:ask";
export type AskDetail = { q?: string; a?: string };
export const openAsk = (detail: AskDetail = {}) => dispatchEvent(new CustomEvent<AskDetail>(ASK_EVENT, { detail }));

export { day };

const STOP = new Set("a an and are as at be can do does for from get have how i if in is it its me my of on or our should so tell that the them then there this to use was we what when where which who why will with would you your bulan about explain mean means much more work works know think say want please any some just really".split(" "));
const words = (s: string) => s.toLowerCase().replace(/[’']s\b/g, "").split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !STOP.has(w)).map((w) => (w.length > 4 ? w.replace(/(ies|es|s|ing|ed)$/, "") : w));

/** Asking us to pick for you, or to see the future. Nobody gets an answer to that here. */
export const wantsAdvice = (q: string) => /\b(should (i|we)|(good|right|best) time|worth (buying|selling|it)|buy|sell|predict\w*|forecast\w*|price target|signals?|tomorrow|next (week|month|year|day)|going (to|up|down)|(will|would|could|can) (it|this|the price|\w+) (go|rise|fall|drop|reach|hit|crash|double))\b/i.test(q);
const aboutChart = (q: string) => /\b(chart|candles?|bars?|trend\w*|price|prices|high|highest|low|lowest|average|averages|volume|levels?|support|resistance|range|turn\w*|explain this|happen\w*|moving|doing|trading|busy)\b/i.test(q);
const TERMS: [RegExp, string][] = [
  [/\b(candles?|bars?)\b/i, "A candle, or bar, shows one stretch of time. The thick part runs from the price at the start to the price at the end. The thin lines reach the highest and lowest prices in between. Green means it ended higher than it started, and orange means lower."],
  [/\baverages?\b/i, "An average line smooths out the jumps. The average of 20 is the mean closing price of the last 20 bars, so it shows where the price has mostly been."],
  [/\bvolume\b/i, "Volume is how much money traded in each bar. The small bars at the bottom of the chart show it."],
  [/\b(support|resistance|levels?)\b/i, "People call a price support when it stopped falling there several times, and resistance when it stopped rising there. It’s a record of the past, not a rule."],
  [/\bbracket\b/i, "A bracket is a drawing with three prices: where you’d start, where you’d aim and where you’d give up. It only draws. It doesn’t place an order."],
];
const PARTS: [RegExp, Part[]][] = [
  [/\b(volume|money|trading|busy)\b/i, ["busy"]],
  [/\b(turn\w*|support|resistance|levels?)\b/i, ["turn"]],
  [/\baverages?\b/i, ["average"]],
  [/\b(high|highest|low|lowest|range)\b/i, ["range"]],
];
/** Our own answer about the open chart: only what we measured, with marks for the prices it names. */
export function chartAnswer(q: string, c: { name: string; interval: Interval; candles: Candle[] }): Reply | null {
  const advice = wantsAdvice(q);
  const term = !advice && /\b(what(’|')?s?( is| are| does)?( an?| the)?|mean\w*|explain) /i.test(`${q} `) && /^(what|explain)/i.test(q.trim()) && !/\b(this|here|now)\b/i.test(q) ? TERMS.find(([r]) => r.test(q)) : null;
  if (term) return { text: term[1], links: [] };
  if (!advice && !aboutChart(q) && !q.toLowerCase().includes(c.name.toLowerCase())) return null;
  const f = measure(c.candles);
  if (!f) return { text: "This chart doesn’t have enough bars yet to say anything useful.", links: [] };
  const parts = quickParts(f, c.name, c.interval), about = advice ? null : PARTS.find(([r]) => r.test(q))?.[1], some = about && parts.filter((p) => about.includes(p.part));
  const lines = (some?.length ? some : parts).map((l) => `- ${l.text}`).join("\n");
  return { text: `${advice ? "I can’t tell you whether to buy or sell, or where a price goes next. Nobody knows that. Here is what this chart already shows:\n" : ""}${lines}${advice ? "" : "\nThat’s the past. It can’t tell you what comes next."}`, links: [], ...(!advice && (!about || about[0] === "turn") && { marks: quickMarks(f) }) };
}

/** What the browser may say about the chart: which one, and where the person's own lines are. The bars come from our server, never from the browser. */
export type ChartAsk = { ticker: string; name: string; interval: Interval; drawings: Shape[] };
export function parseChart(body: unknown): ChartAsk | null {
  const c = (body as { chart?: unknown } | null)?.chart as { s?: unknown; i?: unknown; drawings?: unknown } | null | undefined;
  const s = STOCKS.find((x) => x.ticker === c?.s);
  // A note's words are the person's own, so they're dropped here even if a browser sends them.
  return s && isInterval(c?.i) ? { ticker: s.ticker, name: s.name, interval: c.i, drawings: cleanShapes(c.drawings).filter((d) => d.kind !== "text").slice(0, 12).map(({ text: _, ...d }) => d) } : null;
}

/** Our own answers, for when the AI is off or busy. They come from the question list, the screen list and live rates, never from a guess. */
export function quickAnswer(q: string, live: { fixed?: FixedMarket[]; floating?: FloatingPool[]; address?: string | null }): Reply {
  const coin = coinAsked(q);
  if (coin) return { text: statusAnswer(coin), links: [{ label: "Open Halal check", href: "/app/stocks?tab=halal" }] };
  const s = q.toLowerCase();
  const yieldLink = { label: "Open Yield", href: "/app/yield" };
  const best = /\b(highest|best|top|most|biggest|better)\b/.test(s);
  if (/\b(new|latest|newest|just listed)\b/.test(s) && /\b(market|markets|pool|pools|listed|yield)\b/.test(s)) {
    if (!live.fixed) return { text: "I can’t read the market list right now. Try again in a minute.", links: [yieldLink] };
    const m = justListed(live.fixed, 3);
    return { text: m.length ? `Newest fixed-rate markets with real money in them:\n${m.map((x) => `- **${x.name}** on ${x.chain}: ${fmtPct(x.fixed)} a year until ${day(x.ends)}`).join("\n")}` : "No new fixed-rate market with real money in it was listed in the last 45 days.", links: [yieldLink] };
  }
  if (best && /\bfixed?\b/.test(s)) {
    if (!live.fixed) return { text: "I can’t read the fixed rates right now. Try again in a minute.", links: [yieldLink] };
    return { text: `The highest fixed dollar rates now, in markets holding over $1M:\n${highestFixed(live.fixed).map((x) => `- **${x.name}** by ${x.by} on ${x.chain}: ${fmtPct(x.fixed)} a year until ${day(x.ends)}`).join("\n")}\nA high rate means the market sees more risk. The rate is fixed, but the asset behind it can still fail.`, links: [yieldLink] };
  }
  if (best && /\b(usdt|usdc|stablecoins?|yields?|rates?|pays?|earn|savings?|interest|float\w*)\b/.test(s)) {
    if (!live.floating) return { text: "I can’t read the floating rates right now. Try again in a minute.", links: [yieldLink] };
    const coin = /\busdt\b/.test(s) ? "USDT" : /\busdc\b/.test(s) ? "USDC" : null;
    const m = live.floating.filter((x) => x.money >= 1e7 && (!coin || x.symbol.toUpperCase() === coin)).sort((a, b) => b.rate - a.rate).slice(0, 3);
    if (m.length) return { text: `The highest floating rates now${coin ? ` for ${coin}` : ""}, in places holding over $10M:\n${m.map((x) => `- **${x.where}** ${x.symbol} on ${x.chain}: ${fmtPct(x.rate)} a year, ${fmtUsdCompact(x.money)} in it`).join("\n")}\nThese change every day, and a higher rate usually carries more risk.`, links: [yieldLink] };
  }
  const known = know(q, { address: live.address });
  if (known) return { text: known.text, links: known.links, ...(known.next && { next: known.next }) };
  // Close to a question we've answered: most of its words are in that question. Sharing a word with an answer isn't enough.
  const want = words(q), faq = FAQ.map((f) => { const has = new Set(words(f.q)); return { f, score: want.filter((w) => has.has(w)).length / Math.max(1, want.length) }; }).sort((a, b) => b.score - a.score)[0];
  const screen = SCREENS.filter((n) => n.href !== "/app/settings").find((n) => new RegExp(`\\b${n.label.toLowerCase()}\\b`).test(s)) ?? SCREENS.find((n) => n.href === (/\bsend\b.*\b(money|coins?|page)\b/.test(s) ? "/app/money/send" : /\b(portfolio|dashboard)\b/.test(s) ? "/app" : null));
  if (screen && faq.score < 0.8) return { text: `**${screen.label}.** ${screen.what}${statusNow(screen, PUBLISHED) === "Coming next" ? " It isn’t open yet." : ""}`, links: [{ label: `Open ${screen.label}`, href: screen.href }] };
  if (want.length && faq.score >= 0.66) return { text: faq.f.a, links: [{ label: "All questions", href: "/questions" }] };
  return { text: DONT_KNOW(q), links: [{ label: "All questions", href: "/questions" }] };
}

export const MAX_QUESTION = 1000;
/** Checks what the browser sent. Only recent, short turns go on, and the last must be a question. */
export function parseTurns(body: unknown): Turn[] | null {
  const turns = (body as { turns?: unknown } | null)?.turns;
  if (!Array.isArray(turns) || !turns.length) return null;
  const clean: Turn[] = [];
  for (const t of turns.slice(-12) as { role?: unknown; text?: unknown }[]) {
    if ((t?.role !== "user" && t?.role !== "assistant") || typeof t.text !== "string" || !t.text.trim()) return null;
    // Someone's own turns can be a few messages joined together, so only the newest one is held to the limit exactly.
    if (t.role === "user" && t.text.length > MAX_QUESTION * 4) return null;
    clean.push({ role: t.role, text: hideWallets(t.text).slice(0, 4000) });
  }
  while (clean.length && clean[0].role !== "user") clean.shift();
  return clean.length && clean[clean.length - 1].role === "user" ? clean : null;
}

/** What someone lets the assistant know about them: notes they asked it to keep, and public balances if they turned that on. */
export type About = { connected: boolean; facts: string[]; sums: [string, string][] };
export function parseAbout(body: unknown): About {
  const a = ((body as { about?: unknown } | null)?.about ?? {}) as { connected?: unknown; facts?: unknown; sums?: unknown };
  const tidy = (x: unknown, max: number) => (typeof x === "string" ? hideWallets(x.replace(/\s+/g, " ").trim()).slice(0, max) : "");
  return {
    connected: a.connected === true,
    facts: (Array.isArray(a.facts) ? a.facts : []).map((f) => tidy(f, 200)).filter(Boolean).slice(-30),
    sums: (Array.isArray(a.sums) ? a.sums : []).flatMap((s): [string, string][] => (Array.isArray(s) && tidy(s[0], 40) && /^[\d,.]{1,24}( [A-Za-z]{2,8})?$/.test(String(s[1])) ? [[tidy(s[0], 40), String(s[1])]] : [])).slice(0, 26),
  };
}

/** Pulls whole events out of a text stream. What's left over waits for the next piece. */
export function readEvents(buffer: string): { events: Record<string, unknown>[]; rest: string } {
  const parts = buffer.replace(/\r\n/g, "\n").split("\n\n");
  const rest = parts.pop() ?? "";
  const events: Record<string, unknown>[] = [];
  for (const p of parts) {
    const data = p.split("\n").filter((l) => l.startsWith("data:")).map((l) => l.slice(5).trim()).join("\n");
    if (!data) continue;
    try { events.push(JSON.parse(data) as Record<string, unknown>); } catch { /* skip a broken event */ }
  }
  return { events, rest };
}
/** The few pages of ours that live elsewhere. */
const OURS = ["https://github.com/sky9484/splashz_treasury", "https://x.com/7Skyyy__", "https://x.com/sebestdebest"];
/** Links in an answer may only lead to our own pages. */
export const safeHref = (h: string) => (OURS.includes(h) || /^\/app\/both\/fit#\d{1,12}(\.\d{1,2})?-\d{1,5}-(conv|shariah)-(any|end)-(steady|more)$/.test(h) || /^\/(app|questions|legal|security)(\/[a-z0-9-]+)*(\?(m=[a-z0-9-]+|s=[A-Z]{2,6}|tab=halal|do=borrow|side=shariah|private(&do=out)?))?(#[a-z-]+)?$/.test(h) ? h : null);
