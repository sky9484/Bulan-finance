import { type Address, isAddress, parseAbi, zeroAddress } from "viem";
import raw from "@/config/helpers.bscTestnet.json";
import { deployment } from "./deployment";
import { fmtAmount } from "./format";
import { type Coin3, type Held, isBnb, tickOf } from "./pool3";
import { fmtPrice, isEvery, type Range, sqrtAt } from "./range";

/**
 * Keeping an eye on price ranges. The app watches while it's open, and a small contract of ours, RangeKeeper, can move a range for
 * someone who isn't there. It has no owner and takes no fee, and it can only move what people put under its watch, within their limits.
 */
export const helperAbi = parseAbi([
  "error NotYours()", "error BadRule()", "error NotNow(uint8 why)", "error CostsTooMuch(uint256 before, uint256 afterwards)",
  "function watch(uint256 id, uint40 until, uint32 rest, uint16 maxLoss)",
  "function stop(uint256 id)",
  "function move(uint256 id) returns (uint256 newId)",
  "function moveMine(uint256 id, uint16 maxLoss) returns (uint256 newId)",
  "function moveTo(uint256 id, int24 lower, int24 upper, uint16 maxLoss) returns (uint256 newId)",
  "function ready(uint256 id) view returns (uint8)",
  "function rules(uint256 id) view returns (address owner, uint40 until, uint40 last, uint16 maxLoss, uint32 rest)",
  "function page(uint256 from, uint256 most) view returns (uint256[] ids, uint8[] whys)",
  "function count() view returns (uint256)",
]);
/** What the contract answers when asked if a position may be moved, in its own order. */
export const WHY = ["Ready", "NotWatched", "Ended", "NotYoursNow", "NoPermission", "Empty", "TooSoon", "InRange", "PriceJumping", "NoHistory"] as const;
export type Why = (typeof WHY)[number];
export const WHY_NOT: Record<Why, string> = {
  Ready: "It can do that now.", NotWatched: "Bulan isn’t watching this one.", Ended: "Your permission has ended.", NotYoursNow: "This position has a new owner.", NoPermission: "The helper has no permission any more.",
  Empty: "There’s nothing in it.", TooSoon: "It moved a short while ago and is resting.", InRange: "The price is in range.", PriceJumping: "The price is jumping. It waits until that settles.", NoHistory: "Someone just traded here. It waits five minutes, so nobody can trick it.",
};

/**
 * Somebody has to start each move, and that's `npm run helpers` on a server. Set "runs" to true in helpers.bscTestnet.json once it runs
 * day and night. Until then the app says it can be late, wherever it offers auto-rebalance.
 */
export const RUNS = raw.runs === true;
export const LATE = RUNS ? "" : " On testnet nobody watches day and night yet, so it can be late.";
export const LATE_MS = RUNS ? "" : " Di testnet belum ada yang berjaga siang dan malam, jadi ia boleh lewat.";

/** One set of limits for everyone. The app fills these in, and the contract would refuse anything looser than its own. */
export const RULE = { days: 30, rest: 6 * 3600 } as const;
/** The same words wherever auto-rebalance is offered. */
export const AUTO = {
  name: "Auto-rebalance", yes: "Auto-rebalance is on", no: "Swipe to auto-rebalance",
  byHand: "You move it yourself. Bulan tells you when the price is nearly out.",
  means: (maxLoss: number) => `If the price leaves your range, Bulan moves it back around the price. For ${RULE.days} days, at most once in ${RULE.rest / 3600} hours, and never for more than ${maxLoss / 100}% a move.${LATE}`,
} as const;
/**
 * Auto-rebalance isn't offered on a range this narrow. The helper online today sets the new range around the price of that very moment. On a
 * narrow range, somebody could push the price, start the move and trade against it, and take up to the owner's limit. A range that reaches
 * at least one and a half times the limit to each side is out of that reach. `maxLoss` is in hundredths of a percent, as in the contract.
 */
export const tooNarrow = (r: Range, maxLoss: number) => !isEvery(r) && r.lo > 0 && (Math.sqrt(r.hi / r.lo) - 1) * 10_000 < 1.5 * maxLoss;
export const NARROW = "This range is too narrow for auto-rebalance, so you move it yourself. Pick a wider one to use it.";
/** The end is a little under the longest the contract allows, so a slow signature still fits. */
export const untilWhen = (now = Date.now()) => Math.floor(now / 1000) + RULE.days * 86_400 - 600;

