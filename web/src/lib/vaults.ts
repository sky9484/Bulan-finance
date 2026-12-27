import { type Address, isAddress, parseAbi } from "viem";
import raw from "@/config/vaults.bscTestnet.json";
import type { IsoName } from "./art";
import { deployment } from "./deployment";
import { LOOP_COINS, VENUS, VENUS_DECIMALS } from "./venus";

/**
 * The vaults people can pick from, one coin each. All of them hand out a standard ERC-4626 share.
 * In the first one our team adds test interest. The others lend on Venus by themselves, and nobody can touch them, us included.
 */
export type VaultId = "USDT" | "USDC" | "BTC" | "BNB" | "SOL";
export type VaultSpec = {
  id: VaultId; name: string; /** What people call the coin. */ sym: string; art: IsoName; coin: Address; places: number;
  /** The Venus market it lends on. Null for the first vault. */
  market: Address | null;
  /** The same market on BNB Chain itself, where the rate is real. Test markets are flooded with free coins and pay close to nothing. */
  real: Address;
  /** Meant to stay at one dollar. The others go up and down. */
  dollar: boolean;
  /**
   * Where test coins come from: Venus's own free button, the coin's own one, or a tiny swap on PancakeSwap's test pool.
   * `some` is how much one press gives, or for a swap, how much test BNB it costs.
   */
  free: { by: "allocateTo" | "faucet" | "swap"; some: string } | null;
};
// Public contract addresses, not secrets.
export const VAULTS: readonly VaultSpec[] = [
  { id: "USDT", name: "Stablecoin Vault", sym: "USDT", art: "vault", coin: deployment.stable, places: 18, market: null, real: VENUS.USDT.mainnet, dollar: true, free: null },
  { id: "USDC", name: "USDC Vault", sym: "USDC", art: "usdcvault", coin: VENUS.USDC.underlying, places: VENUS_DECIMALS, market: VENUS.USDC.vToken, real: VENUS.USDC.mainnet, dollar: true, free: { by: "allocateTo", some: "1000" } },
  { id: "BTC", name: "Bitcoin Vault", sym: "BTC", art: "btcvault", coin: LOOP_COINS.BTC.underlying, places: 18, market: LOOP_COINS.BTC.vToken, real: "0x882C173bC7Ff3b7786CA16dfeD3DFFfb9Ee7847B", dollar: false, free: { by: "swap", some: "0.002" } }, // gitleaks:allow
  { id: "BNB", name: "BNB Vault", sym: "BNB", art: "bnbvault", coin: LOOP_COINS.BNB.underlying, places: 18, market: LOOP_COINS.BNB.vToken, real: "0xA07c5b74C9B40447a954e1466938b865b6BBea36", dollar: false, free: null }, // gitleaks:allow
  { id: "SOL", name: "Solana Vault", sym: "SOL", art: "solvault", coin: LOOP_COINS.SOL.underlying, places: 18, market: LOOP_COINS.SOL.vToken, real: "0xBf515bA4D1b52FFdCeaBF20d31D705Ce789F2cEC", dollar: false, free: { by: "faucet", some: "10" } }, // gitleaks:allow
];
export const vaultBy = (id: string | null | undefined) => VAULTS.find((v) => v.id === id?.toUpperCase());
/** Six more places than the coin, which blocks a known trick on the first person in. */
export const EXTRA = 6;
export const sharePlaces = (v: VaultSpec) => v.places + EXTRA;
/** What shares are worth right now, the same sum the contract does. */
export const worthOf = (shares: bigint, total: bigint, supply: bigint) => (shares * (total + 1n)) / (supply + 10n ** BigInt(EXTRA));
/** How many shares an amount buys. */
export const sharesFor = (amount: bigint, total: bigint, supply: bigint) => (amount * (supply + 10n ** BigInt(EXTRA))) / (total + 1n);

export const lendVaultAbi = parseAbi([
  "function deposit(uint256 assets, address receiver) returns (uint256)",
  "function redeem(uint256 shares, address receiver, address owner) returns (uint256)",
  "function withdraw(uint256 assets, address receiver, address owner) returns (uint256)",
  "function balanceOf(address) view returns (uint256)",
  "function totalSupply() view returns (uint256)",
  "function totalAssets() view returns (uint256)",
  "function maxDeposit(address) view returns (uint256)",
  "function maxWithdraw(address) view returns (uint256)",
  "event Deposit(address indexed sender, address indexed owner, uint256 assets, uint256 shares)",
  "event Withdraw(address indexed sender, address indexed receiver, address indexed owner, uint256 assets, uint256 shares)",
  "error VenusSaidNo(uint256 code)",
  "error LostOnTheWay()",
  "error TooSmall()",
  "error ERC4626ExceededMaxDeposit(address receiver, uint256 assets, uint256 max)",
  "error ERC4626ExceededMaxWithdraw(address owner, uint256 assets, uint256 max)",
  "error ERC4626ExceededMaxRedeem(address owner, uint256 shares, uint256 max)",
]);
/** Plain BNB can't go into a contract like this one, so it's wrapped first. One wrapped BNB is always one BNB. */
export const wrapAbi = parseAbi(["function deposit() payable", "function withdraw(uint256 amount)"]);
/** Solana's test coin gives itself away. Bitcoin's doesn't, so a little is bought with test BNB. */
export const freeAbi = parseAbi(["function faucet(uint256 amount)"]);
export const launchAbi = parseAbi(["struct Made { address vault; address market; address coin; }", "function vaults() view returns (Made[])"]);

