import { parseFixed, type FixedResult } from "../fixed";
import { parseFloating, type FloatingResult } from "../floating";
import { keep } from "../keep";

/** Both lists are kept for ten minutes and shared by the pages and the assistant, so we stay well inside each source's free limit. */
export const PENDLE = "https://api-v2.pendle.finance/core";
const LLAMA = process.env.DEFILLAMA_YIELDS_URL || "https://yields.llama.fi";
export async function getJson(url: string, ms: number): Promise<unknown> {
  const r = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
export const fixedMarkets = keep(async (): Promise<FixedResult> => {
  const markets = parseFixed(await getJson(`${PENDLE}/v1/markets/all?isActive=true`, 12_000));
  if (!markets.length) throw new Error("empty market list");
  return { status: "live", fetchedAt: new Date().toISOString(), markets };
}, 600_000, 60_000);
export const floatingPools = keep(async (): Promise<FloatingResult> => {
  const pools = parseFloating(await getJson(`${LLAMA}/pools`, 25_000));
  if (!pools.length) throw new Error("empty pool list");
  return { status: "live", fetchedAt: new Date().toISOString(), pools };
}, 600_000, 60_000);
