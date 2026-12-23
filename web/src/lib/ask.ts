import { FAQ } from "./faq";
import { highestFixed, justListed, type FixedMarket } from "./fixed";
import type { FloatingPool } from "./floating";
import { fmtPct, fmtUsdCompact } from "./format";
import { coinAsked, statusAnswer } from "./halal";
import { NAV } from "./nav";

export type Turn = { role: "user" | "assistant"; text: string };
export type Link = { label: string; href: string };
export type Reply = { text: string; links: Link[] };

/** Any button can open the assistant. With `a`, the answer is ours and is shown as it is, with nothing sent anywhere. */
export const ASK_EVENT = "bulan:ask";
export type AskDetail = { q?: string; a?: string };
export const openAsk = (detail: AskDetail = {}) => dispatchEvent(new CustomEvent<AskDetail>(ASK_EVENT, { detail }));

export const day = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

const STOP = new Set("a an and are as at be can do does for from get have how i if in is it its me my of on or our should so tell that the them then there this to use was we what when where which who why will with would you your bulan about explain mean means much more work works".split(" "));
const words = (s: string) => s.toLowerCase().replace(/[’']s\b/g, "").split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !STOP.has(w)).map((w) => (w.length > 4 ? w.replace(/(ies|es|s|ing|ed)$/, "") : w));

/** Our own answers, for when the AI is off or busy. They come from the question list, the screen list and live rates, never from a guess. */
export function quickAnswer(q: string, live: { fixed?: FixedMarket[]; floating?: FloatingPool[] }): Reply {
  const coin = coinAsked(q);
  if (coin) return { text: statusAnswer(coin), links: [{ label: "Open Halal check", href: "/app/halal" }] };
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
  const want = words(q);
  const faq = FAQ.map((f) => {
    const inQ = new Set(words(f.q)), inA = new Set(words(f.a));
    return { f, score: want.reduce((t, w) => t + (inQ.has(w) ? 3 : inA.has(w) ? 1 : 0), 0) / Math.max(1, want.length) };
  }).sort((a, b) => b.score - a.score)[0];
  const screen = NAV.flatMap((g) => g.items).find((n) => new RegExp(`\\b${n.label.toLowerCase()}\\b`).test(s));
  if (screen && faq.score < 2.4) return { text: `**${screen.label}.** ${screen.what}${screen.status === "Coming next" ? " It isn’t built yet." : ""}`, links: [{ label: `Open ${screen.label}`, href: screen.href }] };
  if (want.length && faq.score >= 1) return { text: faq.f.a, links: [{ label: "All questions", href: "/questions" }] };
  return { text: "I don’t have an answer for that yet. Try asking about today’s rates, a screen in the app, or how something works.", links: [{ label: "All questions", href: "/questions" }] };
}

/** Checks what the browser sent. Only recent, short turns go on, and the last must be a question. */
export function parseTurns(body: unknown): Turn[] | null {
  const turns = (body as { turns?: unknown } | null)?.turns;
  if (!Array.isArray(turns) || !turns.length) return null;
  const clean: Turn[] = [];
  for (const t of turns.slice(-8) as { role?: unknown; text?: unknown }[]) {
    if ((t?.role !== "user" && t?.role !== "assistant") || typeof t.text !== "string" || !t.text.trim()) return null;
    if (t.role === "user" && t.text.length > 500) return null;
    clean.push({ role: t.role, text: t.text.slice(0, 2000) });
  }
  while (clean.length && clean[0].role !== "user") clean.shift();
  return clean.length && clean[clean.length - 1].role === "user" ? clean : null;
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
/** Links in an answer may only lead to our own pages. */
export const safeHref = (h: string) => (/^\/(app|questions|legal)(\/[a-z0-9-]+)*(\?m=[a-z0-9-]+)?(#[a-z-]+)?$/.test(h) ? h : null);