export type VaultBook = Partial<Record<VaultId, Address>>;
/** Only names and addresses we expect. Anything else in a saved list is ignored. */
export function cleanVaults(x: unknown): VaultBook {
  const given = x && typeof x === "object" ? (x as Record<string, unknown>) : {};
  return Object.fromEntries(VAULTS.filter((v) => v.market && typeof given[v.id] === "string" && isAddress(given[v.id] as string)).map((v) => [v.id, given[v.id]])) as VaultBook;
}
/** The launcher's own list, matched by the market each vault lends on. */
export const bookFrom = (made: readonly { vault: Address; market: Address }[]): VaultBook =>
  Object.fromEntries(VAULTS.flatMap((v) => { const m = made.find((x) => x.market.toLowerCase() === v.market?.toLowerCase()); return m ? [[v.id, m.vault]] : []; })) as VaultBook;
/** What the launcher needs to know to make them all. */
export const launchPlans = () => VAULTS.filter((v) => v.market).map((v) => ({ market: v.market!, name: `Bulan ${v.name}`, symbol: `bulan${v.sym}` }));
/** In the code, so they work for everyone. */
export const PUBLISHED_VAULTS: VaultBook = { USDT: deployment.vault, ...(raw.chainId === deployment.chainId ? cleanVaults(raw.vaults) : {}) };

/** Which vault lives at an address, so a request to it can be read in plain words. The first name stays, whatever is learned later. */
const spots = new Map<string, VaultSpec>();
export const learnVaults = (b: VaultBook) => VAULTS.forEach((v) => { const a = b[v.id]?.toLowerCase(); if (a && !spots.has(a)) spots.set(a, v); });
export const vaultAt = (a: string) => spots.get(a.toLowerCase());
learnVaults(PUBLISHED_VAULTS);
/** Open to use here: in the code, or just published from this computer. */
export const vaultOpen = (id: VaultId) => [...spots.values()].some((v) => v.id === id);
/** Every vault is live for everyone. Until then, texts say which one is. */
export const ALL_OPEN = VAULTS.every((v) => PUBLISHED_VAULTS[v.id]);

/* ---------- What each coin really pays: Venus's own figures from BNB Chain ---------- */

export type Week = { /** One figure a day, oldest first, in percent a year. */ days: number[]; avg: number; lo: number; hi: number };
export type VaultRate = { now: number | null; week: Week | null };
export type VaultRates = { status: "live" | "unavailable"; fetchedAt: string; rates: Record<VaultId, VaultRate> };
export function weekFrom(days: readonly number[]): Week | null {
  const d = days.filter((x) => Number.isFinite(x) && x >= 0 && x < 1_000).slice(-7);
  return d.length < 4 ? null : { days: d, avg: d.reduce((a, b) => a + b, 0) / d.length, lo: Math.min(...d), hi: Math.max(...d) };
}
/** Venus's daily history, oldest first. A broken day is dropped, never guessed. */
export function venusDays(body: unknown): { day: string; apy: number }[] {
  const rows = (body as { result?: { data?: unknown[] } } | null)?.result?.data;
  if (!Array.isArray(rows)) return [];
  const out = new Map<string, number>();
  for (const r of rows as Record<string, unknown>[]) {
    const at = Number(r?.blockTimestamp), apy = Number(r?.supplyApy);
    if (at > 1.5e9 && at < 4e9 && r?.supplyApy !== null && Number.isFinite(apy) && apy >= 0 && apy < 1_000) out.set(new Date(at * 1000).toISOString().slice(0, 10), apy);
  }
  return [...out].map(([day, apy]) => ({ day, apy })).sort((a, b) => a.day.localeCompare(b.day));
}
/** Today's rate for one market, from Venus's own list. */
export function venusNow(body: unknown, market: string): number | null {
  const rows = (body as { result?: unknown[] } | null)?.result, m = Array.isArray(rows) ? (rows as Record<string, unknown>[]).find((r) => String(r?.address).toLowerCase() === market.toLowerCase()) : undefined;
  const n = m && m.supplyApy !== null && m.supplyApy !== undefined ? Number(m.supplyApy) : NaN;
  return Number.isFinite(n) && n >= 0 && n < 1_000 ? n : null;
}
/** What an amount could earn at one rate for a number of months. Simple, because the rate moves anyway. */
export const couldEarn = (amount: number, rate: number, months: number) => (amount * rate * months) / 1200;
