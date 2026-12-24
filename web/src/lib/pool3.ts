import { encodeFunctionData, parseAbi, zeroAddress, type Address, type Hex } from "viem";
import { deployment } from "./deployment";
import { amountsFor, liquidityFor, MAX_TICK, priceAt, priceOf, sqrtAt, tickNear, type Range } from "./range";
import { WBNB } from "./swap";

/**
 * A real pool with a price range, on PancakeSwap's own v3 contracts on testnet. None of our contracts is involved, and the
 * position is an NFT in the person's own wallet. Checked on chain on 24 Dec 2026: the manager's factory() and WETH9() match.
 */
export const MANAGER: Address = "0x427bF5b37357632377eCbEC9de3626C71A5396c1";
export const FACTORY3: Address = "0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865";
export const ROUTER3: Address = "0x1b81D678ffb9C0263b24A97847620C99d213eB14";
/** 0.25% of each trade. Prices move in steps of about half a percent. */
export const FEE = 2500, SPACING = 50;

const BNB = WBNB, USDT = deployment.stable;
/** PancakeSwap puts the coin with the lower address first, and measures every price that way round. */
export const BNB_FIRST = BigInt(BNB) < BigInt(USDT);
export const [T0, T1] = BNB_FIRST ? [BNB, USDT] : [USDT, BNB];
const MOST = Math.floor(MAX_TICK / SPACING) * SPACING, MAX128 = 2n ** 128n - 1n;

export const managerAbi = parseAbi([
  "struct MintParams { address token0; address token1; uint24 fee; int24 tickLower; int24 tickUpper; uint256 amount0Desired; uint256 amount1Desired; uint256 amount0Min; uint256 amount1Min; address recipient; uint256 deadline; }",
  "struct DecreaseParams { uint256 tokenId; uint128 liquidity; uint256 amount0Min; uint256 amount1Min; uint256 deadline; }",
  "struct CollectParams { uint256 tokenId; address recipient; uint128 amount0Max; uint128 amount1Max; }",
  "function multicall(bytes[] data) payable returns (bytes[] results)",
  "function createAndInitializePoolIfNecessary(address token0, address token1, uint24 fee, uint160 sqrtPriceX96) payable returns (address pool)",
  "function mint(MintParams params) payable returns (uint256 tokenId, uint128 liquidity, uint256 amount0, uint256 amount1)",
  "function decreaseLiquidity(DecreaseParams params) payable returns (uint256 amount0, uint256 amount1)",
  "function collect(CollectParams params) payable returns (uint256 amount0, uint256 amount1)",
  "function burn(uint256 tokenId) payable",
  "function refundETH() payable",
  "function unwrapWETH9(uint256 amountMinimum, address recipient) payable",
  "function sweepToken(address token, uint256 amountMinimum, address recipient) payable",
  "function positions(uint256 tokenId) view returns (uint96 nonce, address operator, address token0, address token1, uint24 fee, int24 tickLower, int24 tickUpper, uint128 liquidity, uint256 feeGrowthInside0LastX128, uint256 feeGrowthInside1LastX128, uint128 tokensOwed0, uint128 tokensOwed1)",
  "function balanceOf(address owner) view returns (uint256)",
  "function tokenOfOwnerByIndex(address owner, uint256 index) view returns (uint256)",
]);
export const factory3Abi = parseAbi(["function getPool(address, address, uint24) view returns (address)"]);
export const pool3Abi = parseAbi(["function slot0() view returns (uint160 sqrtPriceX96, int24 tick, uint16 a, uint16 b, uint16 c, uint32 d, bool e)", "function liquidity() view returns (uint128)"]);
export const router3Abi = parseAbi([
  "struct ExactInputSingleParams { address tokenIn; address tokenOut; uint24 fee; address recipient; uint256 deadline; uint256 amountIn; uint256 amountOutMinimum; uint160 sqrtPriceLimitX96; }",
  "function exactInputSingle(ExactInputSingleParams params) payable returns (uint256 amountOut)",
]);

/* On screen a price is always "test USDT for one test BNB". The contract may count it the other way round. */
const turn = (p: number) => (BNB_FIRST ? p : 1 / p);
export const shownPrice = (sqrt: bigint) => turn(priceOf(sqrt));
const shownTick = (t: number) => turn(priceAt(t));
/** The nearest price this pool can use as an end of a range. */
export const snap = (p: number) => (p <= 0 ? 0 : p === Infinity ? Infinity : shownTick(tickNear(turn(p), SPACING)));
export function ticksOf(r: Range): [number, number] {
  const x = tickNear(turn(r.lo), SPACING), y = tickNear(turn(r.hi), SPACING);
  return x < y ? [x, y] : [y, x];
}
export function rangeOf(lower: number, upper: number): Range {
  const [lo, hi] = BNB_FIRST ? [lower, upper] : [upper, lower];
  return { lo: Math.abs(lo) >= MOST ? 0 : shownTick(lo), hi: Math.abs(hi) >= MOST ? Infinity : shownTick(hi) };
}
/** Where a new pool should start: at the real price of BNB. */
export const startAt = (usd: number) => BigInt(Math.floor(Math.sqrt(turn(usd)) * 2 ** 96));
const pair = <T,>(bnb: T, usdt: T): [T, T] => (BNB_FIRST ? [bnb, usdt] : [usdt, bnb]);
export const unpair = <T,>([x, y]: readonly [T, T]) => (BNB_FIRST ? { bnb: x, usdt: y } : { bnb: y, usdt: x });
export const which = (coin: "bnb" | "usdt"): 0 | 1 => ((coin === "bnb") === BNB_FIRST ? 0 : 1);

