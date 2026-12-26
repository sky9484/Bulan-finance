"use client";
import { useSyncExternalStore } from "react";
import { onThisComputer } from "./private";
import { cleanVaults, PUBLISHED_VAULTS, type VaultBook } from "./vaults";

/** Where each vault lives. On the owner's own computer, vaults they just published work at once, before they're in the code. */
const SLOT = "bulan.vaults.v1", listeners = new Set<() => void>();
let was: string | null = null, book: VaultBook = PUBLISHED_VAULTS;
const now = (): VaultBook => {
  if (!onThisComputer()) return PUBLISHED_VAULTS;
  let text = "";
  try { text = localStorage.getItem(SLOT) ?? ""; } catch { /* no storage */ }
  // The same object as long as nothing changed, so the page doesn't draw itself again for nothing.
  if (text !== was) { was = text; let saved: VaultBook = {}; try { saved = cleanVaults(JSON.parse(text || "{}")); } catch { /* start from the code */ } book = { ...saved, ...PUBLISHED_VAULTS }; }
  return book;
};
export function saveVaults(b: VaultBook) { try { localStorage.setItem(SLOT, JSON.stringify(b)); } catch { /* no storage */ } listeners.forEach((f) => f()); }
export const useVaultBook = () => useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, now, () => PUBLISHED_VAULTS);
