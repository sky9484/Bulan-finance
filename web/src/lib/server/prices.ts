import { candlesUrl, pairOf, parseCandles, type Candle, type Interval } from "../candles";
import { parseCmc } from "../coinmarketcap";
import { COINS } from "../halal";
import { keep } from "../keep";
import { ASSETS, cgSimplePrice, parseCoinGecko, STOCKS, type Quote } from "../stocks";

/**
 * Prices, from CoinMarketCap first. It works without a key but allows very few calls, so a free COINMARKETCAP_API_KEY makes it
 * steady. When it doesn't answer, CoinGecko does, and the page always names the one that did. One request covers every page.
 */
const LISTS = [STOCKS, ASSETS, COINS] as const;
const CMC_IDS = [...new Set(LISTS.flatMap((l) => l.map((x) => x.cmc)))];
const CG_IDS = [...new Set(LISTS.flatMap((l) => l.map((x) => x.cg)))];

let waitUntil = 0;
const cmc = keep(async () => {
  if (Date.now() < waitUntil) throw new Error("waiting");
  const key = process.env.COINMARKETCAP_API_KEY;
  const r = await fetch(`https://pro-api.coinmarketcap.com${key ? "" : "/public-api"}/v3/cryptocurrency/quotes/latest?skip_invalid=true&id=${CMC_IDS.join(",")}`, {
    headers: key ? { "X-CMC_PRO_API_KEY": key } : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(6000),
  });
  if (!r.ok) {
    waitUntil = Date.now() + Math.min(300, Math.max(30, Number(r.headers.get("retry-after")) || 60)) * 1000;
    console.warn("[coinmarketcap] HTTP", r.status);
    throw new Error(`HTTP ${r.status}`);
  }
  return (await r.json()) as unknown;
}, process.env.COINMARKETCAP_API_KEY ? 60_000 : 120_000, 45_000);

const coingecko = keep(async () => {
  const key = process.env.COINGECKO_API_KEY;
  const r = await fetch(`https://api.coingecko.com${cgSimplePrice(CG_IDS)}`, { headers: key ? { "x-cg-demo-api-key": key } : undefined, cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!r.ok) { console.warn("[coingecko] HTTP", r.status); throw new Error(`HTTP ${r.status}`); }
  return (await r.json()) as unknown;
}, 60_000, 30_000);

export type Priced = { status: "live" | "unavailable"; via: "server" | null; source: "CoinMarketCap" | "CoinGecko" | null; quotes: Quote[] };
export async function prices<T extends { cmc: number; cg: string }>(list: readonly T[], label: (x: T) => { ticker: string; name: string }): Promise<Priced> {
  const now = () => Date.now() / 1000;
  try {
    const quotes = parseCmc(list, await cmc(), now(), label);
    if (quotes.some((q) => !q.stale)) return { status: "live", via: "server", source: "CoinMarketCap", quotes };
  } catch { /* the backup is next */ }
  try {
    const quotes = parseCoinGecko(list, await coingecko(), now(), label);
    if (quotes.some((q) => q.price !== null)) return { status: "live", via: "server", source: "CoinGecko", quotes };
  } catch { /* neither answered */ }
  return { status: "unavailable", via: null, source: null, quotes: parseCmc(list, null, now(), label) };
}

/* ---------- the last real trade, from Binance's public market data: a check that doesn't depend on either price list ---------- */
export type Trade = { price: number; change: number; volume: number; at: number };
export function parseTrades(body: unknown): Record<string, Trade> {
  const out: Record<string, Trade> = {};
  for (const r of (Array.isArray(body) ? body : []) as Record<string, unknown>[]) {
    const t = STOCKS.find((s) => pairOf(s.ticker) === r?.symbol)?.ticker;
    const [price, change, volume, at] = [r?.lastPrice, r?.priceChangePercent, r?.quoteVolume, r?.closeTime].map(Number);
    if (t && price > 0 && [change, volume, at].every(Number.isFinite)) out[t] = { price, change, volume, at: at / 1000 };
  }
  return out;
}
export const lastTrades = keep(async () => {
  const r = await fetch(`https://data-api.binance.vision/api/v3/ticker/24hr?symbols=${encodeURIComponent(JSON.stringify(STOCKS.map((s) => pairOf(s.ticker))))}`, { cache: "no-store", signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const t = parseTrades(await r.json());
  if (!Object.keys(t).length) throw new Error("no trades");
  return t;
}, 15_000, 15_000);

/* ---------- the bars behind the chart, one short cache for each share and interval ---------- */
const bars = new Map<string, () => Promise<Candle[]>>();
/** Callers check `ticker` and `i` against our own lists first, so this map can never grow past them. */
export function candles(ticker: string, i: Interval): Promise<Candle[]> {
  const id = `${ticker} ${i}`;
  let get = bars.get(id);
  if (!get) bars.set(id, (get = keep(async () => {
    const r = await fetch(candlesUrl(ticker, i), { cache: "no-store", signal: AbortSignal.timeout(7000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const c = parseCandles(await r.json());
    if (!c.length) throw new Error("no bars");
    return c;
  }, 10_000, 10_000)));
  return get();
}
