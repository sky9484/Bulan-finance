/** Fixed-rate markets, read from Pendle's public list. Everything here is pure: a broken row is dropped, never guessed. */
export const CHAINS: Record<number, string> = { 1: "Ethereum", 56: "BNB", 143: "Monad", 196: "X Layer", 999: "Hyperliquid", 4663: "Robinhood Chain", 8453: "Base", 9745: "Plasma", 42161: "Arbitrum" };
/** The dollar coin a quote pays with on each chain. */
export const PAY_WITH: Record<number, { symbol: string; address: string; decimals: number }> = {
  1: { symbol: "USDC", address: "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48", decimals: 6 },
  56: { symbol: "USDT", address: "0x55d398326f99059ff775485246999027b3197955", decimals: 18 },
  143: { symbol: "USDC", address: "0x754704bc059f8c67012fed69bc8a327a5aafb603", decimals: 6 },
  196: { symbol: "USDG", address: "0x4ae46a509f6b1d9056937ba4500cb143933d2dc8", decimals: 6 },
  4663: { symbol: "USDG", address: "0x5fc5360d0400a0fd4f2af552add042d716f1d168", decimals: 6 },
  8453: { symbol: "USDC", address: "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913", decimals: 6 },
  9745: { symbol: "USDT0", address: "0xb8ce59fc3717ada4c02eadf9682a9e934f625ebb", decimals: 6 },
  42161: { symbol: "USDC", address: "0xaf88d065e77c8cc2239327c5edb3a432268e5831", decimals: 6 },
};
export const QUOTE_SIZES = [100, 1000, 10000] as const;
/** Below this, one order can move the price, so a market never appears among the best. */
export const DEEP = 1_000_000;
export const THIN = 250_000;
export const HIGH = 15;

export type Kind = "stable" | "rwa" | "stock" | "crypto";
export type FixedMarket = {
  id: string; chainId: number; chain: string; address: string; pt: string;
  name: string; by: string; kinds: Kind[]; ends: string; days: number; listed: string | null;
  /** All rates are a year, in percent. */
  fixed: number; floating: number | null; pool: number | null; poolMax: number | null; fees: number | null; rewards: number | null;
  /** What one dollar of yield tokens controls, and what it would earn a year if today's rate held. */
  times: number | null; yieldOnly: number | null;
  liquidity: number; url: string;
};
export type FixedResult = { status: "live" | "unavailable"; fetchedAt: string; markets: FixedMarket[] };

