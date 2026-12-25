import { decodeEventLog, encodeFunctionData, parseAbi, zeroAddress, type Address, type Hex, type TransactionReceipt } from "viem";
import { amountsFor, firstCoin, liquidityFor, MAX_TICK, priceAt, priceOf, sqrtAt, tickNear, type Range } from "./range";
import { COINS, WBNB } from "./swap";
import { LOOP_COINS } from "./venus";

/**
 * Real pools with a price range, on PancakeSwap's own v3 contracts on testnet, for any two coins. A position is an NFT in the
 * person's own wallet. Checked on chain on 24 Dec 2026: the manager's factory() and WETH9() match.
 */
export const MANAGER: Address = "0x427bF5b37357632377eCbEC9de3626C71A5396c1";
export const FACTORY3: Address = "0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865";
export const ROUTER3: Address = "0x1b81D678ffb9C0263b24A97847620C99d213eB14";

/** `like` says what a coin is measured in. `known` means it's on Bulan's own list, which a pasted address never is. */
export type Coin3 = { sym: string; address: Address; decimals: number; like?: "usd" | "bnb"; known: boolean };
/** Prices are always what one `a` costs in `b`. */
export type Pair = { a: Coin3; b: Coin3; fee: number };

const mine = (sym: string, address: Address, decimals: number, like?: Coin3["like"]): Coin3 => ({ sym, address, decimals, like, known: true });
/** The test coins people can really get. PancakeSwap's pools hold wrapped BNB, and we wrap and unwrap it on the way. */
export const COINS3 = {
  BNB: mine("BNB", WBNB, 18, "bnb"),
  USDT: mine("USDT", COINS.tUSDT.address, 18, "usd"),
  USDC: mine("USDC", COINS.USDC.address, 6, "usd"),
  BTC: mine("BTC", LOOP_COINS.BTC.underlying, 18),
  SOL: mine("SOL", LOOP_COINS.SOL.underlying, 18),
  BUSD: mine("BUSD", COINS.BUSD.address, 18, "usd"),
} as const;
export type Sym3 = keyof typeof COINS3;
export const isBnb = (c: Coin3) => c.address.toLowerCase() === WBNB.toLowerCase();

const book = new Map<string, Coin3>(Object.values(COINS3).map((c) => [c.address.toLowerCase(), c]));
export const coin3At = (a: string): Coin3 | undefined => book.get(a.toLowerCase());
/** Remembers a coin someone pasted. The first name wins, so nothing can rename a coin that's already here. */
export function learnCoin(c: Omit<Coin3, "known">): Coin3 {
  const key = c.address.toLowerCase();
  if (!book.has(key)) book.set(key, { ...c, like: undefined, known: false });
  return book.get(key)!;
}
/** The price ranges in this wallet, by number. A request only carries the number, so this is how we know which coins it means, and that it's theirs. */
const myRanges = new Map<string, Pair>();
export const knowRanges = (all: readonly { id: bigint; pair: Pair }[]) => { myRanges.clear(); all.forEach((r) => myRanges.set(String(r.id), r.pair)); };
export const myRange = (id: bigint): Pair | undefined => myRanges.get(String(id));

/** The four kinds of pool PancakeSwap has. `step` is how far apart usable prices are, in hundredths of a percent. */
export const FEES = [
  { fee: 100, step: 1, name: "0.01%", good: "Coins worth the same" },
  { fee: 500, step: 10, name: "0.05%", good: "Busy pairs" },
  { fee: 2500, step: 50, name: "0.25%", good: "Most pairs" },
  { fee: 10_000, step: 200, name: "1%", good: "Coins few people trade" },
] as const;
export const stepOf = (fee: number) => FEES.find((f) => f.fee === fee)?.step ?? 0;
export const feeName = (fee: number) => FEES.find((f) => f.fee === fee)?.name ?? `${fee / 10_000}%`;

