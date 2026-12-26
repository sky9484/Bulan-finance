import { type Address, isAddress, parseAbi, zeroAddress } from "viem";
import raw from "@/config/helpers.bscTestnet.json";
import { deployment } from "./deployment";
import { inOther, leastFrom, ONE_CLICK, oneClickAbi, type Play, type LoopQuote, sideOf, SWAP_FEE } from "./leverage";
import { dropToSale } from "./multiply";
import { LATE } from "./ranges";
import type { Call, Step } from "./useTx";
import { COMPTROLLER, comptrollerAbi, LOOP_IDS, LOOP_COINS, type LoopCoin, ONE, VENUS } from "./venus";

/**
 * Changing a loop you already have, by hand or by itself. By itself takes a small contract of ours, LoopKeeper: when a coin falls
 * towards the price where Venus would sell it, it sells a little of the coin and pays back part of the loan, so the loop is as big
 * as you chose again. It has no owner, takes no fee and has no way to borrow, and it can only do this for people who asked for it.
 */
export const keeperAbi = parseAbi([
  "error WrongMarkets()", "error BadRule()", "error NotNow(uint8 why)", "error NotThatMuch(uint256 most)", "error SwapFailed()", "error CostsTooMuch(uint256 least, uint256 got)", "error NoBetter()", "error VenusSaidNo(uint256 code)",
  "struct Look { uint8 why; uint256 most; uint256 room; }",
  "function watch(address coin, address loan, uint40 until, uint16 act, uint16 goal, uint16 maxLoss)",
  "function stop()",
  "function trim(address who, uint256 sell, bytes swap) returns (uint256 paid)",
  "function look(address who) view returns (Look)",
  "function rules(address who) view returns (address coin, uint40 until, uint40 going, address loan, uint16 act, uint16 goal, uint16 maxLoss)",
]);
/** What the contract answers when asked about a loan, in its own order. */
export const LOOKS = ["Ready", "NotWatched", "Ended", "NoPermission", "NoLoan", "Safe", "TooLate", "NoPrice"] as const;
export type Looks = (typeof LOOKS)[number];

const clean = (x: unknown): Address | null => (typeof x === "string" && isAddress(x) && x !== zeroAddress ? x : null);
/** Null until someone has published it. */
export const LOOP_HELPER: Address | null = raw.chainId === deployment.chainId ? clean(raw.loops) : null;
export const LOOP_DAYS = 90;
/** The end is a little under what we say, so a slow signature still fits. */
export const untilThen = (now = Date.now()) => Math.floor(now / 1000) + LOOP_DAYS * 86_400 - 600;

/* ---------- its limits ---------- */
/**
 * `goal` is how far the coin could fall before a sale when they chose this size, and where it stops. `act` is half of that, and
 * where it starts. Both in hundredths of a percent. Null when a price fall can't lead to a sale, or when there's too little room for it to help.
 */
export type Limits = { act: number; goal: number };
export function limitsFor(room: number | null): Limits | null {
  if (room === null) return null;
  const goal = Math.min(9_500, Math.floor(room * 100)), act = Math.max(200, Math.floor(goal / 2));
  return goal >= act + 100 ? { act, goal } : null;
}
export const limitsAt = (times: number, sale: number) => limitsFor(times > 1 ? dropToSale(times, sale) : null);
/** How much the coin has to fall from here before it steps in, in percent. `room` is how much it can fall before a sale, in percent. */
export const fallToAct = (room: number, act: number) => Math.max(0, (1 - (1 - room / 100) / (1 - act / 10_000)) * 100);
/** The price where it steps in. `sold` is where Venus sells. */
export const actPrice = (sold: bigint, act: number) => (sold * 10_000n) / BigInt(10_000 - act);
/** The size of a loop that has this much room, the other way round from `dropToSale`. */
export const timesWith = (goal: number, sale: number) => 1 / (1 - sale * (1 - goal / 10_000));

export type LoopRule = { coin: LoopCoin | null; until: number; act: number; goal: number; maxLoss: number };
/** A rule the contract gave back, or null when there's none or it has ended. */
export function loopRule(r: readonly [Address, number, number, Address, number, number, number], now = Date.now()): LoopRule | null {
  const [coin, until, , , act, goal, maxLoss] = r, low = (a: string) => a.toLowerCase();
  return coin !== zeroAddress && until * 1000 > now ? { coin: LOOP_IDS.find((c) => low(LOOP_COINS[c].vToken) === low(coin)) ?? null, until, act, goal, maxLoss } : null;
}

/** The same words wherever it's offered. */
export const LOOP_AUTO = {
  name: "Auto-rebalance", yes: "Auto-rebalance is on", no: "Swipe to auto-rebalance",
  byHand: "You watch it yourself. Bulan tells you when your loan is close to its limit.",
  means: (coin: string, fall: number, then: string, maxLoss: number) => `If ${coin} falls about ${fall.toFixed(0)}%, Bulan sells some of it and pays back part of the loan, so ${then}. It never borrows more, and no sale may lose over ${maxLoss / 100}%. For ${LOOP_DAYS} days.${LATE}`,
} as const;
/** What comes after "so". With other savings behind the loan the size isn't the point any more, but the distance is. */
export const back = (times: number | null) => (times === null ? "a sale is as far away as before" : `you’re near ${times.toFixed(1)}× again`);

