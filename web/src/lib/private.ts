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
export const onThisComputer = () => typeof location !== "undefined" && ["localhost", "127.0.0.1"].includes(location.hostname);
const parse = (text: string | null): unknown => { try { return text ? JSON.parse(text) : null; } catch { return null; } };
const same = (a: unknown, b: string) => typeof a === "string" && a.toLowerCase() === b.toLowerCase();
/** A draft for another vault, or for other sealed USDT, is left alone: its desk couldn't work with ours. */
export function withVault(side: PrivateSide | null, x: unknown): PrivateSide | null {
  const d = x as Partial<VaultDraft> | null;
  return side && !side.vault && d && same(d.vault, deployment.vault) && same(d.money, side.money) ? cleanSide({ ...side, vault: { shares: d.shares, desk: d.desk } }) : side;
}
let seen = "", draft: PrivateSide | null = PUBLISHED;
const listeners = new Set<() => void>();
function now(): PrivateSide | null {
  if (PUBLISHED?.vault || !onThisComputer()) return PUBLISHED;
  let side: string | null = null, vault: string | null = null;
  try { side = PUBLISHED ? null : localStorage.getItem(DRAFT_SLOT); vault = localStorage.getItem(VAULT_SLOT); } catch { /* no storage */ }
  const text = `${side}|${vault}`;
  if (text !== seen) { seen = text; draft = withVault(PUBLISHED ?? cleanSide(parse(side)), parse(vault)); }
  return draft;
}
const save = (slot: string, x: unknown) => { try { localStorage.setItem(slot, JSON.stringify(x)); } catch { /* no storage */ } listeners.forEach((f) => f()); };
export const saveDraft = (side: PrivateSide) => save(DRAFT_SLOT, side);
export const saveVaultDraft = (v: PrivateVault, money: Address) => save(VAULT_SLOT, { ...v, vault: deployment.vault, money });
/** Null until the private contracts are on this network. */
export const usePrivate = () => useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, now, () => PUBLISHED);