/** The coin people measure in goes second: a dollar first of all, then BNB. */
export function pairOf(x: Coin3, y: Coin3, fee: number): Pair {
  const rank = (c: Coin3) => (c.like === "usd" ? 2 : c.like === "bnb" ? 1 : 0);
  return rank(x) > rank(y) ? { a: y, b: x, fee } : { a: x, b: y, fee };
}
export const pairName = (p: Pair) => `${p.a.sym}/${p.b.sym}`;
/** Where a pair has its page. */
export const pairPath = (p: Pair) => `/app/pools/${pairName(p).toLowerCase().replace("/", "-")}`;
/** Coins that should share a value need a much closer look. */
export const sameValue = (p: Pair) => !!p.a.like && p.a.like === p.b.like;
/** The pool people start with. Our own first position is in it. */
export const FIRST: Pair = pairOf(COINS3.BNB, COINS3.USDT, 2500);

/* PancakeSwap puts the coin with the lower address first and counts in smallest units, so prices are turned round for people. */
const upright = (p: Pair) => BigInt(p.a.address) < BigInt(p.b.address);
const shift = (p: Pair) => 10 ** (p.a.decimals - p.b.decimals);
export const tokensOf = (p: Pair): [Address, Address] => (upright(p) ? [p.a.address, p.b.address] : [p.b.address, p.a.address]);
const rawOf = (p: Pair, price: number) => (upright(p) ? price / shift(p) : price <= 0 ? Infinity : shift(p) / price);
const shownOf = (p: Pair, raw: number) => (upright(p) ? raw * shift(p) : shift(p) / raw);
const mostOf = (p: Pair) => Math.floor(MAX_TICK / stepOf(p.fee)) * stepOf(p.fee);
export const shownPrice = (p: Pair, sqrt: bigint) => shownOf(p, priceOf(sqrt));
/** The nearest price this pool can use as an end of a range. */
export const snap = (p: Pair) => (price: number) => (price <= 0 ? 0 : price === Infinity ? Infinity : shownOf(p, priceAt(tickNear(rawOf(p, price), stepOf(p.fee)))));
export function ticksOf(p: Pair, r: Range): [number, number] {
  const x = tickNear(rawOf(p, r.lo), stepOf(p.fee)), y = tickNear(rawOf(p, r.hi), stepOf(p.fee));
  return x < y ? [x, y] : [y, x];
}
export function rangeOf(p: Pair, lower: number, upper: number): Range {
  const [lo, hi] = upright(p) ? [lower, upper] : [upper, lower], most = mostOf(p);
  return { lo: Math.abs(lo) >= most ? 0 : shownOf(p, priceAt(lo)), hi: Math.abs(hi) >= most ? Infinity : shownOf(p, priceAt(hi)) };
}
/** Where a new pool should start, from a price people know. */
export const startAt = (p: Pair, price: number) => BigInt(Math.floor(Math.sqrt(rawOf(p, price)) * 2 ** 96));
/** The pool's own tick for a price it keeps. */
export const tickOf = (sqrt: bigint) => Math.floor(Math.log(priceOf(sqrt)) / Math.log(1.0001));
export type Side = "a" | "b";
/** Which of the contract's two places a coin is in. */
export const which = (p: Pair, s: Side): 0 | 1 => ((s === "a") === upright(p) ? 0 : 1);
const pack = <T,>(p: Pair, a: T, b: T): [T, T] => (upright(p) ? [a, b] : [b, a]);
export const unpack = <T,>(p: Pair, [x, y]: readonly [T, T]) => (upright(p) ? { a: x, b: y } : { a: y, b: x });

