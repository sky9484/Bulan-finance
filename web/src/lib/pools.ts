import { MAX_TICK, priceAt, type Step } from "./range";

/** PancakeSwap pools on BNB Chain, from its public list. Pure: only coins we know, and a broken row is dropped, never guessed. */
export type PoolShape = "bins" | "range" | "stable";
export type Pool = {
  id: string; name: string; a: string; b: string; shape: PoolShape; same: boolean; tier: number | null; fees: number; volume: number; money: number; url: string;
  /** What one `a` costs in `b`, and what one `b` is worth in dollars. Null when the list doesn't say. */
  price: number | null; usd: number | null;
  /** Where its price steps can be read, if anywhere. */
  map: { kind: "v3" | "infinityCl"; turned: boolean; power: number; shift: number } | null;
};
export type PoolsResult = { status: "live" | "unavailable"; fetchedAt: string; pools: Pool[] };
export type DepthResult = { status: "live" | "unavailable"; id: string; steps: Step[] };

/** Known by contract address, because anyone can make a token called "USDT". From Venus's own market list; USDD from CoinGecko. */
const COINS: Record<string, { sym: string; usd?: true }> = {
  "0x55d398326f99059ff775485246999027b3197955": { sym: "USDT", usd: true },
  "0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d": { sym: "USDC", usd: true },
  "0x8d0d000ee44948fc98c9b98a4fa4921476f08b0d": { sym: "USD1", usd: true },
  "0xce24439f2d9c6a2289f741120fe202248b666666": { sym: "U", usd: true },
  "0xc5f0f7b66764f6ec8c8dff7ba683102295e16409": { sym: "FDUSD", usd: true },
  "0x0782b6d8c4551b9760e74c0545a9bcd90bdc41e5": { sym: "lisUSD", usd: true },
  "0x1af3f329e8be154074d8769d1ffa4ee058b1dbc3": { sym: "DAI", usd: true },
  "0x45e51bc23d592eb2dba86da3985299f7895d66ba": { sym: "USDD", usd: true },
  "0xbb4cdb9cbd36b01bd1cbaebf2de08d9173bc095c": { sym: "BNB" },
  "0x0000000000000000000000000000000000000000": { sym: "BNB" },
  "0xb0b84d294e0c75a6abe60171b70edeb2efd14a1b": { sym: "slisBNB" },
  "0x7130d2a12b9bcbfae4f2634d864a1ee1ce3ead9c": { sym: "BTCB" },
  "0x2170ed0880ac9a755fd29b2688956bd959f933f8": { sym: "ETH" },
  "0x570a5d26f7765ecb712c0924e4de545b89fd43df": { sym: "SOL" },
};
/** Every coin name we know, once. */
export const SYMBOLS = [...new Set(Object.values(COINS).map((c) => c.sym))];
const SHAPE: Record<string, PoolShape> = { infinityBin: "bins", infinityCl: "range", v3: "range", stable: "stable", infinityStable: "stable" };
export const SHAPE_NAME: Record<PoolShape, string> = { bins: "Price bins", range: "Price range", stable: "Stable pool" };
/** Bin pools on BNB are small, so they show from a lower amount and carry a "Thin" label. */
const LEAST: Record<PoolShape, number> = { bins: 50_000, range: 250_000, stable: 250_000 };
export const POOL_THIN = 1_000_000;

const num = (x: unknown): number | null => {
  const n = typeof x === "string" && x.trim() ? Number(x) : x;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
};
const STEADY = new Set(["slisBNB/BNB"]);

