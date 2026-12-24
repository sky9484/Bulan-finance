"use client";
import { useSyncExternalStore } from "react";

/**
 * Bulan can lock itself when nobody has touched it for a while. It covers everything until the wallet says yes. The lock is kept in
 * the browser, so a reload or a second tab doesn't get around it. It doesn't lock the wallet itself: MetaMask has its own lock.
 */
const LOCKED = "bulan.locked.v1", SEEN = "bulan.seen.v1", listeners = new Set<() => void>();
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* private window */ } };
/** For private windows, where nothing can be saved. */
let here: string | null = null;
export const lockNow = (me: string) => { here = me.toLowerCase(); put(LOCKED, here); listeners.forEach((f) => f()); };
export const openNow = () => { here = null; put(LOCKED, null); touched(true); listeners.forEach((f) => f()); };
export const useLocked = (me: string | undefined) => useSyncExternalStore((f) => { listeners.add(f); addEventListener("storage", f); return () => { listeners.delete(f); removeEventListener("storage", f); }; }, () => !!me && (get(LOCKED) ?? here) === me.toLowerCase(), () => false);

let last = 0;
/** Written down at most every five seconds. */
export function touched(now = false) { const t = Date.now(); if (now || t - last > 5000) { last = t; put(SEEN, String(t)); } }
/** Has it been quiet for this many minutes, in every tab? */
export function quietFor(minutes: number, now = Date.now()): boolean {
  const seen = Math.max(last, Number(get(SEEN)) || 0);
  return minutes > 0 && seen > 0 && now - seen > minutes * 60_000;
}