export const managerAbi = parseAbi([
  "struct MintParams { address token0; address token1; uint24 fee; int24 tickLower; int24 tickUpper; uint256 amount0Desired; uint256 amount1Desired; uint256 amount0Min; uint256 amount1Min; address recipient; uint256 deadline; }",
  "struct DecreaseParams { uint256 tokenId; uint128 liquidity; uint256 amount0Min; uint256 amount1Min; uint256 deadline; }",
  "struct IncreaseParams { uint256 tokenId; uint256 amount0Desired; uint256 amount1Desired; uint256 amount0Min; uint256 amount1Min; uint256 deadline; }",
  "struct CollectParams { uint256 tokenId; address recipient; uint128 amount0Max; uint128 amount1Max; }",
  "function multicall(bytes[] data) payable returns (bytes[] results)",
  "function createAndInitializePoolIfNecessary(address token0, address token1, uint24 fee, uint160 sqrtPriceX96) payable returns (address pool)",
  "function mint(MintParams params) payable returns (uint256 tokenId, uint128 liquidity, uint256 amount0, uint256 amount1)",
  "function increaseLiquidity(IncreaseParams params) payable returns (uint128 liquidity, uint256 amount0, uint256 amount1)",
  "function decreaseLiquidity(DecreaseParams params) payable returns (uint256 amount0, uint256 amount1)",
  "function collect(CollectParams params) payable returns (uint256 amount0, uint256 amount1)",
  "function burn(uint256 tokenId) payable",
  "function refundETH() payable",
  "function unwrapWETH9(uint256 amountMinimum, address recipient) payable",
  "function sweepToken(address token, uint256 amountMinimum, address recipient) payable",
  "function setApprovalForAll(address operator, bool approved)",
  "function approve(address to, uint256 tokenId)",
  "function isApprovedForAll(address owner, address operator) view returns (bool)",
  "function positions(uint256 tokenId) view returns (uint96 nonce, address operator, address token0, address token1, uint24 fee, int24 tickLower, int24 tickUpper, uint128 liquidity, uint256 feeGrowthInside0LastX128, uint256 feeGrowthInside1LastX128, uint128 tokensOwed0, uint128 tokensOwed1)",
  "function balanceOf(address owner) view returns (uint256)",
  "function tokenOfOwnerByIndex(address owner, uint256 index) view returns (uint256)",
  "event Collect(uint256 indexed tokenId, address recipient, uint256 amount0, uint256 amount1)",
  "event IncreaseLiquidity(uint256 indexed tokenId, uint128 liquidity, uint256 amount0, uint256 amount1)",
]);
export const factory3Abi = parseAbi(["function getPool(address, address, uint24) view returns (address)"]);
export const pool3Abi = parseAbi(["function slot0() view returns (uint160 sqrtPriceX96, int24 tick, uint16 a, uint16 b, uint16 c, uint32 d, bool e)", "function liquidity() view returns (uint128)"]);
export const router3Abi = parseAbi([
  "struct ExactInputSingleParams { address tokenIn; address tokenOut; uint24 fee; address recipient; uint256 deadline; uint256 amountIn; uint256 amountOutMinimum; uint160 sqrtPriceLimitX96; }",
  "function exactInputSingle(ExactInputSingleParams params) payable returns (uint256 amountOut)",
  "function multicall(bytes[] data) payable returns (bytes[] results)",
  "function unwrapWETH9(uint256 amountMinimum, address recipient) payable",
]);
const MAX128 = 2n ** 128n - 1n;

/** The pool's price after it moves by this much, for working out the least someone should accept. */
const moved = (sqrt: bigint, percent: number) => (sqrt * BigInt(Math.round(Math.sqrt(1 + percent / 100) * 1e12))) / 10n ** 12n;
type ManagerCall = "createAndInitializePoolIfNecessary" | "mint" | "increaseLiquidity" | "decreaseLiquidity" | "collect" | "burn" | "refundETH" | "unwrapWETH9" | "sweepToken";
const call = (functionName: ManagerCall, args: readonly unknown[] = []): Hex => encodeFunctionData({ abi: managerAbi, functionName, args } as Parameters<typeof encodeFunctionData>[0]);

/** How much plain BNB goes along with these amounts. */
export const bnbIn = (p: Pair, amt: { a: bigint; b: bigint }) => (isBnb(p.a) ? amt.a : isBnb(p.b) ? amt.b : 0n);

