/** Pairs where you save one coin and borrow another, on BNB Chain. Pure: a broken row is dropped, never guessed. */
import { loopApy } from "./venus";

export type Pair = {
  id: string; save: string; borrow: string; where: "Venus" | "Lista"; kind: "usd" | "bnb" | "eth" | "moves"; earns: number; costs: number;
  /** The share of your savings you can borrow, and the share at which the lender can sell them. */
  limit: number; sale: number;
  /** The most we show. `result` is the yearly rate there, or at two times for a coin that moves. */
  times: number; result: number; plain: number; room: number; url: string;
  /** Venus gives a better limit to coins of the same kind, once you join their group. */
  group?: string;
  /** What the lender can keep on top when it sells, in percent. */
  extra?: number;
  /** One saved coin, in dollars. Only for coins that move. */
  price?: number;
  /** What you lose turning $1,000 of the loan into the saved coin, in percent. Below zero is a gain. `null`: we couldn't check. */
  swap: number | null;
};
/** `missing` names a source that didn't answer, so a short list is never passed off as the whole one. `swaps` says whether we're still asking what the swaps cost. */
export type MultiplyResult = { status: "live" | "unavailable"; fetchedAt: string; pairs: Pair[]; missing: (Pair["where"] | "DefiLlama")[]; swaps: "asking" | "done" };
type Kind = Pair["kind"];

/** What people save. `own` is the DefiLlama pool with the yield the coin earns by itself. */
const SAVE: Record<string, { kind: Exclude<Kind, "moves">; own?: string }> = {
  sUSDe: { kind: "usd", own: "66985a81-9c51-46ca-9977-42b4fe7bc6df" },
  USDC: { kind: "usd" },
  USDT: { kind: "usd" },
  slisBNB: { kind: "bnb", own: "50bb5f69-85ea-4f70-81da-3661a1633fc4" },
  wBETH: { kind: "eth", own: "566c64cb-c1ec-4027-bb67-1e9326d6d48a" },
};
/** The only DefiLlama rows we need to keep. */
export const ownYields = (llama: unknown) => ({ data: (((llama as { data?: unknown[] } | null)?.data ?? []) as { pool?: unknown; apy?: unknown }[]).filter((p) => Object.values(SAVE).some((s) => s.own && s.own === p?.pool)).map((p) => ({ pool: p.pool, apy: p.apy })) });
const BORROW: Record<string, Kind> = { USDT: "usd", USDC: "usd", U: "usd", BNB: "bnb", ETH: "eth" };
/** Coins whose price moves, bought with a dollar loan. */
const MOVES = ["BTCB", "ETH", "SOL", "BNB"], DOLLARS = ["USDC", "USDT"];
/** Less than this left to borrow and the pair isn't worth showing. */
const ROOM = 250_000;
/** We stay under 90% of the lender's limit, and never go past five times. */
export const SAFE = 0.9, MOST = 5, HOLD = 2;
/** Losing more than this just to get in means the coin is hardly traded on BNB. */
export const DEAR = 2;
export const hardToBuy = (p: Pair) => p.swap !== null && p.swap > DEAR;

const num = (x: unknown): number | null => {
  const n = typeof x === "string" && x.trim() ? Number(x) : x;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
};
/** The most we'd show for a limit, rounded down to a tenth. */
/** A coin's price in dollars. Cents matter until ten thousand, and nobody needs them after that. */
export const inDollars = (n: number) => n.toLocaleString("en-US", n >= 10_000 ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 2, maximumFractionDigits: n < 1 ? 4 : 2 });
/** Big coins have fallen this far, in percent, within a day. A loop that breaks sooner needs saying so. */
export const ONE_BAD_DAY = 20;
export const maxTimes = (limit: number) => Math.floor(Math.min(MOST, 1 / (1 - SAFE * limit)) * 10 + 1e-9) / 10;
/** The loan rate at which `times` earns exactly nothing. */
export const breakEven = (earns: number, times: number) => (times > 1 ? (times * earns) / (times - 1) : Infinity);
/** How far the saved coin can fall against the borrowed one, in percent, before the lender can sell it. */
export const dropToSale = (times: number, sale: number) => (times > 1 ? Math.max(0, (1 - (times - 1) / (times * sale)) * 100) : 100);
/** What $1 of your own becomes if the saved coin moves by `move` percent, before interest. `null` once the lender would have sold it. */
export const afterMove = (times: number, move: number, sale: number) => (times > 1 && -move >= dropToSale(times, sale) ? null : times * (1 + move / 100) - (times - 1));

