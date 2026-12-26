import { type Address, type Hex, parseAbi } from "viem";
import raw from "@/config/helpers.bscTestnet.json";
import { erc20Abi, registryAbi, routerAbi, SHARE_DECIMALS, vaultAbi } from "./abi";
import { deployment, type FundDeployment } from "./deployment";
import { fmtAmount } from "./format";
import { cleanHelper } from "./ranges";
import type { Step } from "./useTx";

/**
 * Both Sides: one deposit, part of it into the Stablecoin Vault and the rest into a fund. Its contract has no owner and no fee of its
 * own, and it keeps nothing. This file has the sums and the steps behind the page. The sums use whole numbers, so the two halves
 * always add up to exactly what someone typed.
 */
export const BOTH_NAME = "Both Sides";
export const bothAbi = parseAbi([
  "function put(uint256 toVault, uint256 minShares, address fund, uint256 toFund, uint256 minUnits) returns (uint256 shares, uint256 units)",
  "function shift(uint256 shares, address fund, uint256 minUnits) returns (uint256 units)",
  "event Bought(bytes32 indexed orderId, address indexed investor, address indexed fund, uint256 amount, uint256 fee, uint256 units, uint256 nav, bool fromVault)",
  "error NotOneOfOurs(address fund)", "error TooFewShares(uint256 shares, uint256 minShares)", "error ZeroAmount()",
  // What the fund, its units or the vault may answer on the way.
  "error Slippage(uint256 shares, uint256 minShares)", "error StaleNav(uint64 asOf, uint64 maxAge)", "error NoNav()", "error NotEligible(address investor)", "error OrderReused(bytes32 orderId)",
  "error ERC20InsufficientAllowance(address spender, uint256 allowance, uint256 needed)", "error ERC20InsufficientBalance(address sender, uint256 balance, uint256 needed)",
  "error ERC4626ExceededMaxRedeem(address owner, uint256 shares, uint256 max)",
]);
/** Null until someone has published it. */
export const BOTH: Address | null = raw.chainId === deployment.chainId ? cleanHelper(raw.both) : null;
/** Open to use here: it's in the code, or it was just published from this computer. */
let spot: Address | null = BOTH;
export const learnBoth = (a: Address | null) => { spot ??= a; };
export const bothOpen = () => spot !== null;
/** What its contract is made with: the vault, and every fund that takes the same coin. Nobody can add another one later. */
export const bothArgs = () => [deployment.vault, deployment.funds.map((f) => f.router)] as const;

/* ---------- sums ---------- */
/** The line on the moon moves in steps of five, so a split is easy to say. */
export const STEP = 5;
export const snap = (x: number) => Math.min(100, Math.max(0, Math.round(x / STEP) * STEP));
const ONE = 10n ** 18n;
/** `defi` is the percentage for the vault. Whatever doesn't divide evenly goes to the fund, so nothing gets lost. */
export const splitOf = (all: bigint, defi: number) => { const vault = (all * BigInt(defi)) / 100n; return { vault, fund: all - vault }; };
/** The DeFi side as a whole percentage, or null when there's nothing. It only says 0 or 100 when that's exactly true. */
export function defiOf(vault: bigint, funds: bigint): number | null {
  const all = vault + funds;
  if (all <= 0n) return null;
  const pct = Number((vault * 200n + all) / (2n * all));
  return vault > 0n && funds > 0n ? Math.min(99, Math.max(1, pct)) : pct;
}
/** What has to cross over to get to a split. Above zero it leaves the vault for a fund. Below zero it goes the other way. */
export const toCross = (vault: bigint, funds: bigint, defi: number) => vault - splitOf(vault + funds, defi).vault;
export const worthAt = (units: bigint, nav: bigint) => (units * nav) / ONE;
/** The fund's own sum, so the page and the contract agree to the last digit. */
export function unitsFor(amount: bigint, nav: bigint, feeBps: number) {
  const fee = (amount * BigInt(feeBps)) / 10_000n;
  return { fee, units: ((amount - fee) * ONE) / nav };
}
/** Units worth this much, and never more than someone has. If only dust would stay behind, it's all of them. */
export const unitsWorth = (amount: bigint, nav: bigint, have: bigint) => { const n = (amount * ONE) / nav; return have - n < 10n ** 12n ? have : n; };
export const partOf = (n: bigint, pct: number) => (n * BigInt(pct)) / 100n;

