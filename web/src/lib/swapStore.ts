"use client";
import { useSyncExternalStore } from "react";
import type { CoinId } from "./swap";

/** The small swap window that opens over any page. It remembers nothing: it closes when you leave the page. */
type Shown = { want: CoinId } | null;
let shown: Shown = null;
const listeners = new Set<() => void>();
const set = (x: Shown) => { shown = x; listeners.forEach((f) => f()); };

/** The coin a page works with, so the window opens on it. */
export const coinFor = (path: string): CoinId => (/^\/app\/(loop|lend)/.test(path) ? "USDC" : /^\/app\/(vault|markets|funds|sealed|pools)/.test(path) ? "tUSDT" : "BUSD");
export const openSwap = (path: string) => set({ want: coinFor(path) });
export const closeSwap = () => { if (shown) set(null); };
export const useSwapWindow = () => useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => shown, () => null);