const clean = (x: unknown): Address | null => (typeof x === "string" && isAddress(x) && x !== zeroAddress ? x : null);
/** Null until someone has published the helper. */
export const HELPER: Address | null = raw.chainId === deployment.chainId ? clean(raw.ranges) : null;
export const cleanHelper = clean;

export type Rule = { until: number; last: number; maxLoss: number; rest: number };
/** A rule the contract gave back, or null when there's none, it has ended, or it belongs to someone else. */
export function ruleFrom(r: readonly [Address, number, number, number, number], me: Address, now = Date.now()): Rule | null {
  const [owner, until, last, maxLoss, rest] = r;
  return owner.toLowerCase() === me.toLowerCase() && until * 1000 > now ? { until, last, maxLoss, rest } : null;
}

export type Spot = "in" | "edge" | "out";
/** This close to either end, as a share of the whole range, counts as nearly out. */
export const EDGE = 0.1;
export function spotOf(h: Pick<Held, "lower" | "upper" | "now">): Spot {
  if (h.now < sqrtAt(h.lower) || h.now >= sqrtAt(h.upper)) return "out";
  const t = tickOf(h.now);
  return Math.min(t - h.lower, h.upper - t) < (h.upper - h.lower) * EDGE ? "edge" : "in";
}
export const SPOT: Record<Spot, { tag: string; line: string }> = {
  in: { tag: "Earning", line: "The price is in your range." },
  edge: { tag: "Nearly out", line: "The price is close to the end of your range. Past it, this earns nothing." },
  out: { tag: "Not earning", line: "The price left your range. This earns nothing until it comes back, or until you move the range." },
};
/** How your ranges in one pool are doing, in a few words. */
export function tally(spots: readonly Spot[]): string {
  const n = (s: Spot) => spots.filter((x) => x === s).length, out = n("out"), edge = n("edge");
  if (spots.length === 1) return out ? "It isn’t earning now." : edge ? "It’s earning, but nearly out." : "It’s earning.";
  if (!out && !edge) return spots.length === 2 ? "Both are earning." : "All of them are earning.";
  return `${[out && `${out} ${out === 1 ? "isn’t" : "aren’t"} earning`, edge && `${edge} ${edge === 1 ? "is" : "are"} nearly out`].filter(Boolean).join(", ")}.`;
}
/** How far the price still has to go to reach the nearest end, or how far past it is, in percent. */
export function toEdge(h: Pick<Held, "range">, price: number): number {
  const { lo, hi } = h.range, down = lo > 0 ? Math.abs(price / lo - 1) : Infinity, up = hi < Infinity ? Math.abs(hi / price - 1) : Infinity;
  return Math.min(down, up) * 100;
}
/* how amounts and ranges are written */
/** Enough figures to be useful, never so many that they can't be read. */
export const coins = (v: bigint, c: Coin3) => { const one = 10n ** BigInt(c.decimals), few = c.like === "usd" ? 2 : 4; return fmtAmount(v, c.decimals, v > 0n && v < one / 10n ** BigInt(few - 1) ? Math.min(c.decimals, 7) : few); };
export const symOf = (c: Coin3) => (isBnb(c) ? "test BNB" : `test ${c.sym}`);
/** Both coins of a pair, without the one there's none of. */
export const held = (p: Held["pair"], a: bigint, b: bigint) => ([[p.a, a], [p.b, b]] as const).filter(([, v]) => v > 0n).map(([c, v]) => `${coins(v, c)} ${isBnb(c) ? "tBNB" : c.sym}`).join(" and ") || "Nothing";
export const between = (r: Range, unit: string) => (isEvery(r) ? "Any price" : `${r.lo <= 0 ? "0" : fmtPrice(r.lo)} to ${r.hi === Infinity ? "any price" : fmtPrice(r.hi)} ${unit}`);

/** What a range holds in dollars, fees included, at 18 decimals. Undefined when one of its coins has no price. */
export function worthOf(h: Pick<Held, "pair" | "a" | "b" | "feeA" | "feeB">, usd: (c: Coin3) => number | undefined): bigint | undefined {
  const side = (c: Coin3, v: bigint) => { const p = usd(c); return p === undefined ? undefined : (Number(v) / 10 ** c.decimals) * p; };
  const a = side(h.pair.a, h.a + h.feeA), b = side(h.pair.b, h.b + h.feeB);
  return a === undefined || b === undefined || !Number.isFinite(a + b) ? undefined : BigInt(Math.round((a + b) * 1e6)) * 10n ** 12n;
}
