import { type Address, encodeAbiParameters, encodeFunctionData, type Hex, parseAbi, zeroAddress, zeroHash } from "viem";
import { BUNDLER, bundlerAbi } from "./prices";
import type { Call } from "./useTx";

/**
 * Savings that pay everybody on the same night (confidential/contracts/Moon.sol). They hold sealed shares of the Stablecoin Vault. At
 * full moon the interest since the last one is worked out while it's still sealed, and goes where each person said.
 */
export const moonAbi = parseAbi([
  "struct Member { uint48 since; uint32 next; uint8 goes; uint32 place; address to; bytes32 shares; bytes32 cost; }",
  "struct Night { uint8 state; uint48 openedAt; uint32 left; uint64 price; }",
  "struct Side { uint8 state; uint32 people; uint64 opened; uint64 rate; bytes32 total; bytes32 real; bytes32 request; }",
  "struct Due { bytes32 shares; address to; uint8 side; }",
  "struct Fund { address units; address router; }",
  "function current() view returns (uint32)",
  "function nights() view returns (uint48[])",
  "function funds() view returns (Fund[])",
  "function people() view returns (address[])",
  "function nightAt(uint32 id) view returns (uint48)",
  "function memberOf(address who) view returns (Member)",
  "function moonsOf(address who) view returns (uint256)",
  "function feeOf(address who) view returns (uint16)",
  "function feeNew() view returns (uint16)",
  "function feeFull() view returns (uint16)",
  "function feeFamily() view returns (uint16)",
  "function treasury() view returns (address)",
  "function priceNow() view returns (uint64)",
  "function night(uint32 id) view returns (Night)",
  "function side(uint32 id, uint8 which) view returns (Side)",
  "function dueTo(uint32 id, address who) view returns (Due)",
  "function toOpen(uint32 id, uint8 which) view returns (bytes32)",
  "function putIn(uint256 amount, uint8 goes, address to)",
  "function choose(uint8 goes, address to)",
  "function takeOut(bytes32 amount, bytes proof)",
  "function leave()",
  "function count(address[] who)",
  "function close()",
  "function settle(uint32 id, uint8 which, uint64 opened, bytes proof)",
  "function pay(uint32 id, address[] who)",
  "function sendFees(uint8 kind)",
  "function redirect(uint32 id, address to)",
  "error NotOurCoin(address coin)",
  "error NotHere(address who)",
  "error NotAPlace(uint8 goes, address to)",
  "error TooEarly(uint48 at)",
  "error AlreadyCounted(address who)",
  "error NotReady(uint32 id)",
  "error NothingDue(uint32 id, address who)",
  "error TooBig()",
]);

/** One moon, from full to full, in seconds, and how many of them fill yours. */
export const MOON = 2_551_443, FULL = 24;
/** Nobody's payday opens for fewer people than this. */
export const FEWEST = 3;
/** What our contract is born with. The fee is a part of the interest, in hundredths of a percent: at the start, when full, and when savings pass to a family. */
export const MOON_RULES = { fees: [1_000, 500, 100], counting: 3_600, patience: 86_400, fills: MOON } as const;
export const GOES = { stay: 0, wallet: 1, fund: 2 } as const;
export const NIGHT = ["waiting", "counting", "closing", "done"] as const;
/** The contract knows the first three. A payday is done once no total is waiting to be opened and nobody is waiting to be paid. */
export const nightState = (raw: number, sides: readonly (typeof SIDE)[number][], owed: number): (typeof NIGHT)[number] => (NIGHT[raw] === "closing" && !owed && !sides.includes("opening") ? "done" : NIGHT[raw]);
export const SIDE = ["none", "opening", "paid", "off"] as const;

/** Prices are sealed USDT for one sealed share, times 2^40. These are the contract's own sums, rounded down the same way. */
export const PRICE = 1n << 40n;
export const worthAt = (shares: bigint, price: bigint) => (shares * price) / PRICE;
export const sharesFor = (usdt: bigint, price: bigint) => (price ? (usdt * ((PRICE * PRICE) / price)) / PRICE : 0n);
/** What the savings earned since the last payday, in USDT. */
export const earned = (shares: bigint, cost: bigint, price: bigint) => { const w = worthAt(shares, price); return w > cost ? w - cost : 0n; };
export const partOf = (n: bigint, bps: number) => (n * ((BigInt(bps) * PRICE) / 10_000n)) / PRICE;

