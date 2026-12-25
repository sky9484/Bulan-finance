import { parseAbi, type Address } from "viem";
import { deployment } from "./deployment";
import { VENUS } from "./venus";

/**
 * Swaps on PancakeSwap's own testnet contracts, straight from the person's wallet. None of our contracts is involved.
 * Anyone can make a testnet pool at any price, and many are nonsense, so we only use the four pools listed here.
 * Addresses checked on chain on 24 Dec 2026: the router's factory() and WETH() match.
 */
export const ROUTER: Address = "0xD99D1c33F9fC3444f8101754aBC46c52416550D1";
export const FACTORY: Address = "0x6725F303b657a9451d8BA641348b6761A6CC7a17";
export const WBNB: Address = "0xae13d989daC2f0dEbFf460aC112a837C89BAa7cd";

export type CoinId = "tBNB" | "BUSD" | "tUSDT" | "USDC";
export type SwapCoin = { id: CoinId; address: Address; decimals: number; what: string; /** Worth about a dollar, or priced like BNB. */ like: "usd" | "bnb" };
export const COINS: Record<CoinId, SwapCoin> = {
  tBNB: { id: "tBNB", address: WBNB, decimals: 18, what: "Test BNB, for fees", like: "bnb" },
  BUSD: { id: "BUSD", address: "0x78867BbEeF44f2326bF8DDd1941a4439382EF2A7", decimals: 18, what: "PancakeSwap’s test dollar", like: "usd" },
  tUSDT: { id: "tUSDT", address: deployment.stable, decimals: 18, what: "Buys funds and the vault here", like: "usd" },
  USDC: { id: "USDC", address: VENUS.USDC.underlying, decimals: 6, what: "Venus’s test dollar", like: "usd" },
};
export const COIN_IDS = Object.keys(COINS) as CoinId[];
export const PAIRS: readonly (readonly [CoinId, CoinId])[] = [["tBNB", "BUSD"], ["tBNB", "tUSDT"], ["tUSDT", "USDC"], ["BUSD", "tUSDT"]];
export const pairKey = (a: CoinId, b: CoinId) => PAIRS.find(([x, y]) => (x === a && y === b) || (x === b && y === a))?.join("/") ?? null;

export const routerAbi = parseAbi([
  "function getAmountsOut(uint256 amountIn, address[] path) view returns (uint256[] amounts)",
  "function swapExactTokensForTokens(uint256 amountIn, uint256 amountOutMin, address[] path, address to, uint256 deadline) returns (uint256[] amounts)",
  "function swapExactETHForTokens(uint256 amountOutMin, address[] path, address to, uint256 deadline) payable returns (uint256[] amounts)",
  "function swapExactTokensForETH(uint256 amountIn, uint256 amountOutMin, address[] path, address to, uint256 deadline) returns (uint256[] amounts)",
  "function addLiquidity(address tokenA, address tokenB, uint256 amountADesired, uint256 amountBDesired, uint256 amountAMin, uint256 amountBMin, address to, uint256 deadline) returns (uint256 amountA, uint256 amountB, uint256 liquidity)",
  "function addLiquidityETH(address token, uint256 amountTokenDesired, uint256 amountTokenMin, uint256 amountETHMin, address to, uint256 deadline) payable returns (uint256 amountToken, uint256 amountETH, uint256 liquidity)",
  "function removeLiquidity(address tokenA, address tokenB, uint256 liquidity, uint256 amountAMin, uint256 amountBMin, address to, uint256 deadline) returns (uint256 amountA, uint256 amountB)",
  "function removeLiquidityETH(address token, uint256 liquidity, uint256 amountTokenMin, uint256 amountETHMin, address to, uint256 deadline) returns (uint256 amountToken, uint256 amountETH)",
]);
export const factoryAbi = parseAbi(["function getPair(address tokenA, address tokenB) view returns (address)"]);
export const poolAbi = parseAbi([
  "function token0() view returns (address)",
  "function getReserves() view returns (uint112, uint112, uint32)",
  "function totalSupply() view returns (uint256)",
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address, address) view returns (uint256)",
]);

/** A pool that exists. `a` and `b` follow the order in PAIRS. */
export type Pool = { a: CoinId; b: CoinId; address: Address; ra: bigint; rb: bigint; supply: bigint; mine: bigint; allowance: bigint };

