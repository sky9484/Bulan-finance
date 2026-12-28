import type { Address } from "viem";

/**
 * How much of what somebody has in a vault is interest. The chain only knows shares, and public servers forget old events after a few hours.
 * So this device keeps one small note: how many shares there were, and what was put in for them. It holds no secret and never leaves the browser.
 */
export type Note = { shares: bigint; /** What was put in, less what came out of it. Everything above this is interest. */ base: bigint; /** When we began counting, in seconds. */ since: number };

/**
 * Brings the note up to date with what the vault says now. New shares were paid for at today's price. When shares are gone, the interest went first
 * and only then what was put in. That makes taking the interest leave the savings as they were, wherever it was pressed.
 */
export function follow(note: Note | null, shares: bigint, worth: bigint, now: number): Note {
  if (!shares) return { shares: 0n, base: 0n, since: now };
  if (!note?.shares) return { shares, base: worth, since: now };
  if (shares === note.shares) return note;
  if (shares > note.shares) return { ...note, shares, base: note.base + worth - (worth * note.shares) / shares };
  const before = (worth * note.shares) / shares, out = before - worth, gained = before > note.base ? before - note.base : 0n;
  return { ...note, shares, base: out > gained ? note.base - (out - gained) : note.base };
}
/** Never below zero: a vault rounds a hair in its own favour on the way in. */
export const gainedOf = (n: Note, worth: bigint) => (worth > n.base ? worth - n.base : 0n);

/** What an amount becomes if the rate never changed: when the interest is taken out every month, and when it's left in. `rate` is percent a year. */
export function growth(amount: number, rate: number, years: number) {
  const month = (1 + rate / 100) ** (1 / 12) - 1;
  return { taken: amount * month * 12 * years, left: amount * ((1 + month) ** (12 * years) - 1) };
}

const slot = (vault: Address, who: Address) => `bulan.interest.v1.${vault.toLowerCase()}.${who.toLowerCase()}`;
/** Anything that isn't a note we could have written is ignored. */
export function parseNote(text: string | null): Note | null {
  try {
    const x = JSON.parse(text ?? "null") as { shares: string; base: string; since: number } | null;
    return x && /^\d+$/.test(x.shares) && /^\d+$/.test(x.base) && Number.isFinite(x.since) ? { shares: BigInt(x.shares), base: BigInt(x.base), since: x.since } : null;
  } catch { return null; }
}
export const writeNote = (n: Note) => JSON.stringify({ shares: String(n.shares), base: String(n.base), since: n.since });
export const readNote = (vault: Address, who: Address) => { try { return parseNote(localStorage.getItem(slot(vault, who))); } catch { return null; } };
export const saveNote = (vault: Address, who: Address, n: Note) => { try { localStorage.setItem(slot(vault, who), writeNote(n)); } catch { /* private window: counted until the tab closes */ } };