/* ---------- turning it on and off ---------- */
const call = (x: unknown) => x as Call;
/** The permission Venus wants before any contract may act for you. */
export const letHelper = (helper: Address): Step => ({ label: "Let the loop helper act for you", note: "It can take out what you saved, only to pay back your loan. It has no way to borrow. You can cancel this in Settings.", call: call({ address: COMPTROLLER, abi: comptrollerAbi, functionName: "updateDelegate", args: [helper, true] }) });
export const setRule = (helper: Address, coin: LoopCoin, l: Limits, maxLoss: number, again = false): Step => ({
  label: again ? "Give auto-rebalance your new size" : "Turn on auto-rebalance", wait: "",
  note: `For ${LOOP_DAYS} days. No sale may lose more than ${maxLoss / 100}%.`,
  call: async () => call({ address: helper, abi: keeperAbi, functionName: "watch", args: [LOOP_COINS[coin].vToken, VENUS.USDC.vToken, untilThen(), l.act, l.goal, maxLoss] }),
});
export const endRule = (helper: Address): Step => ({ label: "Turn off auto-rebalance", note: "From now on, only you change this loop.", call: call({ address: helper, abi: keeperAbi, functionName: "stop" }) });

/**
 * A rule and a loop have to change together, and there's always a moment when only one of them has. An old rule may not act on the
 * new loop in that moment, and a new rule may not act on the old one. `first` says whether the rule goes before the loop.
 */
export const ruleFirst = (live: boolean, /** Null when there's no loan yet, or other savings cover it. */ roomNow: number | null, next: Limits) => live && (roomNow === null || next.act < roomNow * 100);

/* ---------- by hand ---------- */
export type Change = { way: "more" | "less"; /** Of the loan when it grows, of the coin when it shrinks. In that coin's own smallest units. */ amount: bigint };
type Now = { coin: Play; /** What's saved and what's owed, in dollars with 18 decimals. */ has: bigint; debt: bigint; /** Venus's own prices. */ price: bigint; loanPrice: bigint };
/**
 * What it takes to get from the size a loop has now to `times`, with none of your own money. The swap costs a little, and that comes
 * out of what's yours, so it's counted. Null when there's nothing worth changing.
 */
export function toTimes({ coin, has, debt, price, loanPrice }: Now, times: number): Change | null {
  const V = Number(has) / 1e18, E = V - Number(debt) / 1e18, fee = coin === "USDC" ? 0 : SWAP_FEE / 100;
  if (E <= 0 || times < 1) return null;
  const more = (times * E - V) / (1 - fee + times * fee), less = (V - times * E) / (1 - times * fee), usd = Math.max(more, less);
  if (usd < 0.05) return null;
  const units = (p: bigint) => (BigInt(Math.round(usd * 1e6)) * 10n ** 12n * ONE) / p;
  return more > 0 ? { way: "more", amount: units(loanPrice) } : { way: "less", amount: units(price) };
}
/** One transaction through Venus's one-click contract. `ask` gets the signed quote, which has to be fresh. */
export function changeLoop(coin: Play, c: Change, p: { price: bigint; loanPrice: bigint }, ask: (give: Play, get: Play, amount: bigint, fair: bigint) => Promise<LoopQuote>): Step {
  const market = sideOf(coin).vToken, loan = VENUS.USDC.vToken, up = c.way === "more";
  if (coin === "USDC") return { label: up ? "Borrow more and save it" : "Repay part of the loan from your savings", call: call({ address: ONE_CLICK, abi: oneClickAbi, functionName: up ? "enterSingleAssetLeverage" : "exitSingleAssetLeverage", args: up ? [market, 0n, c.amount] : [market, c.amount] }) };
  const fair = up ? inOther(c.amount, p.loanPrice, p.price) : inOther(c.amount, p.price, p.loanPrice), least = leastFrom(fair);
  return up
    ? { label: `Borrow more USDC and buy ${coin}`, wait: "Asking Venus for a price…", call: async () => call({ address: ONE_CLICK, abi: oneClickAbi, functionName: "enterLeverageFromBorrow", args: [market, loan, 0n, c.amount, least, (await ask("USDC", coin, c.amount, fair)).data] }) }
    : { label: `Sell some ${coin} and repay part of the loan`, note: "Anything left over from the sale comes to your wallet.", wait: "Asking Venus for a price…", call: async () => call({ address: ONE_CLICK, abi: oneClickAbi, functionName: "exitLeverage", args: [market, c.amount, loan, least, least, (await ask(coin, "USDC", c.amount, fair)).data] }) };
}
