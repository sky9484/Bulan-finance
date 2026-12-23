/** Pairs where you save one coin and borrow another of the same kind, on BNB Chain. Pure: a broken row is dropped, never guessed. */
import { loopApy } from "./venus";

export type Pair = { id: string; save: string; borrow: string; where: "Venus" | "Lista"; kind: "usd" | "bnb" | "eth"; earns: number; costs: number; limit: number; times: number; result: number; plain: number; room: number; url: string };
/** `missing` names a lender that didn't answer, so a short list is never passed off as the whole one. */
export type MultiplyResult = { status: "live" | "unavailable"; fetchedAt: string; pairs: Pair[]; missing: Pair["where"][] };
type Kind = Pair["kind"];

/** What people save. `own` is the DefiLlama pool with the yield the coin earns by itself. */
const SAVE: Record<string, { kind: Kind; own?: string }> = {
  sUSDe: { kind: "usd", own: "66985a81-9c51-46ca-9977-42b4fe7bc6df" },
  USDC: { kind: "usd" },
  USDT: { kind: "usd" },
  slisBNB: { kind: "bnb", own: "50bb5f69-85ea-4f70-81da-3661a1633fc4" },
  wBETH: { kind: "eth", own: "566c64cb-c1ec-4027-bb67-1e9326d6d48a" },
};
/** The only DefiLlama rows we need to keep. */
export const ownYields = (llama: unknown) => ({ data: (((llama as { data?: unknown[] } | null)?.data ?? []) as { pool?: unknown; apy?: unknown }[]).filter((p) => Object.values(SAVE).some((s) => s.own && s.own === p?.pool)).map((p) => ({ pool: p.pool, apy: p.apy })) });
const BORROW: Record<string, Kind> = { USDT: "usd", USDC: "usd", U: "usd", BNB: "bnb", ETH: "eth" };
/** Less than this left to borrow and the pair isn't worth showing. */
const ROOM = 250_000;
/** We stay under 90% of the lender's limit, and never go past five times. */
export const SAFE = 0.9, MOST = 5;

const num = (x: unknown): number | null => {
  const n = typeof x === "string" && x.trim() ? Number(x) : x;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
};
/** The most we'd show for a limit, rounded down to a tenth. */
export const maxTimes = (limit: number) => Math.floor(Math.min(MOST, 1 / (1 - SAFE * limit)) * 10 + 1e-9) / 10;
/** The loan rate at which `times` earns exactly nothing. */
export const breakEven = (earns: number, times: number) => (times > 1 ? (times * earns) / (times - 1) : Infinity);
/** How far the saved coin can fall against the borrowed one, in percent, before the lender can sell it. */
export const dropToSale = (times: number, limit: number) => (times > 1 ? Math.max(0, (1 - (times - 1) / (times * limit)) * 100) : 100);

function pair(save: string, borrow: string, where: Pair["where"], earns: number, costs: number, limit: number, room: number, url: string): Pair | null {
  const times = maxTimes(limit);
  if (!(limit > 0 && limit < 1) || times <= 1 || room < ROOM || earns < 0 || costs < 0 || earns > 100 || costs > 100) return null;
  return { id: `${where}-${save}-${borrow}`.toLowerCase(), save, borrow, where, kind: SAVE[save].kind, earns, costs, limit, times, result: loopApy(times, earns, costs), plain: earns, room, url };
}

export function parseMultiply(venus: unknown, lista: unknown, llama: unknown): Pair[] {
  const own = new Map<string, number>();
  for (const p of ((llama as { data?: unknown[] } | null)?.data ?? []) as { pool?: unknown; apy?: unknown }[]) {
    const rate = num(p?.apy);
    if (typeof p?.pool === "string" && rate !== null && rate >= 0) own.set(p.pool, rate);
  }
  /** `null` when the coin's own yield is missing: then we can't say what it earns. */
  const base = (s: string) => (SAVE[s].own ? (own.get(SAVE[s].own!) ?? null) : 0);
  const out: Pair[] = [];
  const add = (p: Pair | null) => { if (p) out.push(p); };

  const rows = (venus as { result?: unknown[] } | null)?.result;
  if (Array.isArray(rows)) {
    const markets = (rows as Record<string, unknown>[]).filter((m) => m && m.isListed === true && typeof m.underlyingSymbol === "string");
    const by = (s: string) => markets.find((m) => m.underlyingSymbol === s);
    for (const s of Object.keys(SAVE)) {
      const m = by(s), yieldOf = base(s), lent = num(m?.supplyApy), limit = num(m?.collateralFactorMantissa);
      if (!m || m.canBeCollateral === false || yieldOf === null || lent === null || limit === null) continue;
      for (const b of Object.keys(BORROW)) {
        if (BORROW[b] !== SAVE[s].kind || b === s) continue;
        const l = by(b), costs = num(l?.borrowApy), cash = num(l?.liquidityCents);
        if (!l || l.isBorrowable !== true || costs === null || cash === null) continue;
        add(pair(s, b, "Venus", yieldOf + lent, costs, limit / 1e18, cash / 100, "https://app.venus.io/#/core-pool?chainId=56"));
      }
    }
  }
  const lent = (lista as { data?: { list?: unknown[] } } | null)?.data?.list;
  if (Array.isArray(lent)) {
    const best = new Map<string, Pair>();
    for (const m of lent as Record<string, unknown>[]) {
      const s = String(m?.collateral), b = String(m?.loan);
      const yieldOf = SAVE[s] ? base(s) : null;
      const limit = num(m?.lltv), rate = num(m?.rate), room = num(m?.liquidityUsd);
      // termType 1 is a loan with an end date, which is a different product.
      if (yieldOf === null || BORROW[b] !== SAVE[s].kind || s === b || m.termType === 1 || limit === null || rate === null || room === null) continue;
      const p = pair(s, b, "Lista", yieldOf, rate * 100, limit, room, "https://lista.org/lending");
      if (p && (best.get(p.id)?.result ?? -Infinity) < p.result) best.set(p.id, p);
    }
    out.push(...best.values());
  }
  return out.sort((a, b) => b.result - a.result);
}
