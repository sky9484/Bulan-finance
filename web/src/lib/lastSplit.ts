"use client";
import { useEffect, useState } from "react";

/** How someone split their money last time, so pay that arrives can go the same way. It's kept on this device only. */
export type LastSplit = { defi: number; fund: string };
const SLOT = "bulan.split.v1";
export const cleanSplit = (x: unknown): LastSplit | null => { const s = x as Partial<LastSplit> | null; return s && typeof s === "object" && Number.isInteger(s.defi) && s.defi! >= 0 && s.defi! <= 100 && typeof s.fund === "string" && /^[a-z-]{3,40}$/.test(s.fund) ? { defi: s.defi!, fund: s.fund } : null; };
export const keepSplit = (s: LastSplit) => { try { localStorage.setItem(SLOT, JSON.stringify(s)); } catch { /* a private window forgets it, and that's fine */ } };
export function useLastSplit() {
  const [s, set] = useState<LastSplit | null>(null);
  useEffect(() => { try { set(cleanSplit(JSON.parse(localStorage.getItem(SLOT) ?? "null"))); } catch { set(null); } }, []);
  return s;
}
