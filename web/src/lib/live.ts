"use client";
import { useQuery } from "@tanstack/react-query";
import { MARKETS, summarizeChart, unavailable, type MarketYield } from "./yields";
import type { RatePoint } from "./yields";
import type { FixedQuote, FixedResult } from "./fixed";
import type { FloatingResult } from "./floating";
import { COINS, parseCoins } from "./halal";
import type { MultiplyResult } from "./multiply";
import type { DepthResult, PoolsResult } from "./pools";
import { cgSimplePrice, parseAssets, parseStocks, STOCKS, ASSETS, type Quote } from "./stocks";
import { createPublicClient, fallback as viemFallback, http as viemHttp } from "viem";
import { bsc } from "viem/chains";
import type { Arrive, CoinIn, QuoteIn } from "./coinsIn";
import type { Quote1Click, RouteId } from "./quotes";
import { candlesUrl, parseCandles, type Candle, type CandlesResult, type Interval } from "./candles";
import { daysUrl, moveFrom, pricedBy, type Move, type MoveResult } from "./moves";
import { FX_URL, parseFx, type Fx, type FxResult } from "./fx";
import type { Picks } from "./picks";
import type { TreasuryResult } from "./treasuries";
import { type VaultId, type VaultRates, VAULTS } from "./vaults";
import { apyFromBlockRate, VENUS, VENUS_ASSETS, vTokenAbi, type VenusAsset } from "./venus";
import { ATLAS_FEEDS, BSC_MAINNET_RPCS, aggregatorV3Abi, decodeRound, type OnchainPrice } from "./atlas";


/**
 * Every live feed tries our server route first (cached, keeps API keys server-side), then a
 * public API straight from the browser if the server can't reach it. DefiLlama and CoinGecko allow
 * browser calls; CoinMarketCap doesn't, so the server asks it. If both fail, the UI shows "unavailable" — never a made-up number.
 */
const LLAMA = "https://yields.llama.fi";
const CG = "https://api.coingecko.com";
const now = () => Date.now() / 1000;

async function json(url: string) {
  const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`${url} → ${r.status}`);
  return r.json();
}

export type YieldsResult = { fetchedAt: string; via: "server" | "browser" | "mixed"; markets: MarketYield[] };

export async function loadYields(): Promise<YieldsResult> {
  let markets: MarketYield[] = MARKETS.map((m) => unavailable(m, "not loaded"));
  try {
    markets = ((await json("/api/yields")) as { markets: MarketYield[] }).markets;
  } catch {
    /* fall through to browser */
  }
  const missing = markets.filter((m) => m.status !== "live").map((m) => m.id);
  if (missing.length) {
    const fixed = await Promise.all(
      MARKETS.filter((m) => missing.includes(m.id)).map(async (m) => {
        try {
          return summarizeChart(m, await json(`${LLAMA}/chart/${m.pool}`));
        } catch (e) {
          return unavailable(m, e instanceof Error ? e.message : "fetch failed");
        }
      }),
    );
    markets = markets.map((m) => fixed.find((f) => f.id === m.id) ?? m);
  }
  const via = missing.length === 0 ? "server" : missing.length === MARKETS.length ? "browser" : "mixed";
  return { fetchedAt: new Date().toISOString(), via, markets };
}

export type LastTrade = { price: number; change: number; volume: number; at: number };
/** `source` is whoever really answered. `trades` holds the last trade on Binance, for shares only. */
export type PricesResult = { status: "live" | "unavailable"; via: "server" | "browser" | null; source: "CoinMarketCap" | "CoinGecko" | null; quotes: Quote[]; trades?: Record<string, LastTrade> };

async function loadPrices(route: string, ids: readonly string[], parse: (b: unknown, n: number) => Quote[]): Promise<PricesResult> {
  try {
    const body = (await json(route)) as PricesResult;
    if (body.status === "live") return body;
  } catch {
    /* fall through */
  }
  try {
    return { status: "live", via: "browser", source: "CoinGecko", quotes: parse(await json(CG + cgSimplePrice(ids)), now()) };
  } catch {
    return { status: "unavailable", via: null, source: null, quotes: parse(null, now()) };
  }
}

export const useYields = () => useQuery({ queryKey: ["yields"], queryFn: loadYields, refetchInterval: 5 * 60_000, staleTime: 60_000 });
export const useStocks = () =>
  useQuery({ queryKey: ["stocks"], queryFn: () => loadPrices("/api/stocks", STOCKS.map((s) => s.cg), parseStocks), refetchInterval: 60_000 });
export const ASSETS_ASK = { queryKey: ["assets"], queryFn: () => loadPrices("/api/market", ASSETS.map((a) => a.cg), parseAssets) } as const;
export const useAssets = () => useQuery({ ...ASSETS_ASK, refetchInterval: 60_000 });

/* ---------- The bars behind a stock chart, from Binance's public market data ---------- */