/** What goes in, and the least that may, if the price moves a little before it lands. */
function fill(x: { pair: Pair; a: bigint; b: bigint; now: bigint; slip: number }, lower: number, upper: number) {
  const lo = sqrtAt(lower), hi = sqrtAt(upper), [amount0Desired, amount1Desired] = pack(x.pair, x.a, x.b), up = moved(x.now, x.slip), down = moved(x.now, -x.slip);
  return {
    amount0Desired, amount1Desired,
    amount0Min: amountsFor(liquidityFor(amount0Desired, amount1Desired, up, lo, hi), up, lo, hi)[0],
    amount1Min: amountsFor(liquidityFor(amount0Desired, amount1Desired, down, lo, hi), down, lo, hi)[1],
  };
}
/** Everything needed to put money in, as one transaction: open the pool if nobody has, fill the range, send back spare BNB. */
export function putIn(x: { me: Address; pair: Pair; a: bigint; b: bigint; now: bigint; open: boolean; range: Range; slip: number; until: bigint }): Hex[] {
  const [tickLower, tickUpper] = ticksOf(x.pair, x.range), [token0, token1] = tokensOf(x.pair), fee = x.pair.fee;
  return [
    ...(x.open ? [] : [call("createAndInitializePoolIfNecessary", [token0, token1, fee, x.now])]),
    call("mint", [{ token0, token1, fee, tickLower, tickUpper, ...fill(x, tickLower, tickUpper), recipient: x.me, deadline: x.until }]),
    ...(bnbIn(x.pair, x) > 0n ? [call("refundETH")] : []),
  ];
}
/** More of both coins into a position you already have, at the prices it already has. */
export const addMore = (x: { h: Pick<Held, "id" | "pair" | "lower" | "upper">; a: bigint; b: bigint; now: bigint; slip: number; until: bigint }): Hex[] => [
  call("increaseLiquidity", [{ tokenId: x.h.id, ...fill({ ...x, pair: x.h.pair }, x.h.lower, x.h.upper), deadline: x.until }]),
  ...(bnbIn(x.h.pair, x) > 0n ? [call("refundETH")] : []),
];
/** With BNB in the pair, coins wait in PancakeSwap's contract for a moment inside the same transaction, so wrapped BNB can go back to plain BNB. */
function payOut(me: Address, p: Pair, id: bigint, least: { a: bigint; b: bigint }): Hex[] {
  const wrapped = isBnb(p.a) || isBnb(p.b), out = call("collect", [{ tokenId: id, recipient: wrapped ? zeroAddress : me, amount0Max: MAX128, amount1Max: MAX128 }]);
  if (!wrapped) return [out];
  const [bnb, other, coin] = isBnb(p.a) ? [least.a, least.b, p.b] : [least.b, least.a, p.a];
  return [out, call("unwrapWETH9", [bnb, me]), call("sweepToken", [coin.address, other, me])];
}
export const takeFees = (me: Address, h: Pick<Held, "id" | "pair">): Hex[] => payOut(me, h.pair, h.id, { a: 0n, b: 0n });
/** Take everything out, fees included, and close the position. With a `part` from 1 to 99, that much comes out and the rest goes on earning. */
export function takeOut(x: { me: Address; h: Pick<Held, "id" | "pair" | "lower" | "upper" | "liquidity">; now: bigint; slip: number; until: bigint; part?: number }): Hex[] {
  const { h, part = 100 } = x, liquidity = part >= 100 ? h.liquidity : (h.liquidity * BigInt(part)) / 100n, lo = sqrtAt(h.lower), hi = sqrtAt(h.upper);
  const amount0Min = amountsFor(liquidity, moved(x.now, x.slip), lo, hi)[0], amount1Min = amountsFor(liquidity, moved(x.now, -x.slip), lo, hi)[1];
  return [
    call("decreaseLiquidity", [{ tokenId: h.id, liquidity, amount0Min, amount1Min, deadline: x.until }]),
    ...payOut(x.me, h.pair, h.id, unpack(h.pair, [amount0Min, amount1Min])),
    ...(part >= 100 ? [call("burn", [h.id])] : []),
  ];
}
/** A trade through this very pool. BNB goes in and comes out as plain BNB. */
export function trade(p: Pair, from: Side, me: Address, amount: bigint, least: bigint, until: bigint) {
  const give = p[from], get = p[from === "a" ? "b" : "a"], unwrap = isBnb(get), value = isBnb(give) ? amount : 0n;
  const one = { tokenIn: give.address, tokenOut: get.address, fee: p.fee, recipient: unwrap ? zeroAddress : me, deadline: until, amountIn: amount, amountOutMinimum: least, sqrtPriceLimitX96: 0n };
  const base = { address: ROUTER3, abi: router3Abi, value } as const;
  if (!unwrap) return { ...base, functionName: "exactInputSingle", args: [one] } as const;
  return { ...base, functionName: "multicall", args: [[encodeFunctionData({ abi: router3Abi, functionName: "exactInputSingle", args: [one] }), encodeFunctionData({ abi: router3Abi, functionName: "unwrapWETH9", args: [least, me] })]] } as const;
}
/** What a dry run of `trade` says you'd get. */
export const tradeGives = (result: unknown): bigint => (typeof result === "bigint" ? result : BigInt((result as readonly Hex[])[0]));

