"use client";
import type { Abi, Address, Hex, TransactionReceipt } from "viem";
import type { Publish, Step } from "./useTx";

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
export const privateLeft = (f?: HalfFund) => 4 - [f?.units, f?.buy, f?.exit, f?.linked].filter(Boolean).length;