/* ---------- the line on the moon ---------- */
/** The moon is 200 wide with its middle at 0. The line leaves it completely at 0 and at 100. */
export const lineAt = (defi: number) => (defi <= 0 ? -130 : defi >= 100 ? 130 : -104 + 2.08 * defi);
export const defiAt = (x: number) => snap((x + 104) / 2.08);

/* ---------- the steps you sign ---------- */
const usdt = { address: deployment.stable, abi: erc20Abi } as const, ours = { address: deployment.vault, abi: vaultAbi } as const;
/** On testnet anyone may put themselves on the investor list. A fund's units can't reach a wallet that isn't on it. */
export const demoCheck = (on: boolean): Step[] => (on ? [] : [{ label: "Pass the demo check", note: "A real fund checks who you are once. Here it’s one confirmation, and nobody asks for documents.", call: { address: deployment.registry, abi: registryAbi, functionName: "selfCertify" } } as Step]);

export type Put = { both: Address; fund: FundDeployment; vault: bigint; money: bigint; minShares: bigint; minUnits: bigint; allowed: bigint; listed: boolean };
/** One deposit into both. `allowed` is what Both Sides may already take. It only ever asks for this exact amount. */
export function putSteps({ both, fund, vault, money, minShares, minUnits, allowed, listed }: Put): Step[] {
  const all = vault + money;
  return [
    ...demoCheck(listed || money === 0n),
    ...(allowed < all ? [{ label: `Approve ${fmtAmount(all)} test USDT`, call: { ...usdt, functionName: "approve", args: [both, all] } } as Step] : []),
    { label: money === 0n ? "Put it in the vault" : vault === 0n ? `Buy the ${fund.name}` : "Split it", note: vault > 0n && money > 0n ? "The vault gets its part and the fund gets the rest. Both happen, or neither does." : undefined, call: { address: both, abi: bothAbi, functionName: "put", args: [vault, minShares, fund.router, money, minUnits] } } as Step,
  ];
}
export type Shift = { both: Address; fund: FundDeployment; shares: bigint; minUnits: bigint; allowed: bigint; listed: boolean };
/** Out of the vault and into a fund, in one go. */
export function shiftSteps({ both, fund, shares, minUnits, allowed, listed }: Shift): Step[] {
  return [
    ...demoCheck(listed),
    ...(allowed < shares ? [{ label: `Approve ${fmtAmount(shares, SHARE_DECIMALS)} vault shares`, note: "Permission for these shares only. Nothing moves yet.", call: { address: deployment.vault, abi: erc20Abi, functionName: "approve", args: [both, shares] } } as Step] : []),
    { label: `Move it to the ${fund.name}`, note: "Out of the vault and into the fund. Both happen, or neither does.", call: { address: both, abi: bothAbi, functionName: "shift", args: [shares, fund.router, minUnits] } } as Step,
  ];
}
export type Out = { me: Address; shares: bigint; funds: readonly { fund: FundDeployment; units: bigint; id: Hex }[] };
/** Taking out needs no contract of ours in between. The vault pays at once, and each fund's trustee pays later. */
export function outSteps({ me, shares, funds }: Out): Step[] {
  return [
    ...(shares > 0n ? [{ label: "Take the vault part out", note: "It’s back in your wallet right away.", part: "From the vault", call: { ...ours, functionName: "redeem", args: [shares, me, me] } } as unknown as Step] : []),
    ...funds.filter((f) => f.units > 0n).map(({ fund, units, id }) => ({ label: `Ask the ${fund.name} to pay`, note: "Your units wait until the trustee pays, at the price on that day. You can cancel until then.", part: `From the ${fund.name}`, call: { address: fund.router, abi: routerAbi, functionName: "requestRedeem", args: [units, id] } }) as Step),
  ];
}