/** The pool's price after it moves by this much, for working out the least someone should accept. */
const moved = (sqrt: bigint, percent: number) => (sqrt * BigInt(Math.round(Math.sqrt(1 + percent / 100) * 1e12))) / 10n ** 12n;
const call = (functionName: "createAndInitializePoolIfNecessary" | "mint" | "decreaseLiquidity" | "collect" | "burn" | "refundETH" | "unwrapWETH9" | "sweepToken", args: readonly unknown[] = []): Hex =>
  encodeFunctionData({ abi: managerAbi, functionName, args } as Parameters<typeof encodeFunctionData>[0]);

/** Everything needed to put money in, as one transaction: open the pool if nobody has, fill the range, send back spare BNB. */
export function putIn(p: { me: Address; bnb: bigint; usdt: bigint; now: bigint; open: boolean; range: Range; slip: number; until: bigint }): Hex[] {
  const [lower, upper] = ticksOf(p.range), a = sqrtAt(lower), b = sqrtAt(upper), [x, y] = pair(p.bnb, p.usdt);
  const up = moved(p.now, p.slip), down = moved(p.now, -p.slip);
  const amount0Min = amountsFor(liquidityFor(x, y, up, a, b), up, a, b)[0], amount1Min = amountsFor(liquidityFor(x, y, down, a, b), down, a, b)[1];
  return [
    ...(p.open ? [] : [call("createAndInitializePoolIfNecessary", [T0, T1, FEE, p.now])]),
    call("mint", [{ token0: T0, token1: T1, fee: FEE, tickLower: lower, tickUpper: upper, amount0Desired: x, amount1Desired: y, amount0Min, amount1Min, recipient: p.me, deadline: p.until }]),
    ...(p.bnb > 0n ? [call("refundETH")] : []),
  ];
}
/** Collected coins wait in PancakeSwap's contract for a moment inside the same transaction, so wrapped BNB can go back to plain BNB. */
const payOut = (me: Address, id: bigint, least: { bnb: bigint; usdt: bigint }) => [
  call("collect", [{ tokenId: id, recipient: zeroAddress, amount0Max: MAX128, amount1Max: MAX128 }]),
  call("unwrapWETH9", [least.bnb, me]),
  call("sweepToken", [USDT, least.usdt, me]),
];
export const takeFees = (me: Address, h: Pick<Held, "id">): Hex[] => payOut(me, h.id, { bnb: 0n, usdt: 0n });
/** Take everything out, fees included, and close the position. */
export function takeOut(p: { me: Address; h: Held; now: bigint; slip: number; until: bigint }): Hex[] {
  const a = sqrtAt(p.h.lower), b = sqrtAt(p.h.upper);
  const amount0Min = amountsFor(p.h.liquidity, moved(p.now, p.slip), a, b)[0], amount1Min = amountsFor(p.h.liquidity, moved(p.now, -p.slip), a, b)[1];
  return [
    call("decreaseLiquidity", [{ tokenId: p.h.id, liquidity: p.h.liquidity, amount0Min, amount1Min, deadline: p.until }]),
    ...payOut(p.me, p.h.id, unpair([amount0Min, amount1Min])),
    call("burn", [p.h.id]),
  ];
}
/** A small trade through the pool: sell test BNB for test USDT. Whoever fills the pool earns the fee on it. */
export const testTrade = (me: Address, bnb: bigint, least: bigint, until: bigint) => ({ address: ROUTER3, abi: router3Abi, functionName: "exactInputSingle", args: [{ tokenIn: BNB, tokenOut: USDT, fee: FEE, recipient: me, deadline: until, amountIn: bnb, amountOutMinimum: least, sqrtPriceLimitX96: 0n }], value: bnb }) as const;

/** One position in the wallet. `bnb` and `usdt` are what it holds now, and the fees have not been collected yet. */
export type Held = { id: bigint; lower: number; upper: number; liquidity: bigint; range: Range; bnb: bigint; usdt: bigint; feeBnb: bigint; feeUsdt: bigint; inRange: boolean };
export function heldFrom(id: bigint, lower: number, upper: number, liquidity: bigint, now: bigint, fees: readonly [bigint, bigint]): Held {
  const a = sqrtAt(lower), b = sqrtAt(upper), has = unpair(amountsFor(liquidity, now, a, b)), f = unpair(fees);
  return { id, lower, upper, liquidity, range: rangeOf(lower, upper), ...has, feeBnb: f.bnb, feeUsdt: f.usdt, inRange: now >= a && now < b };
}
