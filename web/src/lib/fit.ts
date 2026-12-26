import { atRate } from "./fixed";
import { day, fmtPct } from "./format";
import { type Facts, payer, type Thing } from "./skills";
import { billsRate, type Listed, rateOfFund, TREASURIES } from "./treasuries";

/**
 * "What fits 5,000 for one year?" Four answers go in, and the same rules decide for everybody who gives the same four. Bulan does the sums on
 * live rates and shows its working, with what could go wrong. It's information: we aren't a licensed adviser, and it never says "buy this".
 */
export type Leave = "any" | "end";
export type Care = "steady" | "more";
export type Ask = { amount: number; days: number; side: "conv" | "shariah"; /** Whether the money must be able to come out on any day. */ leave: Leave; /** Whether they'd rather sleep well, or take a bigger risk for more. */ care: Care };
export type Fit = {
  id: string; name: string; rate: number; /** What it adds by the end, in dollars, before network fees. */ earns: number; /** Days this rate lasts, when it ends before the time they gave. */ until: string | null;
  why: string[]; wrong: string; link: { label: string; href: string; out?: boolean };
  /** Null when it passes. Otherwise the one rule it broke, in words that follow the name. */
  fails: string | null; /** Its own manager has to approve you first, so it can't be done in Bulan. */ gate: string | null;
};
export type Answer = { ask: Ask; best: Fit | null; others: Fit[]; /** Government-bill funds that would fit once their own manager approves you. */ gated: Fit[]; /** The rest of the time, once a fixed rate has ended, is counted at this rate. */ after: number | null };
export const RULES_OF_FIT = [
  "Shariah or conventional first. That choice is yours, and it’s never crossed.",
  "If you may need the money any day, only places you can leave the same day.",
  "If you’d rather keep it steady, only open lending and government bills. No fixed-rate markets, and no coins that borrow to hold their value.",
  "Of what’s left, the highest seven-day average. If two are within 0.1 points, the one with more money in it.",
] as const;
/** Markets where the dollar is held up by a strategy, and not by dollars or bills. They pay more because more can go wrong. */
const STRATEGY = /usde\b|usdai|sai\b|usdu|crvusd|gho|usdd|resolv|usr\b|reusd|apyusd|apxusd|usual/i;
const VAULT_IDS = ["USDT", "USDC"] as const;

/** Every dollar place we can put a figure on, with the rule it breaks for this question. */
export function fitFor(ask: Ask, f: Facts, bills?: Record<string, Listed>): Answer {
  const none = { ask, best: null, others: [], gated: [], after: null };
  if (!(ask.amount > 0) || !(ask.days > 0) || ask.side === "shariah") return none;
  const back = payer({ kind: "vault", id: "USDT" }, f), after = back?.rate ?? null;
  const sum = (rate: number, left: number | null) => {
    const run = left === null ? ask.days : Math.min(left, ask.days), then = atRate(ask.amount, rate, run)!;
    return (run < ask.days && after !== null ? atRate(then, after, ask.days - run)! : then) - ask.amount;
  };
  const rows: (Fit & { money: number })[] = [], add = (t: Thing, id: string, leaves: boolean, steady: boolean) => {
    const p = payer(t, f); if (!p) return;
    const short = p.left !== null && p.left < ask.days, fails = ask.leave === "any" && !leaves ? (p.ends ? `pays its full rate only if you stay until ${day(p.ends)}` : "can make you wait before you leave") : ask.care === "steady" && !steady ? "takes more risk than you asked for" : null;
    rows.push({ id, name: p.name, rate: p.rate, earns: sum(p.rate, p.left), until: short ? p.ends : null, money: p.money ?? 0, fails, gate: null, link: p.link, wrong: p.wrong[0],
      why: [p.week ? `It averaged ${fmtPct(p.week.avg)} over seven days` : `It pays ${fmtPct(p.rate)} now`, p.left !== null ? `The rate can’t change until ${day(p.ends!)}` : leaves ? "You can leave the same day" : p.leave, ...(p.from ? [p.from.split(". ")[0].replace(/\.$/, "")] : [])] });
  };
  for (const id of VAULT_IDS) if (!f.open || f.open.includes(id)) add({ kind: "vault", id }, `vault-${id}`, true, true);
  add({ kind: "fixed", id: "" }, "fixed", false, false);
  const pool = f.picks?.floating.best?.of; if (pool) add({ kind: "floating", id: "" }, "floating", !/\d\s*-?\s*d(ays?)?\b/i.test(pool.note), !STRATEGY.test(`${pool.symbol} ${pool.where}`));
  const deep = f.picks?.floating.deep?.of; if (deep) add({ kind: "floating", id: deep.id }, "deep", !/\d\s*-?\s*d(ays?)?\b/i.test(deep.note), !STRATEGY.test(`${deep.symbol} ${deep.where}`));
  const gated = TREASURIES.filter((t) => t.home === "us").flatMap((t): (Fit & { money: number })[] => {
    const r = rateOfFund(t, bills); if (!r) return [];
    return [{ id: t.id, name: `${t.by} ${t.symbol}`, rate: r.rate, earns: sum(r.rate, null), until: null, money: r.money, fails: null, gate: t.who, link: { label: `Read ${t.by}’s rules`, href: t.link, out: true }, why: ["It holds short US government bills", `It pays ${fmtPct(r.rate)} now`], wrong: "Its manager has to approve you first, and can stop a wallet from moving the coin." }];
  });
  const order = (a: Fit & { money: number }, b: Fit & { money: number }) => (Math.abs(a.earns - b.earns) / ask.amount < (0.001 * ask.days) / 365 ? b.money - a.money : b.earns - a.earns);
  const pass = rows.filter((r) => !r.fails).sort(order), rest = rows.filter((r) => r.fails).sort(order);
  return { ask, best: pass[0] ?? null, others: [...pass.slice(1), ...rest], gated: gated.sort(order), after };
}
/** Why another one didn't come first, in one line. */
export const whyNot = (x: Fit, best: Fit | null): string => x.fails ? `It ${x.fails}.` : best ? (x.earns < best.earns ? `It would add ${(best.earns - x.earns).toLocaleString("en-US", { maximumFractionDigits: 0 })} less.` : "It pays about the same, with less money in it.") : "";
/** How the amount compares with what plain government bills pay today. */
export const beside = (ask: Ask, bills?: Record<string, Listed>) => { const r = billsRate(bills); return r === null ? null : { rate: r, earns: atRate(ask.amount, r, ask.days)! - ask.amount }; };
/** The four answers as they stand after the # in a link. That part of an address never leaves the browser. */
export function askIn(hash: string): Ask | null {
  const m = /^#?(\d{1,12}(?:\.\d{1,2})?)-(\d{1,5})-(conv|shariah)-(any|end)-(steady|more)$/.exec(hash);
  return m && Number(m[1]) > 0 && Number(m[2]) > 0 ? { amount: Number(m[1]), days: Number(m[2]), side: m[3] as Ask["side"], leave: m[4] as Leave, care: m[5] as Care } : null;
}
export const SPANS = [["30", "1 month"], ["182", "6 months"], ["365", "1 year"], ["1095", "3 years"]] as const;
