import { formatUnits } from "viem";
import { parseAmount } from "./format";
import { cut2 } from "./quotes";

/**
 * Any coin in, through NEAR Intents (1Click API). We only ever ask for a preview, so no deposit address is made and nothing can be
 * sent to it yet: NEAR Intents has no testnet. Once it opens, a deposit is a plain transfer to a one-time address, so any wallet
 * that can send the coin will do, and nothing has to be connected.
 */
export type CoinIn = { id: string; symbol: string; chain: string; on: string; decimals: number; price: number | null };

/** Chains where a deposit is a plain transfer, busiest first. A chain that isn't here is left out, never shown by its code name. */
export const CHAIN_NAMES: Record<string, string> = {
  sol: "Solana", eth: "Ethereum", btc: "Bitcoin", tron: "Tron", base: "Base", arb: "Arbitrum", op: "Optimism", pol: "Polygon", avax: "Avalanche", near: "NEAR", sui: "Sui", aptos: "Aptos", ton: "TON",
  xrp: "XRP Ledger", doge: "Dogecoin", ltc: "Litecoin", bch: "Bitcoin Cash", cardano: "Cardano", stellar: "Stellar", zec: "Zcash", dash: "Dash", hood: "Robinhood Chain", monad: "Monad", bera: "Berachain", plasma: "Plasma",
  xlayer: "X Layer", scroll: "Scroll", gnosis: "Gnosis", starknet: "Starknet", movement: "Movement", abs: "Abstract", fogo: "Fogo",
};
const ORDER = Object.keys(CHAIN_NAMES);
/** What people come with most. Shown as shortcuts, and first in their chain. */
export const POPULAR = ["sol:USDC", "sol:SOL", "tron:USDT", "eth:ETH", "btc:BTC", "base:USDC"];
const FIRST = ["USDC", "USDT", "ETH", "SOL", "BTC", "USDT0"];
export const keyOf = (c: Pick<CoinIn, "chain" | "symbol">) => `${c.chain}:${c.symbol}`;

/** The service's own list, tidied: known chains, real rows, no retired versions. Coins already on BNB aren't "from another chain". */
export function coinsIn(list: unknown): CoinIn[] {
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>(), out: CoinIn[] = [];
  for (const t of list as Record<string, unknown>[]) {
    const { assetId, symbol, blockchain, decimals, price } = t ?? {};
    if (typeof assetId !== "string" || typeof symbol !== "string" || typeof blockchain !== "string" || !Number.isInteger(decimals) || (decimals as number) < 0 || (decimals as number) > 36) continue;
    const on = Object.hasOwn(CHAIN_NAMES, blockchain) ? CHAIN_NAMES[blockchain] : null, name = blockchain === "near" && symbol === "wNEAR" ? "NEAR" : symbol.replace(/^\$/, "");
    if (!on || !/^[A-Za-z0-9.\-]{1,16}$/.test(name)) continue;
    const c: CoinIn = { id: assetId, symbol: name, chain: blockchain, on, decimals: decimals as number, price: typeof price === "number" && price > 0 ? price : null };
    if (seen.has(keyOf(c))) continue;
    seen.add(keyOf(c)); out.push(c);
  }
  const rank = (c: CoinIn) => { const i = FIRST.indexOf(c.symbol); return i < 0 ? FIRST.length : i; };
  return out.sort((a, b) => ORDER.indexOf(a.chain) - ORDER.indexOf(b.chain) || rank(a) - rank(b) || a.symbol.localeCompare(b.symbol));
}

/** Every word has to match the coin or its chain: "usdc sol", "bitcoin". An exact name comes first, on its own chain before others. */
export function findCoins(coins: CoinIn[], query: string): CoinIn[] {
  const words = query.toLowerCase().split(/[\s,/]+/).filter((w) => w && w !== "on");
  if (!words.length) return coins;
  const exact = (c: CoinIn) => { const s = c.symbol.toLowerCase(); return words.includes(s) ? (c.chain === s ? 0 : 1) : 2; };
  return coins.filter((c) => words.every((w) => c.symbol.toLowerCase().includes(w) || c.on.toLowerCase().includes(w) || c.chain === w)).sort((a, b) => exact(a) - exact(b));
}

/** What it can arrive as, on BNB Chain. */
export const ARRIVE = ["USDT", "USDC", "BNB"] as const;
export type Arrive = (typeof ARRIVE)[number];
export const isArrive = (x: string | null): x is Arrive => ARRIVE.includes(x as Arrive);
/** More than this in one go is a job for a desk, not a button. */
export const MOST_USD = 1_000_000;

/** A round amount worth about this many dollars, so picking bitcoin doesn't leave 500 of them in the box. */
export function startAmount(c: Pick<CoinIn, "price" | "decimals">, dollars = 500): string {
  if (!c.price) return "1";
  return Number((dollars / c.price).toPrecision(2)).toLocaleString("en-US", { useGrouping: false, maximumFractionDigits: Math.min(8, c.decimals) });
}
export const worth = (c: Pick<CoinIn, "price" | "decimals">, units: bigint) => (c.price === null ? null : Number(formatUnits(units, c.decimals)) * c.price);

/** The amount as it goes to the service, or the reason it can't. */
export function askable(c: CoinIn, typed: string): { units: bigint } | { why: string } {
  const units = parseAmount(typed, c.decimals);
  if (units === null) return { why: "Type an amount." };
  return (worth(c, units) ?? 0) > MOST_USD ? { why: `Up to $${MOST_USD.toLocaleString("en-US")} at a time.` } : { units };
}

export type QuoteIn = { status: "live"; out: string; least: string | null; seconds: number; fetchedAt: string } | { status: "unavailable"; error: string };

const cut = (s: string, to: Arrive) => { if (to !== "BNB") return cut2(s); const [i, f = ""] = s.split("."); return `${BigInt(i).toLocaleString("en-US")}.${f.slice(0, 5).padEnd(5, "0")}`; };
/** Pure: the service's answer, as the screen shows it. Anything unexpected is "unavailable", never a guess. */
export function readQuoteIn(body: unknown, to: Arrive, outDecimals: number, fetchedAt: string): QuoteIn {
  const q = (body as { quote?: Record<string, unknown> } | null)?.quote, out = q?.amountOutFormatted, least = q?.minAmountOut;
  if (!q || typeof out !== "string" || !/^\d+(\.\d+)?$/.test(out) || !(Number(out) > 0) || typeof q.timeEstimate !== "number" || !Number.isFinite(q.timeEstimate)) return { status: "unavailable", error: "No price for this right now." };
  return { status: "live", out: cut(out, to), least: typeof least === "string" && /^\d+$/.test(least) ? cut(formatUnits(BigInt(least), outDecimals), to) : null, seconds: Math.round(q.timeEstimate), fetchedAt };
}
/** What the service says when it won't quote, in words someone can act on. */
export function whyNot(message: string, c: CoinIn): string {
  const low = /too low.*?(\d+)\s*$/i.exec(message);
  if (low && BigInt(low[1]) > 0n) return `Too little for this one. Send at least ${formatUnits(BigInt(low[1]), c.decimals)} ${c.symbol}.`;
  if (/too low/i.test(message)) return "Too little for this one. Try a bigger amount.";
  if (/liquidity/i.test(message)) return "Nobody offers a price for that right now. Try another amount, or another coin.";
  return `No price for ${c.symbol} on ${c.on} right now.`;
}
/** 23 seconds, 14 minutes. */
export const howLong = (s: number) => (s < 90 ? `${s} seconds` : `${Math.round(s / 60)} minutes`);
