"use client";
import { useSyncExternalStore } from "react";
import type { Address } from "viem";
import { useWho } from "./look";

/**
 * Rules somebody sets for themselves. They stop Bulan from asking for things, so they help against mistakes, against a stranger
 * at an open computer, and against a copy of this app. They can't stop another website from asking your wallet: only the wallet can.
 * Each wallet has its own rules, kept in this browser. Making a rule stricter works at once. Making one weaker takes the wallet's yes.
 */
export type Safety = {
  /** A word only they know. Every window that asks them to sign shows it, and a copy of Bulan can't. */
  word: string;
  /** The most one move, and one day, may take out of the wallet, in dollars. Zero means no limit. */
  perMove: number; perDay: number;
  /** Only send to addresses they saved. */
  onlyBook: boolean;
  /** Hours before money can go to an address they just saved. */
  hold: number;
  /** Minutes without a click before Bulan locks. Zero means never. */
  lock: number;
};
export const NO_RULES: Safety = { word: "", perMove: 0, perDay: 0, onlyBook: false, hold: 0, lock: 0 };
export const PER_MOVE = [0, 100, 1_000, 10_000] as const, PER_DAY = [0, 500, 5_000, 50_000] as const, HOLDS = [0, 24, 48] as const, LOCKS = [0, 5, 15, 60] as const;
/** One press for people who don't want to think about each one. Their word is theirs to choose. */
export const STRONG = { perMove: 1_000, perDay: 5_000, onlyBook: true, hold: 24, lock: 15 } as const satisfies Omit<Safety, "word">;
export const WORD_MOST = 24;
/** Letters, figures and simple marks, so nobody can hide anything in it. */
export const cleanWord = (x: string) => x.replace(/[^\p{L}\p{N} '’.!?-]/gu, "").replace(/\s+/g, " ").slice(0, WORD_MOST);

export function cleanSafety(raw: unknown): Safety {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const pick = (k: keyof Safety, ok: readonly number[]) => (ok.includes(r[k] as number) ? (r[k] as number) : 0);
  return { word: typeof r.word === "string" ? cleanWord(r.word).trim() : "", perMove: pick("perMove", PER_MOVE), perDay: pick("perDay", PER_DAY), onlyBook: r.onlyBook === true, hold: pick("hold", HOLDS), lock: pick("lock", LOCKS) };
}

const dollars = (n: number) => `$${n.toLocaleString("en-US")}`;
const looser = (was: number, now: number) => was > 0 && (now === 0 || now > was);
/** What a change would make weaker, one plain line each. Empty when it only makes things safer. */
export function weaker(was: Safety, now: Safety): string[] {
  return [
    was.word && was.word !== now.word && (now.word ? "Change my safety word." : "Take my safety word away."),
    looser(was.perMove, now.perMove) && (now.perMove ? `Raise the limit for one move from ${dollars(was.perMove)} to ${dollars(now.perMove)}.` : "Take the limit for one move away."),
    looser(was.perDay, now.perDay) && (now.perDay ? `Raise the limit for one day from ${dollars(was.perDay)} to ${dollars(now.perDay)}.` : "Take the limit for one day away."),
    was.onlyBook && !now.onlyBook && "Let me send to addresses I haven’t saved.",
    now.hold < was.hold && (now.hold ? `Wait ${now.hold} hours for a new address, not ${was.hold}.` : "Don’t wait before I send to a new address."),
    looser(was.lock, now.lock) && (now.lock ? `Lock after ${now.lock} minutes, not ${was.lock}.` : "Never lock Bulan."),
  ].filter((x): x is string => typeof x === "string" && x !== "");
}

/* ---------- where it's kept ---------- */
const SLOT = "bulan.safety.v1", listeners = new Set<() => void>();
const all = (): Record<string, unknown> => { try { const x: unknown = JSON.parse(localStorage.getItem(SLOT) ?? "{}"); return x && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, unknown>) : {}; } catch { return {}; } };
/** For private windows, where nothing can be saved, and so that reading twice gives the same thing twice. */
const kept = new Map<string, { from: string; is: Safety }>();
export function getSafety(me: Address | null | undefined): Safety {
  if (!me || typeof window === "undefined") return NO_RULES;
  const key = me.toLowerCase(), raw = all()[key], from = JSON.stringify(raw) ?? "", had = kept.get(key);
  if (had && (had.from === from || from === "")) return had.is;
  const is = raw === undefined ? NO_RULES : cleanSafety(raw);
  kept.set(key, { from, is });
  return is;
}
/** Only `useRules` should call this: it asks the wallet first when something gets weaker. */
export function setSafety(me: Address, now: Safety) {
  const key = me.toLowerCase(), is = cleanSafety(now);
  kept.set(key, { from: JSON.stringify(is), is });
  try { localStorage.setItem(SLOT, JSON.stringify({ ...all(), [key]: is })); } catch { /* it's kept above */ }
  listeners.forEach((f) => f());
}
export function useSafety(): Safety {
  const me = useWho();
  return useSyncExternalStore((f) => { listeners.add(f); addEventListener("storage", f); return () => { listeners.delete(f); removeEventListener("storage", f); }; }, () => getSafety(me), () => NO_RULES);
}

/* ---------- what has left the wallet in the last day ---------- */
const MOVED = "bulan.moved.v1", DAY = 24 * 3600_000;
type Line = [at: number, usd: number];
const lines = (me: string, now: number): Line[] => {
  try {
    const x = (JSON.parse(localStorage.getItem(MOVED) ?? "{}") as Record<string, unknown>)[me.toLowerCase()];
    return Array.isArray(x) ? x.filter((l): l is Line => Array.isArray(l) && typeof l[0] === "number" && typeof l[1] === "number" && l[0] <= now + 60_000 && now - l[0] < DAY && l[1] >= 0) : [];
  } catch { return []; }
};
export const movedToday = (me: string, now = Date.now()) => lines(me, now).reduce((t, [, usd]) => t + usd, 0);
export function noteMoved(me: string, usd: number, now = Date.now()) {
  if (!(usd > 0)) return;
  try { localStorage.setItem(MOVED, JSON.stringify({ ...(JSON.parse(localStorage.getItem(MOVED) ?? "{}") as object), [me.toLowerCase()]: [...lines(me, now), [now, Math.round(usd * 100) / 100]].slice(-200) })); } catch { /* private window */ }
}

/** Said when nobody can say what a move is worth, such as a sealed amount. That isn't past a limit: there's nothing to compare. */
export const CANT_CHECK = "Bulan can’t read how much this is worth, for example because the amount is sealed. Check it yourself before you let it through.";
/** Which of their limits a move would break, in words. `usd` is null when nobody can say what it's worth. */
export function overLimit(s: Pick<Safety, "perMove" | "perDay">, usd: number | null, today: number): string | null {
  if (!s.perMove && !s.perDay) return null;
  if (usd === null) return CANT_CHECK;
  if (usd <= 0) return null;
  if (s.perMove && usd > s.perMove) return `This takes about ${dollars(Math.round(usd))} out of your wallet. Your limit for one move is ${dollars(s.perMove)}.`;
  if (s.perDay && today + usd > s.perDay) return `With this, about ${dollars(Math.round(today + usd))} has left your wallet in one day. Your limit is ${dollars(s.perDay)}.`;
  return null;
}
