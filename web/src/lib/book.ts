"use client";
import { useSyncExternalStore } from "react";
import { type Address, isAddress } from "viem";
import { useWho } from "./look";
import type { Safety } from "./safety";

/** Someone they send to. Without a name, it's only an address they have sent to before. `at` is when it was saved, `sent` when money last went there. */
export type Friend = { address: Address; name: string; at: number; sent?: number };
const SLOT = "bulan.book.v1", MOST = 60, HOUR = 3600_000, listeners = new Set<() => void>();
export const NAME_MOST = 24;
export const cleanName = (x: string) => x.replace(/[^\p{L}\p{N} '’.&-]/gu, "").replace(/\s+/g, " ").slice(0, NAME_MOST);
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export function cleanBook(raw: unknown): Friend[] {
  return (Array.isArray(raw) ? raw : []).filter((f): f is Friend => !!f && typeof f === "object" && typeof f.address === "string" && isAddress(f.address) && typeof f.name === "string" && Number.isFinite(f.at))
    .map((f) => ({ address: f.address, name: cleanName(f.name).trim(), at: f.at, ...(Number.isFinite(f.sent) && { sent: f.sent }) })).slice(0, MOST);
}
const all = (): Record<string, unknown> => { try { const x: unknown = JSON.parse(localStorage.getItem(SLOT) ?? "{}"); return x && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, unknown>) : {}; } catch { return {}; } };
const NONE: Friend[] = [], kept = new Map<string, { from: string; is: Friend[] }>();
export function getBook(me: Address | null | undefined): Friend[] {
  if (!me || typeof window === "undefined") return NONE;
  const key = me.toLowerCase(), raw = all()[key], from = JSON.stringify(raw) ?? "", had = kept.get(key);
  if (had && (had.from === from || from === "")) return had.is;
  const is = raw === undefined ? NONE : cleanBook(raw);
  kept.set(key, { from, is });
  return is;
}
function setBook(me: Address, book: Friend[]) {
  const key = me.toLowerCase(), is = cleanBook(book);
  kept.set(key, { from: JSON.stringify(is), is });
  try { localStorage.setItem(SLOT, JSON.stringify({ ...all(), [key]: is })); } catch { /* it's kept above */ }
  listeners.forEach((f) => f());
}
export const useBook = () => { const me = useWho(); return useSyncExternalStore((f) => { listeners.add(f); addEventListener("storage", f); return () => { listeners.delete(f); removeEventListener("storage", f); }; }, () => getBook(me), () => NONE); };

/** A new name for an address they already saved doesn't start the wait again. An address they only sent to does wait. */
export function saveFriend(me: Address, address: Address, name: string, now = Date.now()) {
  const book = getBook(me), had = book.find((f) => same(f.address, address));
  setBook(me, [{ address, name, at: had?.name ? had.at : now, ...(had?.sent && { sent: had.sent }) }, ...book.filter((f) => f !== had)]);
}
/** The address stays known, so a look-alike of it still gets caught. */
export function dropFriend(me: Address, address: Address) { setBook(me, getBook(me).map((f) => (same(f.address, address) ? { ...f, name: "" } : f))); }
export function noteSent(me: Address, address: Address, now = Date.now()) {
  const book = getBook(me), had = book.find((f) => same(f.address, address));
  setBook(me, had ? book.map((f) => (f === had ? { ...f, sent: now } : f)) : [...book, { address, name: "", at: now, sent: now }]);
}

/**
 * People check the first and last few characters, so thieves make addresses where those match. This catches one that has the
 * same three at each end as an address they know, and is another address all the same. By chance that happens once in 16 million.
 */
export function lookAlike(to: string, known: readonly string[]): string | null {
  const t = to.toLowerCase();
  return known.find((k) => { const x = k.toLowerCase(); return x !== t && x.slice(2, 5) === t.slice(2, 5) && x.slice(-3) === t.slice(-3); }) ?? null;
}
export type Verdict = { stop?: string; note?: string; friend?: Friend };
/** May money go to this address, under their own rules? */
export function checkFriend(to: Address, me: Address, book: readonly Friend[], rules: Pick<Safety, "onlyBook" | "hold">, now = Date.now()): Verdict {
  const f = book.find((x) => same(x.address, to)), friend = f?.name ? f : undefined, twin = f ? null : lookAlike(to, [me, ...book.map((x) => x.address)]);
  if (twin) { const who = book.find((x) => x.address === twin)?.name; return { stop: `Stop. This looks like ${same(twin, me) ? "your own address" : who ? `${who}’s address` : "an address you sent to before"}, but the middle is different. That’s a well-known trick. Get the address again from the person themselves.` }; }
  if (friend) {
    const left = friend.at + rules.hold * HOUR - now;
    return left > 0 ? { friend, stop: `You saved ${friend.name} a short while ago. Your own rule makes new addresses wait ${rules.hold} hours, so you can send in ${left > HOUR ? `${Math.ceil(left / HOUR)} hours` : `${Math.max(1, Math.ceil(left / 60_000))} minutes`}.` } : { friend };
  }
  if (rules.onlyBook) return { stop: "Your own rule only lets you send to addresses you saved. Save this one first." };
  return { note: f?.sent ? "You’ve sent to this address before, but it has no name yet. Save it, so you know it next time." : "You’ve never sent to this address from here. Check the middle too, and send a small amount first." };
}
