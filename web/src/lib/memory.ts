"use client";
import { useSyncExternalStore } from "react";
import { isCard, prepare, unplaced, type Act, type Ctx } from "./actions";
import { safeHref, type Link, type Turn } from "./ask";
import { getPrefs } from "./prefs";

/**
 * What the assistant remembers. Each wallet has its own chat and notes, kept in this browser. Nothing here is sent anywhere
 * unless the person asks a question, and then only the last few lines go, without wallet addresses.
 */
export type Line = { id: string; at: number; role: "user" | "assistant"; text: string; links?: Link[]; note?: string; /** Questions that follow from it. */ next?: string[]; /** Something it prepared, and what the person said to it. */ act?: Act; state?: "asked" | "yes" | "no" };
export type Fact = { id: string; at: number; text: string };
export type Memory = { lines: Line[]; facts: Fact[]; /** Ids that were deleted, so an older copy can't bring them back. */ gone: string[]; /** The version of the private copy this was last level with. */ base: number };
export const EMPTY: Memory = { lines: [], facts: [], gone: [], base: 0 };
export const MAX_LINES = 80, MAX_FACTS = 30;

const slot = (owner: string) => `bulan.chat.v1.${owner.toLowerCase()}`;
const isId = (x: unknown): x is string => typeof x === "string" && /^[a-z0-9]{6,24}$/.test(x);
const words = (x: unknown, max: number) => (typeof x === "string" ? x.slice(0, max) : "");
const time = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x > 0 ? Math.floor(x) : 0);
const list = (x: unknown): Record<string, unknown>[] => (Array.isArray(x) ? x.filter((y) => y && typeof y === "object") : []);

/** Only a known shape gets in, whether it comes from this browser, an old version or a private copy. */
export function cleanMemory(raw: unknown): Memory {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const lines = list(r.lines).flatMap((l): Line[] => {
    if (!isId(l.id) || (l.role !== "user" && l.role !== "assistant")) return [];
    const a = l.act as Act | undefined, act = a && typeof a.name === "string" && a.args && typeof a.args === "object" ? unplaced({ name: a.name.slice(0, 40), args: a.args }) : undefined;
    const links = list(l.links).flatMap((x) => (typeof x.href === "string" && safeHref(x.href) ? [{ label: words(x.label, 60), href: x.href }] : [])).slice(0, 4);
    const text = words(l.text, 6000);
    if (!text && !act) return [];
    return [{ id: l.id, at: time(l.at), role: l.role, text, ...(links.length && { links }), ...(typeof l.note === "string" && { note: words(l.note, 300) }), ...(Array.isArray(l.next) && l.next.length > 0 && { next: l.next.filter((x): x is string => typeof x === "string" && !!x.trim()).slice(0, 3).map((x) => x.slice(0, 80)) }), ...(act && { act, state: l.state === "yes" || l.state === "no" ? l.state : "asked" }) }];
  });
  const facts = list(r.facts).flatMap((f): Fact[] => (isId(f.id) && words(f.text, 200).trim() ? [{ id: f.id, at: time(f.at), text: words(f.text, 200) }] : []));
  return { lines: lines.slice(-MAX_LINES), facts: facts.slice(-MAX_FACTS), gone: (Array.isArray(r.gone) ? r.gone.filter(isId) : []).slice(-300), base: Math.min(time(r.base), 0xffffffff) };
}

/** Two copies become one. Nothing is doubled, and what was deleted on either side stays deleted. */
export function mergeMemory(a: Memory, b: Memory): Memory {
  const gone = [...new Set([...a.gone, ...b.gone])], out = new Set(gone);
  const join = <T extends { id: string; at: number }>(x: T[], y: T[]) => [...new Map([...y, ...x].map((v) => [v.id, v])).values()].filter((v) => !out.has(v.id)).sort((p, q) => p.at - q.at || (p.id < q.id ? -1 : 1));
  return cleanMemory({ lines: join(a.lines, b.lines), facts: join(a.facts, b.facts), gone, base: Math.max(a.base, b.base) });
}

/* ---------- the store ---------- */
const books = new Map<string, Memory>(), listeners = new Set<() => void>();
export function memoryNow(owner: string): Memory {
  const have = books.get(owner);
  if (have) return have;
  if (typeof window === "undefined") return EMPTY;
  let m = EMPTY;
  try { m = cleanMemory(JSON.parse(localStorage.getItem(slot(owner)) ?? "null")); } catch { /* unreadable, so start again */ }
  books.set(owner, m);
  return m;
}
export function changeMemory(owner: string, change: (m: Memory) => Memory) {
  const m = cleanMemory(change(memoryNow(owner)));
  books.set(owner, m);
  try { if (getPrefs().keepChat) localStorage.setItem(slot(owner), JSON.stringify(m)); else localStorage.removeItem(slot(owner)); } catch { /* full or private: it lasts until the tab closes */ }
  listeners.forEach((f) => f());
}
/** When someone turns "keep my chat" off, what's already saved goes too. */
export function dropSaved() {
  try { Object.keys(localStorage).filter((k) => k.startsWith("bulan.chat.")).forEach((k) => localStorage.removeItem(k)); } catch { /* no storage */ }
}
export const useMemory = (owner: string) => useSyncExternalStore((f) => {
  listeners.add(f);
  const other = (e: StorageEvent) => { if (e.key === slot(owner)) { books.delete(owner); f(); } };
  addEventListener("storage", other);
  return () => { listeners.delete(f); removeEventListener("storage", other); };
}, () => memoryNow(owner), () => EMPTY);

export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => (b % 36).toString(36)).join("");
export const line = (l: Omit<Line, "id" | "at">): Line => ({ id: newId(), at: Date.now(), ...l });
/** Everything the person typed here. A wallet address may only come from this. */
export const saidIn = (m: Memory) => m.lines.filter((l) => l.role === "user").map((l) => l.text).join("\n");

/** The chat as the AI reads it. Cards become short notes in brackets, so it knows what was prepared and what was decided. */
export function turnsFor(m: Memory, ctx: Ctx, hide: (t: string) => string): Turn[] {
  const out: Turn[] = [];
  for (const l of m.lines.slice(-24)) {
    let text = l.text;
    if (l.act) {
      const c = prepare(l.act, ctx);
      text = `[${isCard(c) ? `You prepared: ${c.title}${c.rows[0] ? ` (${c.rows[0].join(": ")})` : ""}` : "You prepared something"}. ${l.state === "yes" ? (isCard(c) && c.fill ? "They said yes and the form was filled in. You can't see if they signed it." : "They said yes.") : l.state === "no" ? "They said no." : "They haven't answered yet."}]`;
    }
    text = hide(text).trim();
    if (!text) continue;
    const last = out[out.length - 1];
    if (last?.role === l.role) last.text += `\n${text}`; else out.push({ role: l.role, text });
  }
  return out.slice(-12);
}
