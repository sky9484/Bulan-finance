import { parseFixed, type FixedResult } from "../fixed";
import { parseFloating, type FloatingResult } from "../floating";
import { keep } from "../keep";
import { ownYields, parseMultiply, type MultiplyResult } from "../multiply";
import { parsePools, type PoolsResult } from "../pools";

/** All lists are kept for ten minutes and shared by the pages and the assistant, so we stay well inside each source's free limit. */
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
/** DefiLlama's list is 13 MB, so it's read once and only the rows we use are kept. */
const llama = keep(async () => {
  const body = await getJson(`${LLAMA}/pools`, 25_000);
  const pools = parseFloating(body);
  if (!pools.length) throw new Error("empty pool list");
  return { pools, own: ownYields(body), at: new Date().toISOString() };
}, 600_000, 60_000);
export const floatingPools = async (): Promise<FloatingResult> => {
  const l = await llama();
  return { status: "live", fetchedAt: l.at, pools: l.pools };
};

const PANCAKE = "https://explorer.pancakeswap.com/api/cached/pools/list?chains=bsc&orderBy=tvlUSD";
const KINDS = "&protocols=v3&protocols=stable&protocols=infinityStable&protocols=infinityCl&tokens=56:";
/** USDT, USDC, BNB and USDD. Every pair we show has one of these, apart from pools with price bins, which come whole. */
const WITH = ["0x55d398326f99059fF775485246999027B3197955", "0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d", "0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c", "0x45e51bc23d592eb2dba86da3985299f7895d66ba"];
export const pancakePools = keep(async (): Promise<PoolsResult> => {
  const pools = parsePools(await Promise.all(["&protocols=infinityBin", ...WITH.map((t) => KINDS + t)].map((q) => getJson(PANCAKE + q, 15_000))));
  if (!pools.length) throw new Error("empty pool list");
  return { status: "live", fetchedAt: new Date().toISOString(), pools };
}, 600_000, 60_000);

const LISTA = "https://api.lista.org/api/moolah/borrow/markets?page=1&pageSize=100&chain=bsc&sort=liquidity&order=desc";
export const multiplyPairs = keep(async (): Promise<MultiplyResult> => {
  const [venus, lista, l] = await Promise.all([
    getJson("https://api.venus.io/markets/core-pool?chainId=56&limit=100", 15_000).catch(() => null),
    getJson(LISTA, 15_000).catch(() => null),
    llama(),
  ]);
  const pairs = parseMultiply(venus, lista, l.own);
  if (!pairs.length) throw new Error("no pairs");
  return { status: "live", fetchedAt: new Date().toISOString(), pairs, missing: [...(venus ? [] : ["Venus" as const]), ...(lista ? [] : ["Lista" as const])] };
}, 600_000, 60_000);