/** One position in a wallet. `a` and `b` are what it holds now, and the fees have not been collected yet. `now` is the pool's own price. */
export type Held = { id: bigint; pair: Pair; lower: number; upper: number; liquidity: bigint; now: bigint; range: Range; a: bigint; b: bigint; feeA: bigint; feeB: bigint; inRange: boolean };
export function heldFrom(id: bigint, pair: Pair, lower: number, upper: number, liquidity: bigint, now: bigint, fees: readonly [bigint, bigint]): Held {
  const lo = sqrtAt(lower), hi = sqrtAt(upper), has = unpack(pair, amountsFor(liquidity, now, lo, hi)), f = unpack(pair, fees);
  return { id, pair, lower, upper, liquidity, now, range: rangeOf(pair, lower, upper), ...has, feeA: f.a, feeB: f.b, inRange: now >= lo && now < hi };
}

/** The same width again, around today's price. The helper contract does this sum in exactly the same way. */
export function recentre(lower: number, upper: number, tick: number, fee: number): [number, number] {
  const step = stepOf(fee), most = Math.floor(MAX_TICK / step) * step, wide = upper - lower;
  const low = Math.floor((tick - Math.trunc(wide / 2) + Math.trunc(step / 2)) / step) * step;
  const at = Math.max(-most, Math.min(most - wide, low)) + 0;
  return [at, at + wide];
}
type Plan = { from: Side; amount: bigint };
/** Which coin to sell, and how much, so the first coin is this share of the whole. A range centred on the price needs half and half. */
export function evenOut(p: Pair, now: bigint, has: { a: bigint; b: bigint }, need = 0.5): Plan | null {
  const price = shownPrice(p, now), worthA = (Number(has.a) / 10 ** p.a.decimals) * price, worthB = Number(has.b) / 10 ** p.b.decimals, over = worthA - (worthA + worthB) * need;
  if (!(Math.abs(over) > (worthA + worthB) * 0.0005)) return null;
  const share = (amount: bigint, part: number) => (amount * BigInt(Math.round(Math.min(1, part) * 1e9))) / 10n ** 9n;
  return over > 0 ? { from: "a", amount: share(has.a, over / worthA) } : { from: "b", amount: share(has.b, -over / worthB) };
}

/**
 * What a swap loses against today's price, as a share of it: the pool's fee, and how far the swap itself pushes the price.
 * It counts on the money that's at work right now, so it's a good guess and not a promise.
 */
export function swapCost(p: Pair, now: bigint, liquidity: bigint, from: Side, amount: bigint): number {
  if (amount <= 0n) return 0;
  if (liquidity <= 0n) return 1;
  const s = Number(now) / 2 ** 96, all = Number(amount), { got } = sells(p, s, Number(liquidity), from, all);
  return 1 - (which(p, from) === 0 ? got / (all * s * s) : (got * s * s) / all);
}
/** What a sale of this much brings in, and where it leaves the price. Both prices are roots, as the pool keeps them. */
function sells(p: Pair, s: number, L: number, from: Side, amount: number): { next: number; got: number } {
  const x = amount * (1 - p.fee / 1e6);
  if (which(p, from) === 0) { const next = (L * s) / (L + x * s); return { next, got: L * (s - next) }; }
  const next = s + x / L;
  return { next, got: L * (1 / s - 1 / next) };
}
/** How much of a range is its first coin at today's price, from 0 to 1. Without a range, it's one centred on the price. */
export const needOf = (p: Pair, now: bigint, to?: Range) => (to ? firstCoin(to, shownPrice(p, now)) : 0.5);
/**
 * Which coin to sell, and how much, before going into these prices. A sale nudges the price, and near the end of a range that changes
 * what the range needs, so this looks for the amount that fits once the sale is done. The helper contract gets there by looking again.
 */
