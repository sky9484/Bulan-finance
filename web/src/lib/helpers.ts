"use client";
import { useSyncExternalStore } from "react";
import type { Address } from "viem";
import { LOOP_HELPER } from "./loopKeep";
import { onThisComputer } from "./private";
import { cleanHelper, HELPER } from "./ranges";

/** Two small contracts of ours can do something for you while you're away: one keeps pool ranges in range, the other keeps loops at their size. */
export type Helper = "ranges" | "loops";
/** On the owner's own computer, a helper they just published works at once, before it's in the code. */
const LIVE: Record<Helper, Address | null> = { ranges: HELPER, loops: LOOP_HELPER }, SLOT: Record<Helper, string> = { ranges: "bulan.helper.v1", loops: "bulan.loophelper.v1" };
const listeners = new Set<() => void>(), listen = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
const now = (k: Helper): Address | null => {
  if (LIVE[k] || !onThisComputer()) return LIVE[k];
  try { return cleanHelper(localStorage.getItem(SLOT[k])); } catch { return null; }
};
export function saveHelper(k: Helper, a: Address) { try { localStorage.setItem(SLOT[k], a); } catch { /* no storage */ } listeners.forEach((f) => f()); }
/** Null until someone has published it. */
export const useHelper = (k: Helper) => useSyncExternalStore(listen, () => now(k), () => LIVE[k]);
