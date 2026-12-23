/**
 * Any-chain deposits through NEAR Intents (1Click API). Only previews are requested: `dry` is always true, so
 * no deposit address is ever created. NEAR Intents has no testnet, so deposits stay closed until mainnet.
 */
export const ROUTES = [
  { id: "sol-usdc", chain: "Solana", symbol: "USDC", blockchain: "sol", refundTo: "So11111111111111111111111111111111111111112" },
  { id: "eth-usdc", chain: "Ethereum", symbol: "USDC", blockchain: "eth", refundTo: undefined },
  { id: "tron-usdt", chain: "Tron", symbol: "USDT", blockchain: "tron", refundTo: "T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb" },
] as const;
export type RouteId = (typeof ROUTES)[number]["id"];
export const routeById = (id: string | null) => ROUTES.find((r) => r.id === id);

export const MIN_QUOTE = 10;
export const MAX_QUOTE = 100_000;
/** Whole dollars only. Keeps the shared cache small and the request simple. */
export function parseQuoteAmount(raw: string | null): number | null {
  if (!raw || !/^\d{1,6}$/.test(raw)) return null;
  const n = Number(raw);
  return n >= MIN_QUOTE && n <= MAX_QUOTE ? n : null;
}

export type Quote1Click =
  | { status: "live"; route: RouteId; amountIn: string; amountOut: string; minOut: string | null; seconds: number; fetchedAt: string }
  | { status: "unavailable"; route: RouteId; error: string };

export type Token1Click = { assetId: string; decimals: number; blockchain: string; symbol: string };
export function findToken(list: unknown, blockchain: string, symbol: string): Token1Click | null {
  if (!Array.isArray(list)) return null;
  const t = (list as Partial<Token1Click>[]).find((x) => x?.blockchain === blockchain && x?.symbol === symbol);
  return t && typeof t.assetId === "string" && Number.isInteger(t.decimals) ? (t as Token1Click) : null;
}

/** Cut a decimal string to two places without rounding up. */
export function cut2(s: string): string {
  const [i, f = ""] = s.split(".");
  return `${BigInt(i).toLocaleString("en-US")}.${f.slice(0, 2).padEnd(2, "0")}`;
}

/** Pure: 1Click response → what the screen shows. Anything unexpected becomes "unavailable", never a guess. */
export function parseQuote(route: RouteId, body: unknown, fetchedAt: string, outDecimals = 18): Quote1Click {
  const q = (body as { quote?: Record<string, unknown> } | null)?.quote;
  const dec = (v: unknown): v is string => typeof v === "string" && /^\d+(\.\d+)?$/.test(v);
  if (!q || !dec(q.amountInFormatted) || !dec(q.amountOutFormatted) || typeof q.timeEstimate !== "number") {
    return { status: "unavailable", route, error: "No quote for this route right now." };
  }
  let minOut: string | null = null;
  if (typeof q.minAmountOut === "string" && /^\d+$/.test(q.minAmountOut)) {
    const p = q.minAmountOut.padStart(outDecimals + 1, "0");
    minOut = cut2(`${p.slice(0, -outDecimals)}.${p.slice(-outDecimals)}`);
  }
  return { status: "live", route, amountIn: cut2(q.amountInFormatted), amountOut: cut2(q.amountOutFormatted), minOut, seconds: Math.round(q.timeEstimate), fetchedAt };
}
