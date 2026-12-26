/**
 * Funds that hold short government bills, already on chains anyone can read. Bulan shows them and does the sums. It can't sell them:
 * each fund has its own manager, and its own rules about who may buy. Rates come live from DefiLlama's public list. Everything typed in
 * here was read on 27 December 2026 from the managers' own pages and from the coins' own contracts.
 */
export type Home = "us" | "uk" | "eu";
export const HOMES: Record<Home, { name: string; bills: string; sign: string; risk: string }> = {
  us: { name: "US Treasuries", bills: "Short US government bills", sign: "$", risk: "" },
  uk: { name: "UK Treasuries", bills: "Short UK government bills", sign: "£", risk: "It’s in pounds, so the pound can fall against the dollar." },
  eu: { name: "Europe Treasuries", bills: "Short euro-area government bills", sign: "€", risk: "It’s in euros, so the euro can fall against the dollar." },
};
export type TreasuryChain = { chain: "BNB" | "Base" | "Arbitrum"; at?: string; /** Its number on DefiLlama's list, when it's there. */ pool?: string };
export type Treasury = { id: string; home: Home; symbol: string; name: string; by: string; who: string; least: string; malaysia: string; link: string; chains: TreasuryChain[] };
export const TREASURIES: Treasury[] = [
  { id: "usdy", home: "us", symbol: "USDY", name: "US Dollar Yield", by: "Ondo", who: "People outside the US, after a check", least: "Ask Ondo", malaysia: "Only sophisticated investors, for example with RM3 million of net assets or RM300,000 a year", link: "https://docs.ondo.finance/general-access-products/usdy/faq/eligibility",
    chains: [{ chain: "BNB", at: "0x608593d17A2decBbc4399e4185bE4922F97eD32E" }, { chain: "Arbitrum", at: "0x35e050d3C0eC2d29D269a8EcEa763a183bDF9A9D", pool: "1767cdec-8dad-4b8c-a61c-fa10ab4d3f92" }] },
  { id: "usyc", home: "us", symbol: "USYC", name: "US Yield Coin", by: "Circle", who: "Institutions outside the US, after a check", least: "Ask Circle", malaysia: "Institutions only", link: "https://www.circle.com/blog/circle-usyc-is-now-available-on-bnb-chain",
    chains: [{ chain: "BNB", at: "0x8D0fA28f221eB5735BC71d3a0Da67EE5bC821311", pool: "7c0a89c7-70cf-460c-b62e-cb278bf97e8f" }] },
  { id: "buidl", home: "us", symbol: "BUIDL", name: "USD Institutional Digital Liquidity Fund", by: "BlackRock", who: "Large, qualified investors", least: "About $5 million", malaysia: "Large, qualified investors only", link: "https://securitize.io/primary-market/blackrock-buidl",
    chains: [{ chain: "BNB", pool: "55402b0b-af35-452b-b015-627b4233f0f1" }, { chain: "Arbitrum", pool: "1f73ccbf-189e-4471-9e5c-46151b505d7d" }] },
  { id: "vbill", home: "us", symbol: "VBILL", name: "Treasury Fund", by: "VanEck", who: "Large, qualified investors", least: "$100,000 on BNB", malaysia: "Large, qualified investors only", link: "https://securitize.io/primary-market/vaneck-vbill",
    chains: [{ chain: "BNB", pool: "2f7d9d91-af21-4424-92e4-1c8aef7e8f76" }] },
  { id: "ustbl", home: "us", symbol: "USTBL", name: "US T-Bills Money Market Fund", by: "Spiko", who: "Most countries, after a check. Not the US", least: "Ask Spiko", malaysia: "Not on their list of closed countries. Ask Spiko first", link: "https://docs.spiko.io/documentation/product_overview/onboarding_restrictions",
    chains: [{ chain: "Arbitrum", at: "0x021289588cd81dc1ac87ea91e91607eef68303f5", pool: "2d16cc97-76b4-56df-a1b4-211f471e2ec8" }, { chain: "Base", at: "0xe4880249745eAc5F1eD9d8F7DF844792D560e750", pool: "8effe170-aa11-5439-add2-52ecb4951822" }] },
  { id: "uktbl", home: "uk", symbol: "UKTBL", name: "UK T-Bills Money Market Fund", by: "Spiko", who: "Most countries, after a check. Not the US", least: "Ask Spiko", malaysia: "Not on their list of closed countries. Ask Spiko first", link: "https://docs.spiko.io/documentation/product_overview/onboarding_restrictions",
    chains: [{ chain: "Arbitrum", at: "0x903d5990119bC799423e9C25c56518Ba7DD19474" }, { chain: "Base", at: "0xA8De1f55Aa0E381cb456e1DcC9ff781eA0079068" }] },
  { id: "eutbl", home: "eu", symbol: "EUTBL", name: "EU T-Bills Money Market Fund", by: "Spiko", who: "Most countries, after a check. Not the US", least: "Ask Spiko", malaysia: "Not on their list of closed countries. Ask Spiko first", link: "https://docs.spiko.io/documentation/product_overview/onboarding_restrictions",
    chains: [{ chain: "Arbitrum", at: "0xcbeb19549054cc0a6257a77736fc78c367216ce7", pool: "a9c88839-9608-5569-b599-7ef9639a20c2" }, { chain: "Base", at: "0xa0769f7A8fC65e47dE93797b4e21C073c117Fc80", pool: "a97dfda0-49c3-5aaa-b7d6-8378cd2a4784" }] },
];
/** Where each kind of coin could earn, beside what lending it pays. The first is what our own vault does today. */
export const COIN_HOMES = [
  { coin: "BNB", vault: "BNB", now: { how: "Lent on Venus", pool: "747b58ab-aefd-42e1-a312-01ad5a0ab7f5" }, next: { how: "Staked through Lista", symbol: "slisBNB", chain: "BNB", pool: "50bb5f69-85ea-4f70-81da-3661a1633fc4" } },
  { coin: "ETH", vault: null, now: { how: "Lent on Venus", pool: "de8928ad-d03a-423d-92d7-3c4648e3ffd2" }, next: { how: "Staked through Binance", symbol: "wBETH", chain: "BNB", pool: "566c64cb-c1ec-4027-bb67-1e9326d6d48a" } },
  { coin: "SOL", vault: "SOL", now: { how: "Lent on Venus", pool: null }, next: { how: "Staked through Jito", symbol: "JitoSOL", chain: "Solana", pool: "0e7d0722-9054-4907-8593-567b353c0900" } },
  { coin: "Bitcoin", vault: "BTC", now: { how: "Lent on Venus", pool: "87c8ee0d-b812-47c1-803f-f91a3907079e" }, next: null },
] as const;

