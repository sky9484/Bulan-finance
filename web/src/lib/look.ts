"use client";
import { useSyncExternalStore } from "react";
import type { Address } from "viem";
import { useAccount } from "wagmi";

/**
 * Looking around without an account. Every screen opens, with nothing in it and nothing to sign.
 * It lasts until the tab closes, and signing in ends it.
 */
const SLOT = "bulan.look.v1", SIGN_IN = "bulan:signin";
let on: boolean | null = null;
const listeners = new Set<() => void>();
const read = () => {
  if (on === null) { try { on = sessionStorage.getItem(SLOT) === "1"; } catch { on = false; } }
  return on;
};
export function look(yes: boolean) {
  on = yes;
  try { if (yes) sessionStorage.setItem(SLOT, "1"); else sessionStorage.removeItem(SLOT); } catch { /* private window: it lasts until the page reloads */ }
  listeners.forEach((f) => f());
}
export const useLooking = () => useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, read, () => false);

/** An empty wallet that belongs to nobody, so a visitor's figures are real zeros and not guesses. */
export const GUEST: Address = "0x000000000000000000000000000000000b01a000";
/** Whose figures to read: yours, or the empty wallet's while you look around. For reading only. Signing always asks for the real one. */
export function useWho(): Address | undefined {
  const { address } = useAccount(), looking = useLooking();
  return address ?? (looking ? GUEST : undefined);
}

/** Opens the sign-in window from anywhere, such as a button that needs a wallet. */
export const askSignIn = () => dispatchEvent(new Event(SIGN_IN));
export const onAskSignIn = (f: () => void) => { addEventListener(SIGN_IN, f); return () => removeEventListener(SIGN_IN, f); };
