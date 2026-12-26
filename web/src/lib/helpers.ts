"use client";
import { useSyncExternalStore } from "react";
import type { Address } from "viem";
import { BOTH, learnBoth } from "./both";
import { deployment } from "./deployment";
import { LOOP_HELPER } from "./loopKeep";
import { onThisComputer } from "./private";
import { cleanHelper, HELPER, RUNS } from "./ranges";

/**
 * Three small contracts of ours. One keeps pool ranges in range while you're away, one keeps loops at their size, and Both Sides splits
 * one deposit between the vault and a fund.
 */
export type Helper = "ranges" | "loops" | "both";
/** On the owner's own computer, one they just published works at once, before it's in the code. */
const LIVE: Record<Helper, Address | null> = { ranges: HELPER, loops: LOOP_HELPER, both: BOTH }, SLOT: Record<Helper, string> = { ranges: "bulan.helper.v1", loops: "bulan.loophelper.v1", both: "bulan.both.v1" };
const listeners = new Set<() => void>(), listen = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
const now = (k: Helper): Address | null => {
  if (LIVE[k] || !onThisComputer()) return LIVE[k];
  let a: Address | null = null;
  try { a = cleanHelper(localStorage.getItem(SLOT[k])); } catch { /* no storage */ }
  // The menu and the assistant ask whether Both Sides is open without reading storage themselves.
  if (k === "both") learnBoth(a);
  return a;
};
export function saveHelper(k: Helper, a: Address) { try { localStorage.setItem(SLOT[k], a); } catch { /* no storage */ } listeners.forEach((f) => f()); }
/** What goes into the code once they're published. All three share one file, so copying any one of them brings the others along. */
export const helperLines = (h: Record<Helper, Address | null>) => JSON.stringify({ chainId: deployment.chainId, ranges: h.ranges, loops: h.loops, both: h.both, runs: RUNS }, null, 2);
/** Null until someone has published it. */
export const useHelper = (k: Helper) => useSyncExternalStore(listen, () => now(k), () => LIVE[k]);
