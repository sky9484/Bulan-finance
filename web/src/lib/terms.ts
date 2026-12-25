"use client";
import { useSyncExternalStore } from "react";
import type { Address, Hex } from "viem";

/** Change the date whenever the words below change, and everyone is asked again. */
export const TERMS_DATE = "26 Dec 2026";
export const STATEMENTS = [
  { title: "Where I am", text: "I’m not a US person, and I’m not in a country or territory under sanctions." },
  { title: "Risk", text: "I can lose money. Rates and past results aren’t promises, and some funds are for sophisticated investors only." },
  { title: "Who runs what", text: "Others run the open protocols, and Bulan’s own team runs the demo funds. Code can fail, and a loan can be sold off when prices fall." },
  { title: "My wallet", text: "Only I control my wallet. Bulan never holds my money, and nobody can bring back money I send to the wrong address." },
  { title: "This is a test", text: "Everything here runs on a test network. Test coins have no value, and nothing here is an offer." },
] as const;
/** The same statements, numbered, as they go into the message the wallet signs. */
export const termsLines = () => [`I read and agree to these terms, dated ${TERMS_DATE}:`, ...STATEMENTS.map((s, i) => `${i + 1}. ${s.text}`)];

const SLOT = "bulan.terms.v1";
type Kept = Record<string, { date: string; at: string; signature: Hex }>;
const listeners = new Set<() => void>();
const read = (): Kept => { try { const x: unknown = JSON.parse(localStorage.getItem(SLOT) ?? "{}"); return x && typeof x === "object" && !Array.isArray(x) ? (x as Kept) : {}; } catch { return {}; } };
/** For private windows, where nothing can be saved: it lasts until the page reloads. */
let here: Kept = {};
export function keepAgreed(me: Address, signature: Hex) {
  const one = { [me.toLowerCase()]: { date: TERMS_DATE, at: new Date().toISOString(), signature } };
  here = { ...here, ...one };
  try { localStorage.setItem(SLOT, JSON.stringify({ ...read(), ...one })); } catch { /* it's kept in `here` */ }
  listeners.forEach((f) => f());
}
const agreedAt = (me: Address | undefined) => { const k = me ? { ...read(), ...here }[me.toLowerCase()] : undefined; return k?.date === TERMS_DATE ? k.at : null; };
/** When this wallet agreed to today's terms, or null. */
export const useAgreed = (me: Address | undefined) => useSyncExternalStore((f) => { listeners.add(f); addEventListener("storage", f); return () => { listeners.delete(f); removeEventListener("storage", f); }; }, () => agreedAt(me), () => null);
