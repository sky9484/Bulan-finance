import { COINS3, pairOf, type Pair, type Sym3 } from "./pool3";
import type { Pool } from "./pools";

/**
 * Mainnet pools, grouped by the two coins in them. A pair can have several pools, so the list shows one line per pair and its best
 * pool: the highest fees among the ones with real money in them. A tiny pool can show a wild rate that nobody could earn.
 */
export type PairRow = { slug: string; name: string; a: string; b: string; same: boolean; pools: Pool[]; best: Pool; /** The best pool's fees, a year. */ fees: number; volume: number; money: number };
export type SortBy = "best" | "popular" | "money";
export const SORTS: readonly (readonly [SortBy, string])[] = [["best", "Best fees"], ["popular", "Most popular"], ["money", "Most money"]];
/** Under this, a pool can't be called the best of its pair unless there's nothing bigger. */
export const DEEP = 1_000_000;

export const slugOf = (a: string, b: string) => `${a}-${b}`.toLowerCase();
export function pairsOf(pools: readonly Pool[]): PairRow[] {
  const by = new Map<string, Pool[]>();
  for (const p of pools) by.set(p.name, [...(by.get(p.name) ?? []), p]);
  return [...by.values()].map((all) => {
    const deep = all.filter((p) => p.money >= DEEP), best = [...(deep.length ? deep : all)].sort((x, y) => y.fees - x.fees || y.money - x.money)[0], sum = (f: (p: Pool) => number) => all.reduce((n, p) => n + f(p), 0);
    return { slug: slugOf(best.a, best.b), name: best.name, a: best.a, b: best.b, same: best.same, best, fees: best.fees, volume: sum((p) => p.volume), money: sum((p) => p.money), pools: [...all].sort((x, y) => (x === best ? -1 : y === best ? 1 : y.money - x.money)) };
  });
}
/** Pairs with little money in them always come after the rest, whatever they promise. */
export function sortPairs(rows: readonly PairRow[], by: SortBy): PairRow[] {
  const thin = (r: PairRow) => (r.best.money < DEEP ? 1 : 0);
  return [...rows].sort((x, y) => (by === "popular" ? y.volume - x.volume : by === "money" ? y.money - x.money : thin(x) - thin(y) || y.fees - x.fees));
}

/** The test coins that stand in for a mainnet pair. Null when we have no test version of one of them. */
const TWIN: Record<string, Sym3> = { BNB: "BNB", USDT: "USDT", USDC: "USDC", BTCB: "BTC", SOL: "SOL" };
export function twinOf(a: string, b: string): Pair | null {
  const x = TWIN[a], y = TWIN[b];
  // Our own test USDT pairs start at 0.25%. The others start where such pairs usually are: 0.01% for two dollars, 0.05% for the rest.
  return x && y ? pairOf(COINS3[x], COINS3[y], x === "BNB" && y === "USDT" ? 2500 : COINS3[x].like === "usd" && COINS3[y].like === "usd" ? 100 : 500) : null;
}
