import type { FixedMarket } from "./fixed";
import type { FloatingPool } from "./floating";
import { day, fmtPct, fmtUsdCompact } from "./format";
import { type Week, weekFrom } from "./vaults";

/**
 * Bulan's picks of the week. The rules below decide, the same way for everyone, from seven days of real rates.
 * They know nothing about who is asking, so this is information and not personal advice.
 */
export const RULES = {
  /** The most a rate may be, in percent a year. Above this, the extra nearly always pays for extra risk. */
  top: 10,
  /** The most it may have moved in the week, in points. */
  swing: 1.5,
  fixed: { money: 5e6, soonest: 14, latest: 370 },
  floating: { money: 1e8, /** Days of history. */ age: 180, /** The most of the rate that may come from rewards. */ rewards: 0.2, /** Days you may have to wait to leave. */ wait: 7 },
} as const;
export type Chosen<T> = { of: T; week: Week; /** Days of history, for a floating one. */ age?: number };
export type FixedPick = Chosen<FixedMarket>;
export type FloatingPick = Chosen<FloatingPool>;
/** `best` has the highest seven-day average of those that passed. `deep` has the most money in it, when that's another one. */
export type Side<T> = { best: Chosen<T> | null; deep: Chosen<T> | null; /** How many were looked at, and how many passed. */ seen: number; passed: number };
export type Picks = { status: "live" | "unavailable"; fetchedAt: string; fixed: Side<FixedMarket>; floating: Side<FloatingPool> };

/** Days someone waits before they can leave, as the list itself says it. Null when it says nothing. */
export const waitOf = (note: string): number | null => { const m = /(\d{1,3})\s*-?\s*d(?:ays?)?\b/i.exec(note); return m ? Number(m[1]) : null; };
/** What can be checked without any history. Only these are worth asking the history of. */
export const mayFix = (m: FixedMarket) => m.kinds.includes("stable") && m.liquidity >= RULES.fixed.money && m.days >= RULES.fixed.soonest && m.days <= RULES.fixed.latest && m.fixed > 0 && m.fixed <= RULES.top;
export const mayFloat = (p: FloatingPool) => p.money >= RULES.floating.money && !p.rwa && p.rate > 0 && p.rate <= RULES.top && p.rewards <= p.rate * RULES.floating.rewards && (waitOf(p.note) ?? 0) <= RULES.floating.wait;
/** The first rule something breaks, in words that follow "because". Null when it passes what can be checked without its history. */
export const failFixed = (m: FixedMarket): string | null => { const r = RULES.fixed; return mayFix(m) ? null : !m.kinds.includes("stable") ? "it isn’t a dollar coin" : m.fixed > RULES.top ? `it’s over ${RULES.top}%` : m.liquidity < r.money ? `it holds only ${fmtUsdCompact(m.liquidity)}` : m.days < r.soonest ? `it ends in ${m.days} days` : m.days > r.latest ? "it runs for more than a year" : "it pays nothing"; };
export const failFloating = (p: FloatingPool): string | null => { const r = RULES.floating, wait = waitOf(p.note) ?? 0; return mayFloat(p) ? null : p.rate > RULES.top ? `it’s over ${RULES.top}%` : p.money < r.money ? `it holds only ${fmtUsdCompact(p.money)}` : p.rwa ? "it checks who you are first" : p.rewards > p.rate * r.rewards ? "much of it is paid in reward coins" : wait > r.wait ? `leaving can take ${wait} days` : "it pays nothing"; };
const steady = (w: Week) => w.hi - w.lo <= RULES.swing && w.avg <= RULES.top;

function choose<T extends { id: string }>(rows: readonly Chosen<T>[], seen: number, money: (x: T) => number): Side<T> {
  const byRate = [...rows].sort((a, b) => b.week.avg - a.week.avg), best = byRate[0] ?? null, deep = [...rows].sort((a, b) => money(b.of) - money(a.of))[0] ?? null;
  return { best, deep: deep && best && deep.of.id !== best.of.id ? deep : null, seen, passed: rows.length };
}
export const chooseFixed = (rows: readonly { of: FixedMarket; days: readonly number[] }[], seen: number) =>
  choose(rows.flatMap((r) => { const week = weekFrom(r.days); return mayFix(r.of) && week && steady(week) ? [{ of: r.of, week }] : []; }), seen, (m) => m.liquidity);
