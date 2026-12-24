"use client";
import { useSyncExternalStore } from "react";
import { cleanSide, PUBLISHED, type PrivateSide } from "./sealed";

/** On this computer only, addresses you just published yourself work at once, before they're in the code. */
export const DRAFT_SLOT = "bulan.private.v1";
export const onThisComputer = () => typeof location !== "undefined" && ["localhost", "127.0.0.1"].includes(location.hostname);
let seen: string | null = null, draft: PrivateSide | null = null;
const listeners = new Set<() => void>();
function now(): PrivateSide | null {
  if (PUBLISHED || !onThisComputer()) return PUBLISHED;
  let text: string | null = null;
  try { text = localStorage.getItem(DRAFT_SLOT); } catch { /* no storage */ }
  if (text !== seen) { seen = text; try { draft = text ? cleanSide(JSON.parse(text)) : null; } catch { draft = null; } }
  return draft;
}
export function saveDraft(side: PrivateSide) {
  try { localStorage.setItem(DRAFT_SLOT, JSON.stringify(side)); } catch { /* no storage */ }
  listeners.forEach((f) => f());
}
/** Null until the private contracts are on this network. */
export const usePrivate = () => useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, now, () => PUBLISHED);