export function fitTo(p: Pair, now: bigint, liquidity: bigint, has: { a: bigint; b: bigint }, to?: Range): Plan | null {
  const plan = evenOut(p, now, has, needOf(p, now, to));
  if (!to || !plan || liquidity <= 0n) return plan;
  const { from } = plan, s = Number(now) / 2 ** 96, unit = { a: 10 ** p.a.decimals, b: 10 ** p.b.decimals }, all = Number(has[from]);
  let lo = 0, hi = 1;
  for (let i = 0; i < 44; i++) {
    const part = (lo + hi) / 2, { next, got } = sells(p, s, Number(liquidity), from, all * part), price = shownPrice(p, BigInt(Math.floor(next * 2 ** 96)));
    const a = ((Number(has.a) + (from === "a" ? -all * part : got)) / unit.a) * price, b = (Number(has.b) + (from === "b" ? -all * part : got)) / unit.b, over = a / (a + b) - firstCoin(to, price);
    if (from === "a" ? over > 0 : over < 0) lo = part; else hi = part;
  }
  const amount = (has[from] * BigInt(Math.round(hi * 1e9))) / 10n ** 9n;
  return hi < 0.0002 ? null : { from, amount };
}
/** What moving a range costs, as a share of everything in it. Only the part that gets swapped loses anything. */
export function moveCost(p: Pair, now: bigint, liquidity: bigint, has: { a: bigint; b: bigint }, to?: Range): number {
  const plan = fitTo(p, now, liquidity, has, to);
  if (!plan) return 0;
  const price = shownPrice(p, now), a = (Number(has.a) / 10 ** p.a.decimals) * price, b = Number(has.b) / 10 ** p.b.decimals, part = (Number(plan.amount) / Number(has[plan.from])) * (plan.from === "a" ? a : b);
  return (swapCost(p, now, liquidity, plan.from, plan.amount) * part) / (a + b);
}

/* ---------- reading what a finished transaction did ---------- */
type Logs = Pick<TransactionReceipt, "logs">;
const events = (r: Logs, name: "Collect" | "IncreaseLiquidity") => r.logs.filter((l) => l.address.toLowerCase() === MANAGER.toLowerCase()).flatMap((l) => { try { const e = decodeEventLog({ abi: managerAbi, data: l.data, topics: l.topics }); return e.eventName === name ? [e.args as unknown as { tokenId: bigint; amount0: bigint; amount1: bigint }] : []; } catch { return []; } });
/** What came out of a position, in both coins. */
export function cameOut(p: Pair, r: Logs) { const e = events(r, "Collect").at(-1); return e ? unpack(p, [e.amount0, e.amount1]) : null; }
/** The number of the position someone just opened. */
export const newId = (r: Logs) => events(r, "IncreaseLiquidity").at(-1)?.tokenId ?? null;
const transferAbi = parseAbi(["event Transfer(address indexed from, address indexed to, uint256 value)"]);
/** How much of a coin left the pool in a trade. */
export function gotFrom(pool: Address, coin: Coin3, r: Logs): bigint {
  for (const l of r.logs) {
    if (l.address.toLowerCase() !== coin.address.toLowerCase()) continue;
    try { const { args } = decodeEventLog({ abi: transferAbi, data: l.data, topics: l.topics }); if (args.from.toLowerCase() === pool.toLowerCase()) return args.value; } catch { /* another event */ }
  }
  return 0n;
}