export const chooseFloating = (rows: readonly { of: FloatingPool; days: readonly number[] }[], seen: number) =>
  choose(rows.flatMap((r) => { const week = weekFrom(r.days); return mayFloat(r.of) && week && steady(week) && r.days.length >= RULES.floating.age ? [{ of: r.of, week, age: r.days.length }] : []; }), seen, (p) => p.money);

/** A market's daily fixed rate, oldest first, in percent. Pendle gives fractions. */
export function fixedDays(body: unknown): number[] {
  const rows = (body as { results?: unknown[] } | null)?.results;
  return Array.isArray(rows) ? (rows as Record<string, unknown>[]).map((r) => Number(r?.impliedApy ?? NaN) * 100).filter((n) => Number.isFinite(n) && n > 0 && n < 1_000) : [];
}
/** A floating rate's whole history, oldest first, in percent. */
export function floatingDays(body: unknown): number[] {
  const rows = (body as { data?: unknown[] } | null)?.data;
  return Array.isArray(rows) ? (rows as Record<string, unknown>[]).map((r) => (typeof r?.apy === "number" ? r.apy : NaN)).filter((n) => Number.isFinite(n) && n >= 0 && n < 1_000) : [];
}

const points = (n: number) => `${Math.abs(n).toFixed(2)} points`;
/** Why each one passed, with its own figures. */
export const whyFixed = (p: FixedPick): string[] => [`${fmtUsdCompact(p.of.liquidity)} in the market`, `Moved ${points(p.week.hi - p.week.lo)} in seven days`, `The rate can’t change until ${day(p.of.ends)}`];
export const whyFloating = (p: FloatingPick): string[] => { const wait = waitOf(p.of.note); return [`${fmtUsdCompact(p.of.money)} in it`, `Moved ${points(p.week.hi - p.week.lo)} in seven days`, p.of.rewards > 0 ? "Most of it is real income, not rewards" : "No reward tokens in the rate", wait ? `You wait up to ${wait} days to leave` : "No waiting time listed"]; };
/** Fixed or floating, in one or two plain sentences. */
export function versus(p: { fixed: { best: FixedPick | null }; floating: { best: FloatingPick | null } } | null): { ahead: "fixed" | "floating" | "level"; text: string } | null {
  const f = p?.fixed.best, g = p?.floating.best;
  if (!f || !g) return null;
  const gap = f.of.fixed - g.week.avg, until = day(f.of.ends);
  if (Math.abs(gap) < 0.25) return { ahead: "level", text: `They’re about level this week. Fixed keeps ${fmtPct(f.of.fixed)} until ${until}. Floating can change any day, and lets you leave sooner.` };
  return gap > 0
    ? { ahead: "fixed", text: `Fixed is ahead by ${points(gap)} this week, and it can’t drop before ${until}. Floating lets you leave sooner, at a rate that moves.` }
    : { ahead: "floating", text: `Floating is ahead by ${points(gap)} this week, but it can drop any day. Fixed keeps ${fmtPct(f.of.fixed)} until ${until}.` };
}

/** The rules in words, for the page and for the assistant. */
export const RULES_SAID: { both: string[]; fixed: string[]; floating: string[] } = {
  both: ["Coins that aim to stay at one dollar", `A rate of ${RULES.top}% or less. Above that, the extra nearly always pays for extra risk`, `Moved no more than ${RULES.swing} points in seven days`, "Then the highest seven-day average wins"],
  fixed: [`At least ${fmtUsdCompact(RULES.fixed.money)} in the market`, "Two weeks to a year left"],
  floating: [`At least ${fmtUsdCompact(RULES.floating.money)} in it`, "Running for six months or more", "At most a fifth of the rate comes from reward tokens", "Seven days or less to leave, and no identity check listed"],
};