const DAY = 86_400_000;
const num = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) ? x : null);
const pct = (x: unknown): number | null => { const n = num(x); return n === null ? null : n * 100; };
const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const text = (x: unknown, max: number) => (typeof x === "string" ? x.replace(/[^\p{L}\p{N} .,&()+/_₮'’:-]/gu, "").trim().slice(0, max) : "");

export function parseFixed(body: unknown, now = Date.now()): FixedMarket[] {
  const rows = (body as { markets?: unknown[] } | null)?.markets;
  if (!Array.isArray(rows)) return [];
  const out: FixedMarket[] = [];
  for (const raw of rows) {
    const m = raw as Record<string, unknown> | null;
    const d = m?.details as Record<string, unknown> | undefined;
    const chainId = num(m?.chainId), chain = chainId === null ? undefined : CHAINS[chainId];
    const address = m?.address, pt = typeof m?.pt === "string" ? m.pt.split("-")[1] : undefined;
    const end = typeof m?.expiry === "string" ? Date.parse(m.expiry) : NaN;
    const fixed = pct(d?.impliedApy), liquidity = num(d?.liquidity), name = text(m?.name, 24);
    if (!m || !d || chainId === null || !chain || typeof address !== "string" || !ADDRESS.test(address) || !pt || !ADDRESS.test(pt)) continue;
    if (!name || fixed === null || fixed <= 0 || liquidity === null || !(end - now > DAY)) continue;
    const tags = Array.isArray(m.categoryIds) ? m.categoryIds : [];
    const kinds: Kind[] = [];
    if (tags.includes("stables")) kinds.push("stable");
    if (tags.includes("rwa")) kinds.push("rwa");
    if (tags.includes("stocks")) kinds.push("stock");
    if (!kinds.length) kinds.push("crypto");
    const days = Math.round((end - now) / DAY);
    // A full token pays 1 at the end. Its price today is 1 / (1 + rate)^years, and the rest is the yield's price.
    const yieldPrice = 1 - (1 + fixed / 100) ** (-(end - now) / DAY / 365);
    out.push({
      id: `${chainId}-${address.toLowerCase()}`, chainId, chain, address: address.toLowerCase(), pt: pt.toLowerCase(),
      name, by: text(m.protocol, 32), kinds, ends: new Date(end).toISOString().slice(0, 10), days,
      listed: typeof m.timestamp === "string" && !Number.isNaN(Date.parse(m.timestamp)) ? m.timestamp.slice(0, 10) : null,
      fixed, floating: pct(d.underlyingApy), pool: pct(d.aggregatedApy), poolMax: pct(d.maxBoostedApy), fees: pct(d.swapFeeApy), rewards: pct(d.pendleApy),
      times: yieldPrice > 0.0005 ? 1 / yieldPrice : null, yieldOnly: pct(d.ytFloatingApy),
      liquidity, url: `https://app.pendle.finance/trade/markets/${address.toLowerCase()}/swap?view=pt`,
    });
  }
  return out.sort((a, b) => b.liquidity - a.liquidity);
}

export type Sort = "money" | "rate" | "soon";
export const highestFixed = (m: FixedMarket[], n = 3) => m.filter((x) => x.liquidity >= DEEP && x.kinds.includes("stable")).sort((a, b) => b.fixed - a.fixed).slice(0, n);
export const justListed = (m: FixedMarket[], n = 3, now = Date.now()) =>
  m.filter((x) => x.listed && now - Date.parse(x.listed) < 45 * DAY && x.liquidity >= THIN).sort((a, b) => (a.listed! < b.listed! ? 1 : -1)).slice(0, n);
export const deepest = (m: FixedMarket[], n = 3) => [...m].sort((a, b) => b.liquidity - a.liquidity).slice(0, n);

export type FixedQuote =
  | { status: "live"; id: string; pay: number; token: string; get: number; asset: string; worth: number | null; at: string }
  | { status: "unavailable"; id: string; error: string };

/** Turns a raw token amount into a number we can print, keeping six decimals. */
export function toNumber(amount: unknown, decimals: unknown): number | null {
  if (typeof amount !== "string" || !/^\d{1,60}$/.test(amount) || typeof decimals !== "number" || decimals < 0 || decimals > 36) return null;
  const s = amount.padStart(decimals + 1, "0");
  return Number(`${s.slice(0, s.length - decimals)}.${s.slice(s.length - decimals).slice(0, 6) || "0"}`);
}
export function parseFixedQuote(id: string, pay: number, token: string, market: unknown, body: unknown, at: string): FixedQuote {
  const m = market as { pt?: { address?: string; decimals?: number }; accountingAsset?: { symbol?: string; price?: { usd?: number } } } | null;
  const r = (body as { routes?: { outputs?: { token?: string; amount?: string }[] }[] } | null)?.routes?.[0];
  const got = r?.outputs?.find((o) => o.token?.toLowerCase() === m?.pt?.address?.toLowerCase());
  const get = toNumber(got?.amount, m?.pt?.decimals), asset = text(m?.accountingAsset?.symbol, 16);
  if (!get || !asset) return { status: "unavailable", id, error: "No quote for this market right now." };
  const price = num(m?.accountingAsset?.price?.usd);
  return { status: "live", id, pay, token, get, asset, worth: price === null ? null : get * price, at };
}
export const parseSize = (x: string | null): number | null => { const n = Number(x); return (QUOTE_SIZES as readonly number[]).includes(n) ? n : null; };

/** What an amount becomes by the end date if a yearly rate holds. Pendle's yearly rates compound, so this does too. */
export const atRate = (size: number, rate: number | null, days: number) => (rate === null || rate <= -100 ? null : size * (1 + rate / 100) ** (days / 365));

/** The yearly rate of what you'd really get back. Pendle's own "effective" rate leaves out the swap into the market's coin, so it can read 4.5% on a trade that loses money. */
export const yearly = (pay: number, back: number | null, days: number) => (back === null || pay <= 0 || back < 0 || days <= 0 ? null : ((back / pay) ** (365 / days) - 1) * 100);
