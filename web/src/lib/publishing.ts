"use client";
import { type Abi, type Address, getContractAddress, type Hex, type TransactionReceipt } from "viem";
import { type Auditor, fromCode, TEST_NOTICE } from "./audit";
import { deployment, fundByKey } from "./deployment";
import { TEST_TIMES } from "./family";
import { MOON_RULES, nightsFrom } from "./moon";
import type { PrivateSide } from "./sealed";
import type { Publish, Step } from "./useTx";
import { VAULTS } from "./vaults";

/** The rules every private desk is born with. Nobody can change them later. */
export const RULES = { window: 300, patience: 86_400, minOrders: 3, minOrder: 1_000_000n } as const;
export type Built = Record<"SealedUSDT" | "MemoryBook" | "SealedUnits" | "BuyDesk" | "ExitDesk", { abi: Abi; bytecode: Hex }>;
/** One fund's private contracts so far, and the router they belong to. `linked` is the last step. */
export type HalfFund = { router?: Address; units?: Address; buy?: Address; exit?: Address; linked?: boolean };

/**
 * Several contracts in a row, where each may need the address the one before it got. Every step first notes what the last one made,
 * and `noted` saves it, so a closed tab never means starting again.
 */
export function inARow(noted: (r: TransactionReceipt) => void) {
  let keep: ((r: TransactionReceipt) => void) | null = null;
  const settle = (last: TransactionReceipt | null) => { if (last && keep) { keep(last); keep = null; noted(last); } };
  const step = (label: string, note: string, what: () => Awaited<ReturnType<Extract<Step["call"], (...a: never[]) => unknown>>>, done: (r: TransactionReceipt) => void): Step => ({ label, note, wait: "", call: async (last) => { settle(last); keep = done; return what(); } });
  const publish = (label: string, what: () => Publish, set: (a: Address) => void, note = "Publishes one contract. It costs a little test BNB.") =>
    step(label, note, what, (r) => { if (!r.contractAddress) throw new Error("BNB Chain didn’t return an address for the contract."); set(r.contractAddress); });
  return { settle, step, publish };
}

/** What's left to do for one fund's private orders: its sealed units, two desks, and joining them up. */
export function privateSteps(row: ReturnType<typeof inARow>, built: Built, me: Address, money: () => Address, fund: { name: string; symbol: string; router: () => Address }, mine: HalfFund): Step[] {
  const rules = [RULES.window, RULES.patience, RULES.minOrders, RULES.minOrder];
  return [
    ...(mine.units ? [] : [row.publish(`Sealed units, ${fund.name}`, () => ({ ...built.SealedUnits, args: [`Sealed ${fund.name}`, `s${fund.symbol}`, fund.router(), me] }), (a) => { mine.router = fund.router(); mine.units = a; })]),
    ...(mine.buy ? [] : [row.publish(`Buying desk, ${fund.name}`, () => ({ ...built.BuyDesk, args: [money(), mine.units, fund.router(), ...rules] }), (a) => { mine.buy = a; })]),
    ...(mine.exit ? [] : [row.publish(`Withdrawal desk, ${fund.name}`, () => ({ ...built.ExitDesk, args: [mine.units, money(), fund.router(), ...rules] }), (a) => { mine.exit = a; })]),
    ...(mine.linked ? [] : [row.step(`Join them up, ${fund.name}`, "Tells the units which desk may hand them back. Works once.", () => ({ address: mine.units!, abi: built.SealedUnits.abi, functionName: "setExitDesk", args: [mine.exit!] }), () => { mine.linked = true; })]),
  ];
}
/** The last set: sealed USDC with the auditors' book and the sealed papers, the USDC Vault's private side, and savings that pay at full moon. */
export type LastBuilt = Record<"SecondLaunch" | "PrivateVaultLaunch" | "MoonLaunch" | "AuditBook", { abi: Abi; bytecode: Hex }>;
/** Funds the interest can buy at full moon. The Government Bond Fund waits for its licence, so it isn't one of them. */
export const MOON_FUNDS = ["shariah-income", "money-market"] as const;
export const secondArgs = (usdc: Address, auditor?: Address) => [usdc, "Sealed USDC", "sUSDC", deployment.registry, TEST_NOTICE, auditor ? [auditor] : [], auditor ? [fromCode("MY")] : [], auditor ? ["Demo auditor"] : []] as const;
export const usdcVaultArgs = (vault: Address, sealedUsdc: Address) => [vault, sealedUsdc, "Sealed USDC Vault", "sVaultUSDC", RULES.window, RULES.patience, RULES.minOrders, RULES.minOrder] as const;
/**
 * The contracts one publishing contract made, in the order it made them. Their addresses follow from its own, so nothing has to be read,
 * and a slow server can never make us lose one.
 */
export const madeBy = (launch: Address, n: number) => Array.from({ length: n }, (_, i) => getContractAddress({ from: launch, nonce: BigInt(i + 1) }));
/** `me` is the wallet our part of the interest goes to. `now` is in seconds. */
export const moonArgs = (side: PrivateSide, me: Address, now: number) => [side.money, side.vault!.shares, me, [...MOON_RULES.fees], [MOON_RULES.counting, MOON_RULES.patience, MOON_RULES.fills], [...TEST_TIMES], nightsFrom(now), MOON_FUNDS.filter((k) => side.funds[k]).map((k) => ({ units: side.funds[k].units, router: fundByKey(k)!.router }))] as const;
/** The auditors' book by itself. Whoever was already accepted stays accepted, with the same country and name. */
export const bookArgs = (now: readonly Auditor[]) => { const on = now.filter((a) => a.accepted); return [deployment.registry, TEST_NOTICE, on.map((a) => a.who), on.map((a) => fromCode(a.country)), on.map((a) => a.name)] as const; };
/** The lending vaults one launch made, by name. They come in the order they were asked for. */
export const madeVaults = (launch: Address): Record<string, Address> => { const list = VAULTS.filter((v) => v.market), at = madeBy(launch, list.length); return Object.fromEntries(list.map((v, i) => [v.id, at[i]])); };
export const privateLeft = (f?: HalfFund) => 4 - [f?.units, f?.buy, f?.exit, f?.linked].filter(Boolean).length;
