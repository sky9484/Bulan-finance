import { type Address, type Hex, isHex, parseAbi } from "viem";
import { fromUsd, type LoopCoin, LOOP_COINS, LOOP_IDS, ONE, toUsd, VENUS } from "./venus";

/**
 * Venus's own one-click contract on BNB testnet. It borrows, buys and saves in one transaction, or does nothing at all.
 * Read on chain on 24 Dec 2026: it belongs to the same Venus this app uses, Venus lets it lend for a moment, and that costs nothing extra.
 * Anyone may call it, and it only ever acts for the wallet that calls. Every swap needs a quote signed by Venus's test service.
 */
export const ONE_CLICK: Address = "0x5187226337C95c4BE683D37Ffc66D41f5b6cE38f";
/** The contract that does the swap. On testnet it keeps a small stock of test coins, and that's all there is to buy. */
export const SWAP_HELPER: Address = "0xf7Cfd0eDfAC7AA473813559b372297332EdEbB8B";
export const oneClickAbi = parseAbi([
  "function enterLeverageFromBorrow(address collateralMarket, address borrowedMarket, uint256 borrowedAmountSeed, uint256 borrowedAmountToFlashLoan, uint256 minAmountOutAfterSwap, bytes swapData)",
  "function exitLeverage(address collateralMarket, uint256 collateralAmountToRedeemForSwap, address borrowedMarket, uint256 borrowedAmountToFlashLoan, uint256 minAmountOutAfterSwap, bytes swapData)",
  "function enterSingleAssetLeverage(address collateralMarket, uint256 collateralAmountSeed, uint256 collateralAmountToFlashLoan)",
  "function exitSingleAssetLeverage(address collateralMarket, uint256 collateralAmountToFlashLoan)",
  "error MintBehalfFailed(uint256 errorCode)", "error BorrowBehalfFailed(uint256 errorCode)", "error RepayBehalfFailed(uint256 errorCode)", "error RedeemBehalfFailed(uint256 errorCode)",
  "error OperationCausesLiquidation(uint256 errorCode)", "error TokenSwapCallFailed()", "error SlippageExceeded()", "error InsufficientFundsToRepayFlashloan()", "error EnterMarketFailed(uint256 err)",
  "error MarketNotListed(address market)", "error NotAnApprovedDelegate()", "error ZeroFlashLoanAmount()", "error AccrueInterestFailed(uint256 errorCode)",
]);

/** What you can loop with test coins. USDC is the same coin both ways, so nothing is swapped and no price can hurt you. */
export type Play = LoopCoin | "USDC";
export const PLAYS: readonly Play[] = [...LOOP_IDS, "USDC"];
/** Which Venus market and which coin, for either side of a loop. */
export const sideOf = (c: Play) => (c === "USDC" ? VENUS.USDC : LOOP_COINS[c]);

/** The loan that makes your own money work `times` over. */
export const loanFor = (mine: bigint, times: number) => (mine * BigInt(Math.max(0, Math.round(times * 10) - 10))) / 10n;
/** The same value in another coin, at Venus's own prices. */
export const inOther = (amount: bigint, price: bigint, other: bigint) => fromUsd(toUsd(amount, price), other);
/** Venus's test swap takes half a percent. We ask for no more than that, and refuse anything that loses over one percent. */
export const SWAP_FEE = 0.5;
export const leastFrom = (fair: bigint) => (fair * 99n) / 100n;
/** Interest grows while you sign, so the loan for a moment is a touch more than what you owe. What isn't used comes back to you. */
export const repayFor = (owed: bigint) => owed + owed / 10_000n + 100n;
/** All of what's saved, less a crumb, because Venus rounds against you and would refuse the last fraction. */
export const nearlyAll = (saved: bigint) => (saved > 10n ? saved - saved / 1_000_000_000n - 1n : 0n);

/**
 * The price at which Venus can sell the coin: where every saving together may no longer back every loan.
 * `others` is what other savings may back, in dollars. `null` when a fall of this coin alone can't do it.
 */
export function salePrice(debtUsd: bigint, others: bigint, coins: bigint, sale: bigint): bigint | null {
  const must = debtUsd - others;
  return must <= 0n || coins <= 0n || sale <= 0n ? null : (must * ONE * ONE) / (coins * sale);
}
/** How far the price is above that, in percent. Zero when it's already there. */
export const roomToSale = (price: bigint, sold: bigint | null) => (sold === null || price <= 0n ? null : sold >= price ? 0 : Number(((price - sold) * 10_000n) / price) / 100);

/* ---------- the signed quote ---------- */
export type LoopQuote = { data: Hex; out: bigint };
/** Reads Venus's answer, and accepts it only if it's for exactly what was asked and goes to the swap contract we know. */
export function readQuote(body: unknown, amount: bigint): LoopQuote | null {
  const q = (body as { quotes?: { amountIn?: unknown; amountOut?: unknown; swapHelperMulticall?: { target?: unknown; calldata?: { encodedCall?: unknown } } }[] } | null)?.quotes?.[0];
  const data = q?.swapHelperMulticall?.calldata?.encodedCall, to = q?.swapHelperMulticall?.target;
  if (!q || String(q.amountIn) !== String(amount) || !/^\d{1,40}$/.test(String(q.amountOut)) || String(to).toLowerCase() !== SWAP_HELPER.toLowerCase()) return null;
  return isHex(data) && data.length > 10 && data.length < 20_000 && BigInt(String(q.amountOut)) > 0n ? { data, out: BigInt(String(q.amountOut)) } : null;
}
/** Asks our own server, which asks Venus. Nothing about you is in the question. */
export async function askQuote(give: Play, get: Play, amount: bigint, fair: bigint): Promise<LoopQuote> {
  const r = await fetch(`/api/loop-quote?give=${give}&get=${get}&amount=${amount}`, { signal: AbortSignal.timeout(20_000) }).catch(() => null);
  const body = r?.ok ? ((await r.json().catch(() => null)) as { data?: unknown; out?: unknown } | null) : null;
  if (!body || !isHex(body.data) || !/^\d{1,40}$/.test(String(body.out))) throw new Error("Venus’s test swap service isn’t answering. Nothing was sent. Try again in a minute.");
  const q = { data: body.data, out: BigInt(String(body.out)) };
  if (q.out < leastFrom(fair)) throw new Error("Venus’s test swap offered a price that’s more than 1% worse than the market. We stopped, and nothing was sent.");
  return q;
}