/** PancakeSwap keeps 0.25% of every trade for the people who fill the pool. The same sum its router does. */
export function amountOut(amountIn: bigint, rIn: bigint, rOut: bigint): bigint {
  if (amountIn <= 0n || rIn <= 0n || rOut <= 0n) return 0n;
  const x = amountIn * 9975n;
  return (x * rOut) / (rIn * 10_000n + x);
}
const sides = (p: Pool, from: CoinId) => (p.a === from ? ([p.ra, p.rb, p.b] as const) : ([p.rb, p.ra, p.a] as const));
export type Route = { path: CoinId[]; out: bigint; /** How much worse than the pool's own price your size makes it, in percent, fee included. */ impact: number };

/** The path that gives you the most, through listed pools only, with at most two stops on the way. */
export function bestRoute(pools: readonly Pool[], from: CoinId, to: CoinId, amountIn: bigint): Route | null {
  if (from === to || amountIn <= 0n) return null;
  let best: Route | null = null;
  const walk = (at: CoinId, path: CoinId[], amount: bigint, spot: number) => {
    if (at === to) {
      // Decimals cancel out, because both sides are raw amounts.
      const fair = Number(amountIn) * spot, impact = fair > 0 ? Math.max(0, (1 - Number(amount) / fair) * 100) : 100;
      if (amount > 0n && (!best || amount > best.out)) best = { path, out: amount, impact };
      return;
    }
    if (path.length > 3) return;
    for (const p of pools) {
      if (p.a !== at && p.b !== at) continue;
      const [rIn, rOut, next] = sides(p, at);
      if (path.includes(next) || rIn === 0n || rOut === 0n) continue;
      walk(next, [...path, next], amountOut(amount, rIn, rOut), spot * (Number(rOut) / Number(rIn)));
    }
  };
  walk(from, [from], amountIn, 1);
  return best;
}
export const atLeast = (out: bigint, slipBps: number) => (out * BigInt(10_000 - slipBps)) / 10_000n;
/** Above this, your own trade moves the price too far, so we don't offer it. */
export const TOO_BIG = 20, HEAVY = 3;
/** The most you can swap in one go, up to what you have, before the price moves too far. A small pool's own limit is cut to three digits, so it's easy to read. */
export function roomFor(pools: readonly Pool[], from: CoinId, to: CoinId, have: bigint): bigint {
  const fits = (v: bigint) => { const r = bestRoute(pools, from, to, v); return !!r && r.impact <= TOO_BIG; };
  if (have <= 0n || fits(have)) return have;
  let lo = 0n, hi = have;
  while (hi - lo > 1n && (lo === 0n || hi - lo > lo / 1000n)) { const mid = (lo + hi) / 2n; if (fits(mid)) lo = mid; else hi = mid; }
  const cut = 10n ** BigInt(Math.max(0, lo.toString().length - 3));
  return (lo / cut) * cut;
}

/** How much of `b` matches `amount` of `a` at real prices, for starting a pool fairly. `bnb` is BNB's price in dollars. */
export function fairMatch(a: CoinId, b: CoinId, amount: bigint, bnb: number | null): bigint | null {
  const A = COINS[a], B = COINS[b];
  if (A.like !== B.like && !(bnb && bnb > 0)) return null;
  const cents = BigInt(Math.round((bnb ?? 0) * 100)), up = 10n ** BigInt(B.decimals), down = 10n ** BigInt(A.decimals);
  if (A.like === B.like) return (amount * up) / down;
  return A.like === "bnb" ? (amount * cents * up) / (down * 100n) : (amount * up * 100n) / (down * cents);
}
/** What goes in beside `amount` of `a`. A pool that's already open sets the price; an empty one starts at real prices. */
export const partner = (a: CoinId, b: CoinId, amount: bigint, bnb: number | null, p?: Pool): bigint | null => (p && p.ra > 0n ? (amount * p.rb) / p.ra : fairMatch(a, b, amount, bnb));
/** One coin's price in the other, read from the pool itself. */
export const poolPrice = (p: Pool) => (p.ra === 0n ? null : (Number(p.rb) / 10 ** COINS[p.b].decimals) / (Number(p.ra) / 10 ** COINS[p.a].decimals));
export const inTwentyMinutes = () => BigInt(Math.floor(Date.now() / 1000) + 1200);
/** Kept back from a "Max" in tBNB, so there's something left for the network fee. */
export const FEE_ROOM = 2n * 10n ** 15n;
