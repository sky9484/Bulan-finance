/** PancakeSwap pools on BNB Chain, from its public list. Pure: only coins we know, and a broken row is dropped, never guessed. */
export type PoolShape = "bins" | "range" | "stable";
export type Pool = { id: string; name: string; a: string; b: string; shape: PoolShape; same: boolean; tier: number | null; fees: number; volume: number; money: number; url: string };
export type PoolsResult = { status: "live" | "unavailable"; fetchedAt: string; pools: Pool[] };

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
      const p = raw as { id?: unknown; protocol?: unknown; tvlUSD?: unknown; volumeUSD24h?: unknown; apr24h?: unknown; feeTier?: unknown; isDynamicFee?: unknown; token0?: { id?: unknown }; token1?: { id?: unknown } } | null;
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
      out.set(p.id.toLowerCase(), {
        id: p.id.toLowerCase(), name, a: a.sym, b: b.sym, shape,
        same: (!!a.usd && !!b.usd) || STEADY.has(name),
        tier: p.isDynamicFee === true || !tier ? null : tier / 10_000,
        fees: apr * 100, volume, money, url: `https://pancakeswap.finance/liquidity/pool/bsc/${p.id}`,
      });
    }
  }
  return [...out.values()].sort((m, n) => n.money - m.money);
}

/** The ranges and moves worth trying. Coins that share a value move in fractions of a percent, others in tens. */
export const RANGES = { same: [0.1, 0.5, 2], moves: [5, 20, 50] } as const;
export const MOVES = { same: { max: 5, step: 0.1 }, moves: { max: 60, step: 5 } } as const;

export type Position = { worth: number; held: number; inRange: boolean; left: "a" | "b" | "both" };
/**
 * What `size` dollars in a pool would be worth after the first coin moves by `move` percent, before fees.
 * The money sits between two prices, `range` percent either side of today's. `held` is the same two coins left alone.
 * `move` must be above -100 and `range` above 0.
 */
export function position(size: number, range: number, move: number): Position {
  const hi = 1 + range / 100, lo = 1 / hi, p = 1 + move / 100;
  const a0 = 1 - 1 / Math.sqrt(hi), b0 = 1 - Math.sqrt(lo);
  const at = Math.min(hi, Math.max(lo, p));
  const a = 1 / Math.sqrt(at) - 1 / Math.sqrt(hi), b = Math.sqrt(at) - Math.sqrt(lo);
  const k = size / (a0 + b0);
  const inRange = p >= lo && p <= hi;
  return { worth: k * (a * p + b), held: k * (a0 * p + b0), inRange, left: inRange ? "both" : p < lo ? "a" : "b" };
}