/** A place's rate on the list: today, over thirty days, and how much money is in it. */
export type Listed = { rate: number; month: number | null; money: number };
export type TreasuryResult = { status: "live" | "unavailable"; fetchedAt: string; pools: Record<string, Listed> };
export const LISTED_POOLS: readonly string[] = [...TREASURIES.flatMap((t) => t.chains.flatMap((c) => c.pool ?? [])), ...COIN_HOMES.flatMap((h) => [h.now.pool, h.next?.pool].filter((x): x is NonNullable<typeof x> => !!x))];
const num = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) ? x : null);
/** Only the rows we asked for, and only figures that make sense. A broken row is left out, never guessed. */
export function parseListed(body: unknown): Record<string, Listed> {
  const rows = (body as { data?: unknown[] } | null)?.data, want = new Set(LISTED_POOLS), out: Record<string, Listed> = {};
  if (!Array.isArray(rows)) return out;
  for (const raw of rows) {
    const p = raw as Record<string, unknown> | null, rate = num(p?.apy), money = num(p?.tvlUsd);
    if (p && typeof p.pool === "string" && want.has(p.pool) && rate !== null && rate >= 0 && rate < 100 && money !== null && money >= 0) out[p.pool] = { rate, month: num(p.apyMean30d), money };
  }
  return out;
}
/** A fund pays the same on every chain, so the chain with the most money in it speaks for all of them. BNB's own row wins when it has one. */
export function rateOfFund(t: Treasury, pools: Record<string, Listed> | undefined): (Listed & { /** The chains its money was counted on, when the list leaves one out. */ only?: string[] }) | null {
  const rows = t.chains.flatMap((c) => { const p = c.pool ? pools?.[c.pool] : undefined; return p ? [{ ...p, chain: c.chain, home: c.chain === "BNB" }] : []; });
  const best = rows.sort((a, b) => Number(b.home) - Number(a.home) || b.money - a.money)[0];
  return best ? { rate: best.rate, month: best.month, money: rows.reduce((s, r) => s + r.money, 0), ...(rows.length < t.chains.length && { only: rows.map((r) => r.chain) }) } : null;
}
/** What short US government bills pay today: the middle of the funds we can read. */
export function billsRate(pools: Record<string, Listed> | undefined): number | null {
  const got = TREASURIES.filter((t) => t.home === "us").flatMap((t) => rateOfFund(t, pools)?.rate ?? []).sort((a, b) => a - b);
  return got.length ? (got.length % 2 ? got[(got.length - 1) / 2] : (got[got.length / 2 - 1] + got[got.length / 2]) / 2) : null;
}