export async function loadCandles(ticker: string, i: Interval): Promise<Candle[]> {
  try {
    const body = (await json(`/api/candles?s=${ticker}&i=${i}`)) as CandlesResult;
    if (body.status === "live") return body.candles;
  } catch {
    /* fall through to the browser */
  }
  const c = parseCandles(await json(candlesUrl(ticker, i)));
  if (!c.length) throw new Error("No bars");
  return c;
}
export const useCandles = (ticker: string, i: Interval) => useQuery({ queryKey: ["candles", ticker, i], queryFn: () => loadCandles(ticker, i), refetchInterval: 15_000, staleTime: 10_000 });

/* ---------- On-chain stock prices: Atlas on BNB Chain mainnet, read directly by the browser ---------- */

// JSON-RPC batching groups the eth_calls into one HTTP request, but each stays a direct call to the feed.
// Do NOT enable `batch.multicall`: Atlas whitelist-mode feeds refuse reads that come through a contract.
const mainnet = createPublicClient({
  chain: bsc,
  transport: viemFallback(BSC_MAINNET_RPCS.map((u) => viemHttp(u, { batch: true, timeout: 8_000 }))),
});

export async function loadOnchainStocks(): Promise<OnchainPrice[]> {
  const t = now();
  return Promise.all(
    Object.entries(ATLAS_FEEDS).map(async ([ticker, f]) => {
      try {
        const raw = await mainnet.readContract({ address: f.feed, abi: aggregatorV3Abi, functionName: "latestRoundData" });
        return decodeRound(ticker, raw, t);
      } catch {
        return decodeRound(ticker, null, t);
      }
    }),
  );
}

/* ---------- Venus's real rates: BNB Chain mainnet, read directly by the browser ---------- */

export type VenusRates = Record<VenusAsset, { supply: number; borrow: number }>;
export async function loadVenusRates(): Promise<VenusRates> {
  const rate = async (a: VenusAsset, functionName: "supplyRatePerBlock" | "borrowRatePerBlock") =>
    apyFromBlockRate(await mainnet.readContract({ address: VENUS[a].mainnet, abi: vTokenAbi, functionName }));
  const rows = await Promise.all(VENUS_ASSETS.map(async (a) => [a, { supply: await rate(a, "supplyRatePerBlock"), borrow: await rate(a, "borrowRatePerBlock") }] as const));
  return Object.fromEntries(rows) as VenusRates;
}
export const useVenusRates = () => useQuery({ queryKey: ["venus-rates"], queryFn: loadVenusRates, refetchInterval: 5 * 60_000, staleTime: 60_000 });

/** What each vault's coin pays, today and over a week. If our server can't answer, the chain itself still knows today's rate. */
export async function loadVaultRates(): Promise<VaultRates> {
  try {
    const body = (await json("/api/vault-rates")) as VaultRates;
    if (body.status === "live") return body;
  } catch { /* ask the chain */ }
  const rows = await Promise.all(VAULTS.map(async (v) => [v.id, { now: await mainnet.readContract({ address: v.real, abi: vTokenAbi, functionName: "supplyRatePerBlock" }).then(apyFromBlockRate, () => null), week: null }] as const));
  if (rows.every(([, r]) => r.now === null)) throw new Error("No vault rates");
  return { status: "live", fetchedAt: new Date().toISOString(), rates: Object.fromEntries(rows) as VaultRates["rates"] };
}
/** The dollar in local money. Our server first, then the public rate list from this browser. Null when neither answers. */
export async function loadFx(): Promise<Fx | null> {
  try {
    const body = (await json("/api/fx")) as FxResult;
    if (body.fx) return body.fx;
  } catch { /* ask from here */ }
  try { return parseFx(await json(FX_URL)); } catch { return null; }
}
/** The last 90 days of one price. Our server first, then the public price list from this browser. Null when neither answers. */
export async function loadMove(id: string): Promise<Move | null> {
  try {
    const body = (await json(`/api/moves?s=${id}`)) as MoveResult;
    if (body.move) return body.move;
  } catch { /* ask from here */ }
  const p = pricedBy(id);
  if (!p) return null;
  try { return moveFrom(id, p.name, p.stock ? await loadCandles(id, "1d") : parseCandles(await json(daysUrl(p.pair!)))); } catch { return null; }
}
/** Bulan's picks of the week. The server works them out once an hour, the same ones for everyone. */
export const PICKS_ASK = { queryKey: ["picks"], queryFn: () => list<Picks>("/api/picks") } as const;
export const usePicks = () => useQuery({ ...PICKS_ASK, refetchInterval: 30 * 60_000, staleTime: 15 * 60_000 });
export const useVaultRates = () => useQuery({ queryKey: ["vault-rates"], queryFn: loadVaultRates, refetchInterval: 10 * 60_000, staleTime: 5 * 60_000 });

/* ---------- Any-chain quotes: our server asks NEAR Intents for a preview ---------- */