type Terms = { limit: number; sale: number; extra?: number; group?: string };
function pair(save: string, borrow: string, where: Pair["where"], kind: Kind, earns: number, costs: number, t: Terms, room: number, url: string, price?: number): Pair | null {
  const times = maxTimes(t.limit);
  if (!(t.limit > 0 && t.limit < 1) || !(t.sale >= t.limit && t.sale < 1) || times <= 1 || room < ROOM || earns < 0 || costs < 0 || earns > 100 || costs > 100) return null;
  return { id: `${where}-${save}-${borrow}`.toLowerCase(), save, borrow, where, kind, earns, costs, ...t, times, result: loopApy(kind === "moves" ? HOLD : times, earns, costs), plain: earns, room, url, ...(price !== undefined && { price }), swap: null };
}

/* ---------- Venus's own lists ---------- */
type Row = Record<string, unknown>;
const share = (x: unknown) => { const n = num(x); return n === null ? null : n / 1e18; };
/** What the lender can keep on top, from 1.1e18 to 10. */
const extraOf = (x: unknown) => { const n = share(x); return n !== null && n >= 1 && n < 1.5 ? Math.round((n - 1) * 1000) / 10 : undefined; };
const venusRows = (venus: unknown): Row[] => { const r = (venus as { result?: unknown[] } | null)?.result; return Array.isArray(r) ? (r as Row[]).filter((m) => m && m.isListed === true && typeof m.underlyingSymbol === "string") : []; };
/** Venus lists BNB twice. The wrapped one is the one that loops and swaps can use. */
const finder = (rows: Row[]) => { const by = (s: string) => rows.find((m) => m.underlyingSymbol === s); return (s: string) => (s === "BNB" ? (by("WBNB") ?? by("BNB")) : by(s)); };

/** Better limits for two coins of the same kind, if Venus has a group with both in it. */
function grouped(pools: unknown, save: unknown, borrow: unknown): Terms | null {
  const list = (pools as { result?: unknown[] } | null)?.result;
  let best: Terms | null = null;
  for (const g of (Array.isArray(list) ? (list as Row[]) : []).flatMap((p) => (Array.isArray(p?.eModeGroups) ? (p.eModeGroups as Row[]) : []))) {
    if (!g || g.isActive !== true || typeof g.label !== "string" || !Array.isArray(g.eModeSettings)) continue;
    const at = (a: unknown) => (g.eModeSettings as Row[]).find((s) => s?.marketAddress === a);
    const s = at(save), limit = share(s?.collateralFactorMantissa), sale = share(s?.liquidationThresholdMantissa);
    if (s?.canBeCollateral === true && at(borrow)?.isBorrowable === true && limit !== null && sale !== null && limit > (best?.limit ?? 0)) best = { limit, sale, extra: extraOf(s.liquidationIncentiveMantissa), group: g.label };
  }
  return best;
}

