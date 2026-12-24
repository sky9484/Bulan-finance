"use client";
import { useSyncExternalStore } from "react";
import type { Address } from "viem";
import { cleanName } from "./book";
import { useWho } from "./look";
import { isSolana } from "./solana";
import type { Proof } from "./solwallets";

/** What someone tells us about themselves: a name only they see, and a Solana wallet they proved is theirs. Kept in this browser, for each wallet. */
export type Linked = Proof & { at: number };
export type Profile = { name: string; sol: Linked | null };
export const EMPTY: Profile = { name: "", sol: null };
const SLOT = "bulan.profile.v1", listeners = new Set<() => void>();

export function cleanProfile(raw: unknown): Profile {
  const x = (raw && typeof raw === "object" ? raw : {}) as { name?: unknown; sol?: Partial<Linked> | null }, s = x.sol;
  const sol = s && isSolana(s.address) && typeof s.wallet === "string" && typeof s.text === "string" && s.text.includes(s.address) && typeof s.signature === "string" && Number.isFinite(s.at) ? { address: s.address, wallet: s.wallet.slice(0, 40), text: s.text, signature: s.signature, at: s.at! } : null;
  return { name: typeof x.name === "string" ? cleanName(x.name).trim() : "", sol };
}
const all = (): Record<string, unknown> => { try { const x: unknown = JSON.parse(localStorage.getItem(SLOT) ?? "{}"); return x && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, unknown>) : {}; } catch { return {}; } };
const kept = new Map<string, { from: string; is: Profile }>();
export function getProfile(me: Address | null | undefined): Profile {
  if (!me || typeof window === "undefined") return EMPTY;
  const key = me.toLowerCase(), raw = all()[key], from = JSON.stringify(raw) ?? "", had = kept.get(key);
  if (had && (had.from === from || from === "")) return had.is;
  const is = raw === undefined ? EMPTY : cleanProfile(raw);
  kept.set(key, { from, is });
  return is;
}
export function saveProfile(me: Address, part: Partial<Profile>) {
  const key = me.toLowerCase(), is = cleanProfile({ ...getProfile(me), ...part });
  kept.set(key, { from: JSON.stringify(is), is });
  try { localStorage.setItem(SLOT, JSON.stringify({ ...all(), [key]: is })); } catch { /* it's kept above */ }
  listeners.forEach((f) => f());
}
export function useProfile(): Profile {
  const me = useWho();
  return useSyncExternalStore((f) => { listeners.add(f); addEventListener("storage", f); return () => { listeners.delete(f); removeEventListener("storage", f); }; }, () => getProfile(me), () => EMPTY);
}
