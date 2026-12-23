import { parseAbi, type Address } from "viem";

/**
 * Venus Core Pool. The app calls Venus directly from the user's wallet; none of our contracts is involved.
 * Testnet addresses are from VenusProtocol/venus-protocol deployments (bsctestnet). Mainnet markets are
 * read-only here: they give the real rate, because testnet markets are flooded with test tokens and pay
 * close to 0%. Both sets were checked on-chain on 23 Dec 2026.
 */
export const COMPTROLLER: Address = "0x94d1820b2D1c7c7452A163983Dc888CEC546b77D";
export type VenusAsset = "USDC" | "USDT";
export const VENUS: Record<VenusAsset, { vToken: Address; underlying: Address; mainnet: Address }> = {
  USDC: {
    vToken: "0xD5C4C2e2facBEB59D0216D0595d63FcDc6F9A1a7",
    underlying: "0x16227D60f7a0e586C66B005219dfc887D13C9531",
    mainnet: "0xecA88125a5ADbe82614ffC12D0DB554E2e2867C8",
  },
  USDT: {
    vToken: "0xb7526572FFE56AB9D7489838Bf2E18e3323b441A",
    underlying: "0xA11c8D9DC9b66E209Ef60F0C8D969D3CD988782c",
    mainnet: "0xfD5840Cd36d94D7229439859C0112a4185BC0255",
  },
};
export const VENUS_ASSETS = Object.keys(VENUS) as VenusAsset[];
/** Venus's test USDC and USDT have 6 decimals. */
export const VENUS_DECIMALS = 6;
export const ONE = 10n ** 18n;

export const vTokenAbi = parseAbi([
  "function mint(uint256 mintAmount) returns (uint256)",
  "function redeem(uint256 redeemTokens) returns (uint256)",
  "function redeemUnderlying(uint256 redeemAmount) returns (uint256)",
  "function borrow(uint256 borrowAmount) returns (uint256)",
  "function repayBorrow(uint256 repayAmount) returns (uint256)",
  "function getAccountSnapshot(address account) view returns (uint256, uint256, uint256, uint256)",
  "function supplyRatePerBlock() view returns (uint256)",
  "function borrowRatePerBlock() view returns (uint256)",
  "function getCash() view returns (uint256)",
  "event Mint(address minter, uint256 mintAmount, uint256 mintTokens, uint256 accountBalance)",
  "event Redeem(address redeemer, uint256 redeemAmount, uint256 redeemTokens, uint256 accountBalance)",
  "event Borrow(address borrower, uint256 borrowAmount, uint256 accountBorrows, uint256 totalBorrows)",
  "event RepayBorrow(address payer, address borrower, uint256 repayAmount, uint256 accountBorrows, uint256 totalBorrows)",
]);
export const comptrollerAbi = parseAbi([
  "function enterMarkets(address[] vTokens) returns (uint256[])",
  "function checkMembership(address account, address vToken) view returns (bool)",
  "function markets(address vToken) view returns (bool, uint256, bool, uint256, uint256, uint96, bool)",
  "function getBorrowingPower(address account) view returns (uint256 code, uint256 liquidity, uint256 shortfall)",
  "function oracle() view returns (address)",
]);
export const venusOracleAbi = parseAbi(["function getUnderlyingPrice(address vToken) view returns (uint256)"]);
/** Venus's test tokens let anyone mint. They have no value. */
export const testTokenAbi = parseAbi(["function allocateTo(address to, uint256 amount)"]);

/** BNB Chain makes a block about every 0.45 s (measured 23 Dec 2026). */
export const BLOCKS_PER_DAY = 192_000;

/** Venus quotes a rate per block, scaled by 1e18. Interest compounds, so show a yearly figure in percent. */
export function apyFromBlockRate(ratePerBlock: bigint): number {
  return ((1 + (Number(ratePerBlock) / 1e18) * BLOCKS_PER_DAY) ** 365 - 1) * 100;
}

/** Venus returns an error code instead of failing the transaction, so a "successful" transaction may have done nothing. */
export function venusMessage(code: bigint): string {
  if (code === 0n) return "";
  if (code === 9n || code === 14n) return "Venus doesn't have enough free cash for this right now. Try a smaller amount.";
  if (code === 13n) return "Your wallet doesn't have enough of this token.";
  return "Venus refused this. It would put you over your limit, or this market is paused.";
}

/** Oracle prices are scaled so that price * raw amount / 1e18 is US dollars with 18 decimals. */
export const toUsd = (amount: bigint, price: bigint) => (amount * price) / ONE;
export const fromUsd = (usd: bigint, price: bigint) => (price === 0n ? 0n : (usd * ONE) / price);

/** Percent of the borrowing limit in use, 0 to 100 and beyond. `null` when there is no limit yet. */
export function limitUsed(debtUsd: bigint, limitUsd: bigint): number | null {
  if (limitUsd <= 0n) return debtUsd > 0n ? 100 : null;
  return Number((debtUsd * 10_000n) / limitUsd) / 100;
}

/** What a loop earns on your own money: savings grow `times`, and the loan is the rest. */
export const loopApy = (times: number, supplyApy: number, borrowApy: number) => times * supplyApy - (times - 1) * borrowApy;

const MAX_STEPS = 6;

/**
 * Amounts to borrow and save again until the loan has grown by `target`. Each round frees less than the one
 * before, because only `factor` of new savings can back a loan. Uses 99% of the room so interest that builds
 * up between two signatures cannot make a step fail. `null` when the target is out of reach.
 */
export function loopPlan(available: bigint, target: bigint, factor: bigint): bigint[] | null {
  const steps: bigint[] = [];
  let room = available, left = target;
  while (left > 0n) {
    if (steps.length === MAX_STEPS) return null;
    const max = (room * 99n) / 100n;
    const x = left < max ? left : max;
    if (x <= 0n) return null;
    steps.push(x);
    left -= x;
    room -= (x * (ONE - factor)) / ONE;
  }
  return steps;
}

/** Amounts to take out and repay until the loan is gone. Every step frees more room than it uses. */
export function unwindPlan(supplied: bigint, debt: bigint, available: bigint, factor: bigint): bigint[] | null {
  const steps: bigint[] = [];
  let room = available, left = debt, savings = supplied;
  while (left > 0n) {
    if (steps.length === MAX_STEPS) return null;
    let x = factor === 0n ? savings : (((room * ONE) / factor) * 99n) / 100n;
    if (x > left) x = left;
    if (x > savings) x = savings;
    if (x <= 0n) return null;
    steps.push(x);
    left -= x;
    savings -= x;
    room += (x * (ONE - factor)) / ONE;
  }
  return steps;
}