export function parseMultiply(venus: unknown, lista: unknown, llama: unknown, pools: unknown = null): Pair[] {
  const own = new Map<string, number>();
  for (const p of ((llama as { data?: unknown[] } | null)?.data ?? []) as { pool?: unknown; apy?: unknown }[]) {
    const rate = num(p?.apy);
    if (typeof p?.pool === "string" && rate !== null && rate >= 0) own.set(p.pool, rate);
  }
  /** `null` when the coin's own yield is missing: then we can't say what it earns. */
  const base = (s: string) => (SAVE[s]?.own ? (own.get(SAVE[s].own!) ?? null) : 0);
  const out: Pair[] = [];
  const add = (p: Pair | null) => { if (p) out.push(p); };

  const by = finder(venusRows(venus)), page = "https://app.venus.io/#/core-pool?chainId=56";
  const one = (s: string, b: string, kind: Kind) => {
    const m = by(s), l = by(b), yieldOf = base(s), lent = num(m?.supplyApy), costs = num(l?.borrowApy), cash = num(l?.liquidityCents), cents = num(m?.tokenPriceCents), limit = share(m?.collateralFactorMantissa);
    if (!m || !l || m.canBeCollateral === false || l.isBorrowable !== true || yieldOf === null || lent === null || costs === null || cash === null || limit === null) return;
    // An answer without the second figure is old: the two used to be the same.
    const plain: Terms = { limit, sale: share(m.liquidationThresholdMantissa) ?? limit, extra: extraOf(m.liquidationIncentiveMantissa) }, better = kind === "moves" ? null : grouped(pools, m.address, l.address);
    if (kind === "moves" && !(cents !== null && cents > 0)) return;
    add(pair(s, b, "Venus", kind, yieldOf + lent, costs, better && better.limit > limit ? better : plain, cash / 100, page, kind === "moves" ? cents! / 100 : undefined));
  };
  for (const s of Object.keys(SAVE)) for (const b of Object.keys(BORROW)) if (BORROW[b] === SAVE[s].kind && b !== s) one(s, b, SAVE[s].kind);
  for (const s of MOVES) for (const b of DOLLARS) one(s, b, "moves");

  const lent = (lista as { data?: { list?: unknown[] } } | null)?.data?.list;
  if (Array.isArray(lent)) {
    const best = new Map<string, Pair>();
    for (const m of lent as Row[]) {
      const s = String(m?.collateral), b = String(m?.loan);
      const yieldOf = SAVE[s] ? base(s) : null;
      const limit = num(m?.lltv), rate = num(m?.rate), room = num(m?.liquidityUsd);
      // termType 1 is a loan with an end date, which is a different product.
      if (yieldOf === null || BORROW[b] !== SAVE[s].kind || s === b || m.termType === 1 || limit === null || rate === null || room === null) continue;
      const p = pair(s, b, "Lista", SAVE[s].kind, yieldOf, rate * 100, { limit, sale: limit }, room, "https://lista.org/lending");
      if (p && (best.get(p.id)?.result ?? -Infinity) < p.result) best.set(p.id, p);
    }
    out.push(...best.values());
  }
  return inOrder(out);
}
/** Best first. A pair whose swap we couldn't check comes after those we could, and one that loses you money going in comes last. */
export const inOrder = (pairs: Pair[]) => { const rank = (p: Pair) => (hardToBuy(p) ? 2 : p.swap === null ? 1 : 0); return [...pairs].sort((a, b) => rank(a) - rank(b) || b.result - a.result); };

/* ---------- what the swap really costs ---------- */
export const wayOf = (p: Pick<Pair, "save" | "borrow">) => `${p.borrow}>${p.save}`;
/** Adds the costs we already know. A swap nobody asked about yet isn't the same as one we couldn't check, so `swaps` tells them apart. */
export function withCosts(pairs: Pair[], known: ReadonlyMap<string, number | null>): Pick<MultiplyResult, "pairs" | "swaps"> {
  return { pairs: inOrder(pairs.map((p) => ({ ...p, swap: known.get(wayOf(p)) ?? null }))), swaps: pairs.every((p) => known.has(wayOf(p))) ? "done" : "asking" };
}
export type Priced = { address: string; decimals: number; usd: number };
/** Every coin on Venus's list that a pair needs, with its address and price. */
export function priced(venus: unknown, symbol: string): Priced | null {
  const m = finder(venusRows(venus))(symbol), usd = num(m?.tokenPriceCents), decimals = num(m?.underlyingDecimal), address = m?.underlyingAddress;
  return m && usd !== null && usd > 0 && decimals !== null && decimals >= 6 && decimals <= 18 && typeof address === "string" && /^0x[0-9a-fA-F]{40}$/.test(address) ? { address, decimals, usd: usd / 100 } : null;
}
/** Raw units of a coin for this many dollars. */
export const unitsFor = (c: Priced, usd: number) => BigInt(Math.round((usd / c.usd) * 1e6)) * 10n ** BigInt(c.decimals - 6);
/** From a real quote: how much less comes out than went in, in percent of its value. */
export function swapLoss(quote: unknown, amount: bigint, give: Priced, get: Priced): number | null {
  const q = (quote as { quotes?: { amountIn?: unknown; amountOut?: unknown }[] } | null)?.quotes?.[0], out = num(q?.amountOut);
  if (!q || out === null || out <= 0 || String(q.amountIn) !== String(amount)) return null;
  const loss = 100 - ((out / 10 ** get.decimals) * get.usd * 100) / ((Number(amount) / 10 ** give.decimals) * give.usd);
  return loss > -3 && loss <= 100 ? loss : null;
}