/** The full moons we wrote down, to the minute, in world time. The contract carries on by itself after the last one. */
export const FULL_MOONS = [
  "2027-01-22T12:17", "2027-02-20T23:23", "2027-03-22T10:43", "2027-04-20T22:27", "2027-05-20T10:59", "2027-06-19T00:44", "2027-07-18T15:45",
  "2027-08-17T07:29", "2027-09-15T23:03", "2027-10-15T13:47", "2027-11-14T03:26", "2027-12-13T16:09", "2028-01-12T04:03",
].map((x) => Date.parse(`${x}:00Z`) / 1000);
const DAY = 86_400;
/** On testnet there's a practice payday every evening until the first real full moon, so nobody has to wait a month to see it work. */
export function nightsFrom(now: number, moons: readonly number[] = FULL_MOONS): number[] {
  const real = moons.filter((m) => m > now + 3_600), first = real[0] ?? Infinity, at = (first === Infinity ? 0 : first % DAY), out: number[] = [];
  if (first !== Infinity) for (let t = Math.floor(now / DAY) * DAY + at; t < first - DAY / 2; t += DAY) if (t > now + 3_600) out.push(t);
  return [...out, ...real];
}
export const isFullMoon = (at: number) => FULL_MOONS.some((m) => Math.abs(m - at) < 60) || at > FULL_MOONS.at(-1)!;
/** The next full moon in the sky, whatever the contract does. */
export const nextFullMoon = (now: number) => FULL_MOONS.find((m) => m > now) ?? FULL_MOONS.at(-1)! + Math.ceil((now - FULL_MOONS.at(-1)!) / MOON) * MOON;

/** How full your own moon is, from 0 to 1, and what we keep of the interest at that point. */
export const fullness = (since: number, now: number, fills = MOON) => (since ? Math.min(1, Math.max(0, (now - since) / fills / FULL)) : 0);
export const feeAfter = (moons: number, [start, end]: readonly number[] = MOON_RULES.fees) => Math.floor(start - Math.floor(((start - end) * Math.min(moons, FULL)) / FULL));

/** What goes along with sealed shares, so one signature both moves them and says where the interest goes. */
export const choiceData = (goes: number, to: Address): Hex => encodeAbiParameters([{ type: "uint8" }, { type: "address" }], [goes, goes ? to : zeroAddress]);

/* ---------- a payday ---------- */
/** Four people are counted in one transaction and five paid, which leaves a fifth of what Zama and BNB Chain allow. */
export const COUNT_AT_ONCE = 4, PAY_AT_ONCE = 5;
export const inGroups = <T>(all: readonly T[], size: number): T[][] => Array.from({ length: Math.ceil(all.length / size) }, (_, i) => all.slice(i * size, (i + 1) * size));
/** Opens one place's total and pays the people who chose it, in one transaction. If the vault or the fund can't take it yet, nothing changes and it can be tried again. After a day, everybody's interest stays in their savings instead. */
export const settleAndPay = (moon: Address, id: number, which: number, opened: bigint, proof: Hex, who: readonly Address[]): Call => ({
  address: BUNDLER, abi: bundlerAbi, functionName: "aggregate3",
  args: [[
    { target: moon, allowFailure: false, callData: encodeFunctionData({ abi: moonAbi, functionName: "settle", args: [id, which, opened, proof] }) },
    ...who.slice(0, PAY_AT_ONCE).map((p) => ({ target: moon, allowFailure: true, callData: encodeFunctionData({ abi: moonAbi, functionName: "pay", args: [id, [p]] }) })),
  ]],
  // Skipping somebody would also hide a payment that ran out of gas, so a wallet can't work out by itself how much this needs.
  gas: 2_600_000n + 1_700_000n * BigInt(Math.min(who.length, PAY_AT_ONCE)),
}) as unknown as Call;
export const isSet = (h?: string): h is Hex => !!h && h !== zeroHash;
