/** Floating stablecoin rates, picked from DefiLlama's public list. Pure: a broken row is dropped, never guessed. */
export type FloatingPool = { id: string; where: string; note: string; symbol: string; chain: string; rate: number; month: number | null; rewards: number; money: number; rwa: boolean; url: string };
export type FloatingResult = { status: "live" | "unavailable"; fetchedAt: string; pools: FloatingPool[] };

const CHAIN: Record<string, string> = { BSC: "BNB", Ethereum: "Ethereum", Base: "Base", Arbitrum: "Arbitrum", Monad: "Monad", Plasma: "Plasma", "X Layer": "X Layer" };
const NAMES: Record<string, string> = {
  "aave-v3": "Aave v3", "aave-v4": "Aave v4", "venus-core-pool": "Venus", "lista-lending": "Lista", "sky-lending": "Sky", "ethena-usde": "Ethena", "spark-savings": "Spark", sparklend: "SparkLend",
  maple: "Maple", "invesco-ustb": "Invesco USTB", "morpho-blue": "Morpho", "usd-ai": "USD.AI", "centrifuge-protocol": "Centrifuge", usdd: "USDD", "fluid-lending": "Fluid", "ondo-yield-assets": "Ondo",
  "midas-rwa": "Midas", "compound-v3": "Compound v3", "unitas-usdu": "Unitas", "bitway": "Bitway", "usual-usd0": "Usual", re: "Re",
};
/** The list writes every ticker in capitals. These are how their owners write them. */
const TICKERS: Record<string, string> = Object.fromEntries(["reUSD", "reUSDe", "sUSDe", "sUSDS", "stUSDS", "sUSDai", "wsrUSD", "sUSDu", "sUSDD", "apxUSD", "apyUSD", "USDe", "sGHO", "siUSD", "USDtb"].map((t) => [t.toUpperCase(), t]));
const RWA = new Set(["invesco-ustb", "ondo-yield-assets", "centrifuge-protocol", "spiko", "midas-rwa", "openeden-tbill", "superstate-ustb", "blackrock-buidl"]);
const nice = (slug: string) => NAMES[slug] ?? slug.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
const num = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) ? x : null);
const UUID = /^[0-9a-f-]{36}$/;

export function parseFloating(body: unknown, most = 60): FloatingPool[] {
  const rows = (body as { data?: unknown[] } | null)?.data;
  if (!Array.isArray(rows)) return [];
  const all: FloatingPool[] = [];
  for (const raw of rows) {
    const p = raw as Record<string, unknown> | null;
    const chain = typeof p?.chain === "string" ? CHAIN[p.chain] : undefined;
    const rate = num(p?.apy), money = num(p?.tvlUsd);
    if (!p || !chain || p.stablecoin !== true || p.exposure !== "single" || rate === null || rate < 0 || money === null) continue;
    if (typeof p.pool !== "string" || !UUID.test(p.pool) || typeof p.project !== "string" || typeof p.symbol !== "string") continue;
    // BNB is our home, so its smaller markets still show.
    if (money < (chain === "BNB" ? 3e6 : 2e7) || rate < 0.05) continue;
    all.push({ id: p.pool, where: nice(p.project).slice(0, 32), note: typeof p.poolMeta === "string" ? p.poolMeta.slice(0, 48) : "", symbol: TICKERS[p.symbol.toUpperCase()] ?? p.symbol.slice(0, 20), chain, rate, month: num(p.apyMean30d), rewards: num(p.apyReward) ?? 0, money, rwa: RWA.has(p.project), url: `https://defillama.com/yields/pool/${p.pool}` });
  }
  all.sort((a, b) => b.money - a.money);
  const home = all.filter((p) => p.chain === "BNB").slice(0, 14);
  return [...home, ...all.filter((p) => p.chain !== "BNB").slice(0, most - home.length)].sort((a, b) => b.money - a.money);
}
