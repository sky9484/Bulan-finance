"use client";
import { useEffect, useSyncExternalStore } from "react";
import type { Facts } from "./security";

/** One set of live checks for the whole page: the dot in the menu, the window and the security page all read this. */
type Shown = { open: boolean; facts: Facts | null; /** When this browser got them. */ got: number; failed: boolean };
const FIRST: Shown = { open: false, facts: null, got: 0, failed: false };
let shown = FIRST, busy: Promise<void> | null = null;
const listeners = new Set<() => void>();
const set = (change: Partial<Shown>) => { shown = { ...shown, ...change }; listeners.forEach((f) => f()); };

export const openSecurity = () => set({ open: true });
export const closeSecurity = () => set({ open: false });
export const useSecurity = () => useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => shown, () => FIRST);

export function loadChecks() {
  return (busy ??= fetch("/api/security", { cache: "no-store", signal: AbortSignal.timeout(15_000) })
    .then((r) => (r.ok ? (r.json() as Promise<Facts>) : Promise.reject(new Error(String(r.status)))))
    .then((facts) => set({ facts, got: Date.now(), failed: false }), () => set({ failed: true }))
    .finally(() => { busy = null; }));
}
/** Asks now, then every 30 seconds for as long as somebody's looking. */
export function useWatch(on = true) {
  useEffect(() => {
    if (!on) return;
    void loadChecks();
    const t = setInterval(() => { if (!document.hidden) void loadChecks(); }, 30_000);
    return () => clearInterval(t);
  }, [on]);
}