const read = async <T>(url: string): Promise<T> => { const r = await fetch(url, { signal: AbortSignal.timeout(25_000) }); if (!r.ok) throw new Error(`HTTP ${r.status}`); return (await r.json()) as T; };
/** Every coin someone can come in with. */
export const useCoinsIn = () => useQuery({ queryKey: ["coins-in"], queryFn: () => read<{ coins: CoinIn[] }>("/api/coins-in"), refetchInterval: 10 * 60_000, staleTime: 5 * 60_000 });
export const useQuoteIn = (a: { coin: string; to: Arrive; amount: string } | null) =>
  useQuery({ queryKey: ["quote-in", a], enabled: a !== null, queryFn: () => read<QuoteIn>(`/api/quote-in?${new URLSearchParams(a!)}`), refetchInterval: 60_000, staleTime: 25_000 });
export const useQuote = (route: RouteId | null, amount: number | null) =>
  useQuery({
    queryKey: ["quote", route, amount],
    enabled: route !== null && amount !== null,
    queryFn: async () => {
      const r = await fetch(`/api/quote?route=${route}&amount=${amount}`, { signal: AbortSignal.timeout(25_000) });
      if (!r.ok) throw new Error(`Quote HTTP ${r.status}`);
      return (await r.json()) as Quote1Click;
    },
    refetchInterval: 60_000,
    staleTime: 25_000,
  });

export const useOnchainStocks = () => useQuery({ queryKey: ["atlas"], queryFn: loadOnchainStocks, refetchInterval: 30_000 });

/* ---------- Ninety days of the Venus USDT rate, for the vault page ---------- */

export const useRateHistory = (coin: VaultId = "USDT") =>
  useQuery({
    queryKey: ["rate-history", coin],
    queryFn: async () => {
      const r = await fetch(`/api/rate-history?coin=${coin}`, { signal: AbortSignal.timeout(15_000) });
      if (!r.ok) throw new Error(`Rate history HTTP ${r.status}`);
      return (await r.json()) as { points: RatePoint[]; source: string; url: string; fetchedAt: string };
    },
    staleTime: 30 * 60_000,
  });

/* ---------- The Yield page: fixed rates from Pendle, floating ones from DefiLlama ---------- */

const list = async <T,>(url: string): Promise<T> => {
  const r = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!r.ok) throw new Error(`${url} HTTP ${r.status}`);
  const body = (await r.json()) as T & { status: string };
  if (body.status !== "live") throw new Error(`${url} unavailable`);
  return body;
};
export const useFixed = (enabled = true) => useQuery({ queryKey: ["fixed"], enabled, queryFn: () => list<FixedResult>("/api/fixed"), refetchInterval: 5 * 60_000, staleTime: 2 * 60_000 });
export const useFloating = (enabled = true) => useQuery({ queryKey: ["floating"], enabled, queryFn: () => list<FloatingResult>("/api/floating"), refetchInterval: 5 * 60_000, staleTime: 2 * 60_000 });
export const useTreasuries = (enabled = true) => useQuery({ queryKey: ["treasuries"], enabled, queryFn: () => list<TreasuryResult>("/api/treasuries"), refetchInterval: 5 * 60_000, staleTime: 2 * 60_000 });
export const COINS_ASK = { queryKey: ["coins"], queryFn: () => loadPrices("/api/coins", COINS.map((c) => c.cg), parseCoins) } as const;
export const useCoins = () => useQuery({ ...COINS_ASK, refetchInterval: 60_000 });
export const usePools = (enabled = true) => useQuery({ queryKey: ["pools"], enabled, queryFn: () => list<PoolsResult>("/api/pools"), refetchInterval: 5 * 60_000, staleTime: 2 * 60_000 });
export const usePoolDepth = (id: string | null) => useQuery({ queryKey: ["pool-depth", id], enabled: id !== null, queryFn: () => list<DepthResult>(`/api/pool-depth?id=${id}`), staleTime: 5 * 60_000 });
/** The rates come first. Asking what each swap costs can take several seconds, so that follows in a second answer. */
export function useMultiply() {
  const all = useQuery({ queryKey: ["multiply", "swaps"], queryFn: () => list<MultiplyResult>("/api/multiply?swaps=1"), refetchInterval: 5 * 60_000, staleTime: 2 * 60_000 });
  const first = useQuery({ queryKey: ["multiply"], enabled: !all.data, queryFn: () => list<MultiplyResult>("/api/multiply"), staleTime: 2 * 60_000 });
  const data = all.data ?? first.data;
  return { data, isError: all.isError && first.isError, asking: data?.swaps === "asking" && !all.isError };
}
export const useFixedQuote = (id: string | null, amount: number) =>
  useQuery({
    queryKey: ["fixed-quote", id, amount],
    enabled: id !== null,
    queryFn: async () => {
      const r = await fetch(`/api/fixed-quote?id=${id}&amount=${amount}`, { signal: AbortSignal.timeout(25_000) });
      if (!r.ok) throw new Error(`Quote HTTP ${r.status}`);
      return (await r.json()) as FixedQuote;
    },
    staleTime: 55_000,
  });