export function parsePools(bodies: unknown[]): Pool[] {
  const out = new Map<string, Pool>();
  for (const body of bodies) {
    const rows = (body as { rows?: unknown[] } | null)?.rows;
    if (!Array.isArray(rows)) continue;
    for (const raw of rows) {
      const p = raw as { id?: unknown; protocol?: unknown; tvlUSD?: unknown; volumeUSD24h?: unknown; apr24h?: unknown; feeTier?: unknown; isDynamicFee?: unknown; token0?: { id?: unknown; decimals?: unknown }; token1?: { id?: unknown; decimals?: unknown }; token0Price?: unknown; token1Price?: unknown; tvlToken0?: unknown; tvlToken1?: unknown } | null;
      const shape = SHAPE[String(p?.protocol)];
      const coin = (t?: { id?: unknown }) => (typeof t?.id === "string" ? COINS[t.id.toLowerCase()] : undefined);
      const x = coin(p?.token0), y = coin(p?.token1);
      const money = num(p?.tvlUSD), volume = num(p?.volumeUSD24h), apr = num(p?.apr24h), tier = num(p?.feeTier);
      if (!p || !shape || !x || !y || x.sym === y.sym || money === null || volume === null || apr === null) continue;
      if (typeof p.id !== "string" || !/^0x[0-9a-f]{40}([0-9a-f]{24})?$/i.test(p.id) || money < LEAST[shape] || volume < 0 || apr < 0 || apr > 5) continue;
      // The coin people measure in goes second: dollars first of all, then BNB.
      const flip = (!!x.usd && !y.usd) || (!x.usd && !y.usd && x.sym === "BNB");
      const [a, b] = flip ? [y, x] : [x, y];
      const name = `${a.sym}/${b.sym}`;
      // PancakeSwap's "token0Price" is what one token1 costs in token0, and the other way round.
      const cost = num(flip ? p.token0Price : p.token1Price), price = cost !== null && cost > 0 ? cost : null;
      const [heldA, heldB] = [num(flip ? p.tvlToken1 : p.tvlToken0), num(flip ? p.tvlToken0 : p.tvlToken1)];
      const all = price !== null && heldA !== null && heldB !== null ? heldA * price + heldB : 0;
      const d0 = num(p.token0?.decimals), d1 = num(p.token1?.decimals), kind = p.protocol === "v3" || p.protocol === "infinityCl" ? p.protocol : null;
      out.set(p.id.toLowerCase(), {
        id: p.id.toLowerCase(), name, a: a.sym, b: b.sym, shape,
        same: (!!a.usd && !!b.usd) || STEADY.has(name),
        tier: p.isDynamicFee === true || !tier ? null : tier / 10_000,
        fees: apr * 100, volume, money, url: `https://pancakeswap.finance/liquidity/pool/bsc/${p.id}`,
        price, usd: b.usd ? 1 : all > 0 ? money / all : null,
        map: kind && d0 !== null && d1 !== null ? { kind, turned: flip, power: (d0 + d1) / 2, shift: d0 - d1 } : null,
      });
    }
  }
  return [...out.values()].sort((m, n) => n.money - m.money);
}

type Part = { from: number; to: number; l: number };
/** Near today's price every step counts. Further away than this, steps closer than `APART` are put together. */
const CLOSE = 1.1, APART = 1.002;
/** What a stretch of prices holds for each unit of liquidity: the second coin below today's price, the first one above it. */
const holds = (x: Part, now: number) => (x.to <= now ? Math.sqrt(x.to) - Math.sqrt(x.from) : 1 / Math.sqrt(x.from) - 1 / Math.sqrt(x.to));
/** The busiest pool has over 20,000 steps, too many to send to a phone. Joined steps hold exactly the money they held apart. */
function thin(parts: Part[], now: number): Part[] {
  const far = (x: Part) => x.to < now / CLOSE || x.from > now * CLOSE, out: Part[] = [];
  for (const x of parts) {
    const last = out[out.length - 1];
    if (last && far(last) && far(x) && x.to < last.from * APART) {
      const was = holds(last, now), more = holds(x, now);
      last.l = (last.l * was + x.l * more) / (was + more);
      last.to = x.to;
    } else out.push({ ...x });
  }
  return out;
}

/**
 * PancakeSwap's list of price steps, turned into how much liquidity is in use from each price up. Prices are `a` in `b`.
 * Only the part the picture can show is kept.
 */
export function parseDepth(body: unknown, pool: Pool): Step[] {
  const rows = (body as { rows?: unknown[] } | null)?.rows, m = pool.map;
  if (!Array.isArray(rows) || !m || pool.price === null) return [];
  const ticks = rows.map((r) => ({ tick: num((r as { tickIdx?: unknown } | null)?.tickIdx), net: num((r as { liquidityNet?: unknown } | null)?.liquidityNet) }));
  if (ticks.some((x) => x.tick === null || x.net === null || Math.abs(x.tick) > MAX_TICK)) return [];
  const sorted = (ticks as { tick: number; net: number }[]).sort((x, y) => x.tick - y.tick);
  const up = 10 ** m.shift, down = 10 ** m.power, raw = (tick: number) => priceAt(tick) * up;
  let l = 0;
  const parts = sorted.map((x, i) => { l += x.net; return { from: raw(x.tick), to: i + 1 < sorted.length ? raw(sorted[i + 1].tick) : Infinity, l: Math.max(0, l) / down }; }).filter((x) => x.to > x.from && x.to !== Infinity);
  // Measured the other way round, the steps run backwards.
  const mine = m.turned ? parts.map((x) => ({ from: 1 / x.to, to: 1 / x.from, l: x.l })).reverse() : parts;
  const [lo, hi] = pool.same ? [0.88, 1.12] : [0.04, 2.05], near = thin(mine.filter((x) => x.to > pool.price! * lo && x.from < pool.price! * hi), pool.price);
  if (!near.length) return [];
  const short = (n: number, d: number) => Number(n.toPrecision(d));
  return [...near.map((x) => ({ p: short(x.from, 9), l: short(x.l, 7) })), { p: short(near[near.length - 1].to, 9), l: 0 }];
}

/** The ranges worth trying, either side of today's price, in percent. Coins that share a value move in fractions, others in tens. */
export const RANGES = { same: [0.1, 0.5, 2], moves: [5, 20, 50] } as const;
/** How far the picture reaches either side of today's price. */
export const VIEWS = { same: [0.0025, 0.01, 0.03, 0.1], moves: [0.1, 0.3, 0.6, 0.95] } as const;
