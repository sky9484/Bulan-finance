import { parseFixed, type FixedResult } from "../fixed";
import { parseFloating, type FloatingResult } from "../floating";
import { keep } from "../keep";
import { ownYields, parseMultiply, priced, swapLoss, unitsFor, wayOf, withCosts, type MultiplyResult, type Pair } from "../multiply";
import { parseListed, type TreasuryResult } from "../treasuries";
import { parseDepth, parsePools, type DepthResult, type PoolsResult } from "../pools";

/** All lists are kept for ten minutes and shared by the pages and the assistant, so we stay well inside each source's free limit. */
export const PENDLE = "https://api-v2.pendle.finance/core";
export const LLAMA = process.env.DEFILLAMA_YIELDS_URL || "https://yields.llama.fi";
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
  return { pools, own: ownYields(body), listed: parseListed(body), at: new Date().toISOString() };
}, 600_000, 60_000);
export const floatingPools = async (): Promise<FloatingResult> => {
  const l = await llama();
  return { status: "live", fetchedAt: l.at, pools: l.pools };
};

/** Government-bill funds, and what staking a coin pays. From the same list, so nothing extra is asked for. */
export const treasuryRates = async (): Promise<TreasuryResult> => {
  const l = await llama();
  return { status: "live", fetchedAt: l.at, pools: l.listed };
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

/** The list comes a thousand at a time, and the busiest pool had 21 pages on 25 Dec 2026. Half a list would put everyone's money in the wrong place, so it's all of it or nothing. */
const MOST_PAGES = 80;
async function everyTick(url: string) {
  const rows: unknown[] = [];
  for (let after = "", i = 0; i < MOST_PAGES; i++) {
    const page = (await getJson(url + (after && `?after=${encodeURIComponent(after)}`), 12_000)) as { rows?: unknown[]; hasNextPage?: boolean; endCursor?: string };
    rows.push(...(page.rows ?? []));
    if (!page.hasNextPage) return { rows };
    if (!page.endCursor) break;
    after = page.endCursor;
  }
  throw new Error("the list of price steps didn't end");
}
/** Where everyone's money sits in one pool. Only pools from the list above can be asked for, so nobody can use this to reach other addresses. */
const maps = new Map<string, () => Promise<DepthResult>>();
export async function poolDepth(id: string): Promise<DepthResult | null> {
  const pool = (await pancakePools()).pools.find((p) => p.id === id);
  if (!pool) return null;
  if (!pool.map) return { status: "live", id, steps: [] };
  let ask = maps.get(id);
  if (!ask) {
    const { kind } = pool.map;
    ask = keep(async () => {
      const now = (await pancakePools()).pools.find((p) => p.id === id) ?? pool;
      return { status: "live" as const, id, steps: parseDepth(await everyTick(`https://explorer.pancakeswap.com/api/cached/pools/ticks/${kind}/bsc/${id}`), now) };
    }, 600_000, 60_000);
    maps.set(id, ask);
  }
  return ask();
}

const LISTA = "https://api.lista.org/api/moolah/borrow/markets?page=1&pageSize=100&chain=bsc&sort=liquidity&order=desc";
/** Venus's own one-click contract on mainnet. It only stands in as the place a quote would be paid to. Nothing is ever sent. */
const ONE_CLICK = "0x03F079E809185a669Ca188676D0ADb09cbAd6dC1";
/** What it costs to turn $1,000 of each loan into the saved coin, from the swap service Venus's own app uses. Four at a time, and a missing answer stays missing. */
async function swapCosts(pairs: Pair[], venus: unknown): Promise<Map<string, number | null>> {
  const ways = [...new Set(pairs.map(wayOf))], lost = new Map<string, number | null>(ways.map((w) => [w, null])), stop = Date.now() + 9_000;
  const ask = async (way: string) => {
    const [give, get] = way.split(">").map((s) => priced(venus, s));
    if (!give || !get || Date.now() > stop) return;
    const amount = unitsFor(give, 1000);
    const q = new URLSearchParams({ chainId: "56", tokenInAddress: give.address, tokenOutAddress: get.address, slippagePercentage: "0.01", recipientAddress: ONE_CLICK, refundAddress: ONE_CLICK, deadlineTimestampSecs: String(Math.floor(Date.now() / 1000) + 1200), type: "exact-in", shouldTransferToReceiver: "true", exactAmountInMantissa: String(amount) });
    lost.set(way, swapLoss(await getJson(`https://api.venus.io/find-swap?${q}`, 6_000).catch(() => null), amount, give, get));
  };
  await Promise.all([0, 1, 2, 3].map(async () => { for (let w = ways.shift(); w; w = ways.shift()) await ask(w); }));
  return lost;
}
type Rates = Pick<MultiplyResult, "pairs" | "missing" | "fetchedAt"> & { venus: unknown; part?: true };
export const venusMarkets = keep(() => getJson("https://api.venus.io/markets/core-pool?chainId=56&limit=100", 15_000), 600_000, 60_000);
/** A source that doesn't answer takes its own pairs with it, and we name it. The rest still shows. */
const loopRates = keep(async (): Promise<Rates> => {
  const [venus, lista, own, groups] = await Promise.all([
    venusMarkets().catch(() => null),
    getJson(LISTA, 15_000).catch(() => null),
    llama().then((l) => l.own, () => null),
    getJson("https://api.venus.io/pools?chainId=56", 15_000).catch(() => null),
  ]);
  const pairs = parseMultiply(venus, lista, own, groups);
  if (!pairs.length) throw new Error("no pairs");
  return { venus, pairs, fetchedAt: new Date().toISOString(), missing: ([["Venus", venus], ["Lista", lista], ["DefiLlama", own]] as const).filter(([, got]) => !got).map(([name]) => name) };
}, 600_000, 60_000);
/** Coins that move need nothing but Venus's list. */
const moving = async (): Promise<Rates> => {
  const venus = await venusMarkets().catch(() => null), pairs = parseMultiply(venus, null, null).filter((p) => p.kind === "moves");
  return pairs.length ? { venus, pairs, fetchedAt: new Date().toISOString(), missing: [], part: true } : loopRates();
};
let costs: ReadonlyMap<string, number | null> = new Map();
const loopCosts = keep(async () => { const { pairs, venus } = await loopRates(); return (costs = await swapCosts(pairs, venus)); }, 600_000, 60_000);
/** With `all`, everything has been asked for. Without it, a slow source holds nobody up: after a second, you get the coins that move, and the swap costs we already know. */
export async function multiplyPairs(all: boolean): Promise<MultiplyResult> {
  const r = await (all ? loopRates() : Promise.race([loopRates(), new Promise((ok) => setTimeout(ok, 1_000)).then(moving)]));
  const { pairs, swaps } = withCosts(r.pairs, all ? await loopCosts() : costs);
  return { status: "live", fetchedAt: r.fetchedAt, missing: r.missing, pairs, swaps: all ? "done" : r.part ? "asking" : swaps };
}
