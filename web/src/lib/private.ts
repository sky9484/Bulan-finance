"use client";
import { useSyncExternalStore } from "react";
import type { Address } from "viem";
import { deployment } from "./deployment";
import { cleanSide, PUBLISHED, type PrivateSide, type PrivateVault } from "./sealed";

/** On this computer only, addresses you just published yourself work at once, before they're in the code. */
export const DRAFT_SLOT = "bulan.private.v1";
/** The vault's private side came later, so it has a place of its own. It names the vault and the sealed USDT it was made for. */
export const VAULT_SLOT = "bulan.pvault.v1";
export type VaultDraft = PrivateVault & { vault: Address; money: Address };
/** Sealed USDC, the private side of its vault, the auditors' book, sealed papers and full-moon savings came last. `beside` is the sealed USDT they were made next to. */
export const SECOND_SLOT = "bulan.second.v1";
export type SecondDraft = { chainId: number; beside: Address; usdc: Address; book: Address; papers: Address; moon?: Address; family?: Address } & Partial<PrivateVault>;
/** Corrected contracts, while they're being published to take the place of ones in the code. `earlier` is the savings contract they replace. They start working once the addresses are in the code. */
export const FIXED_SLOT = "bulan.fixed.v1";
export type FixedDraft = { chainId: number; earlier: Address; moon?: Address; family?: Address; book?: Address; ranges?: Address; /** In the order the launch makes them: see launchPlans. */ vaults?: Record<string, Address>; shares?: Address; desk?: Address };
export const onThisComputer = () => typeof location !== "undefined" && ["localhost", "127.0.0.1"].includes(location.hostname);
const parse = (text: string | null): unknown => { try { return text ? JSON.parse(text) : null; } catch { return null; } };
const same = (a: unknown, b: string) => typeof a === "string" && a.toLowerCase() === b.toLowerCase();
/** A draft for another vault, or for other sealed USDT, is left alone: its desk couldn't work with ours. */
export function withVault(side: PrivateSide | null, x: unknown): PrivateSide | null {
  const d = x as Partial<VaultDraft> | null;
  return side && !side.vault && d && same(d.vault, deployment.vault) && same(d.money, side.money) ? cleanSide({ ...side, vault: { shares: d.shares, desk: d.desk } }) : side;
}
/** Only what isn't in the code yet is taken from a draft. */
export function withSecond(side: PrivateSide | null, x: unknown): PrivateSide | null {
  const d = x as Partial<SecondDraft> | null;
  if (!side || !d || d.chainId !== side.chainId || !same(d.beside, side.money)) return side;
  const usdc = side.usdc?.desk ? side.usdc : side.usdc && !same(d.usdc, side.usdc.money) ? side.usdc : { money: d.usdc, shares: d.shares, desk: d.desk };
  return cleanSide({ ...side, usdc, book: side.book ?? d.book, papers: side.papers ?? d.papers, ...(side.moon ? {} : { moon: d.moon, family: d.family }) });
}
let seen = "", draft: PrivateSide | null = PUBLISHED;
const listeners = new Set<() => void>();
function now(): PrivateSide | null {
  if ((PUBLISHED?.vault && PUBLISHED.usdc?.desk && PUBLISHED.book && PUBLISHED.papers && PUBLISHED.moon) || !onThisComputer()) return PUBLISHED;
  let side: string | null = null, vault: string | null = null, second: string | null = null;
  try { side = PUBLISHED ? null : localStorage.getItem(DRAFT_SLOT); vault = localStorage.getItem(VAULT_SLOT); second = localStorage.getItem(SECOND_SLOT); } catch { /* no storage */ }
  const text = `${side}|${vault}|${second}`;
  if (text !== seen) { seen = text; draft = withSecond(withVault(PUBLISHED ?? cleanSide(parse(side)), parse(vault)), parse(second)); }
  return draft;
}
const save = (slot: string, x: unknown) => { try { localStorage.setItem(slot, JSON.stringify(x)); } catch { /* no storage */ } listeners.forEach((f) => f()); };
export const saveDraft = (side: PrivateSide) => save(DRAFT_SLOT, side);
export const saveVaultDraft = (v: PrivateVault, money: Address) => save(VAULT_SLOT, { ...v, vault: deployment.vault, money });
export const saveSecondDraft = (d: SecondDraft) => save(SECOND_SLOT, d);
export const saveFixedDraft = (d: FixedDraft) => save(FIXED_SLOT, d);
export const readFixedDraft = (): FixedDraft | null => { try { return parse(localStorage.getItem(FIXED_SLOT)) as FixedDraft | null; } catch { return null; } };
/** Null until the private contracts are on this network. */
export const usePrivate = () => useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, now, () => PUBLISHED);
