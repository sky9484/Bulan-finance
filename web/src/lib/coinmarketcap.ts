import type { Quote } from "./stocks";

type Money = { symbol?: string; price?: unknown; percent_change_24h?: unknown; market_cap?: unknown; last_updated?: unknown };
type Row = { id?: unknown; quote?: Money[] | Record<string, Money> };
const num = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? x : null);

/** Pure: a CoinMarketCap answer → quotes, matched by id. Anything missing or odd is left empty, never guessed. */
export function parseCmc<T extends { cmc: number }>(list: readonly T[], body: unknown, nowSec: number, label: (x: T) => { ticker: string; name: string }, maxAgeSec = 30 * 60): Quote[] {
  const data = (body as { data?: unknown } | null)?.data;
  const rows = (Array.isArray(data) ? data : data && typeof data === "object" ? Object.values(data) : []).flat() as Row[];
  return list.map((x) => {
    const q = rows.find((r) => r?.id === x.cmc)?.quote;
    const m = Array.isArray(q) ? q.find((y) => y?.symbol === "USD") : q?.USD;
    const price = num(m?.price);
    const ok = price !== null && price > 0;
    const at = ok && typeof m?.last_updated === "string" ? Date.parse(m.last_updated) / 1000 : NaN;
    const updatedAt = Number.isFinite(at) ? at : null;
    return { ...label(x), price: ok ? price : null, change24h: ok ? num(m?.percent_change_24h) : null, marketCap: ok ? num(m?.market_cap) || null : null, updatedAt, stale: !ok || updatedAt === null || nowSec - updatedAt > maxAgeSec };
  });
}
