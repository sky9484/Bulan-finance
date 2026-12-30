"use client";
import { useSyncExternalStore } from "react";
import { BASICS, begin, cleanTour, DOOR, type Tour } from "./guide";

/** What the guide is showing. It lives here, so a button anywhere can open it, and it survives the trip to Google and back. */
export type Showing = { show: "offer" | "tour" | "list" | null; tour: Tour | null; /** They pressed the question mark. Otherwise Bulan offered by itself. */ asked?: boolean; /** They've just finished the whole tour. */ ended?: boolean };
const OFF = "bulan.guide.v1", DONE = "bulan.guide.done.v1", NOW = "bulan.guide.now.v1", MET = "bulan.guide.met.v2";
const NONE: Showing = { show: null, tour: null };
let state = NONE, done: string[] = [], loaded = false;
const listeners = new Set<() => void>();
const get = (s: Storage, k: string) => { try { return s.getItem(k); } catch { return null; } };
const put = (s: Storage, k: string, v: string | null) => { try { if (v === null) s.removeItem(k); else s.setItem(k, v); } catch { /* private window: it lasts until the page reloads */ } };
const read = () => {
  if (!loaded) {
    loaded = true;
    try { const t = cleanTour(JSON.parse(get(sessionStorage, NOW) ?? "null")); if (t) state = { show: "tour", tour: t }; } catch { /* an old save that no longer reads */ }
    try { const d: unknown = JSON.parse(get(localStorage, DONE) ?? "[]"); done = Array.isArray(d) ? d.filter((x): x is string => typeof x === "string") : []; } catch { done = []; }
  }
  return state;
};
const sub = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
export const useGuide = () => useSyncExternalStore(sub, read, () => NONE);
const nothing: string[] = [];
export const useDone = () => useSyncExternalStore(sub, () => (read(), done), () => nothing);
export function setGuide(s: Showing) {
  read();
  state = s;
  put(sessionStorage, NOW, s.show === "tour" && s.tour ? JSON.stringify(s.tour) : null);
  listeners.forEach((f) => f());
}
export const closeGuide = () => setGuide(NONE);
export const openGuides = (ended = false) => setGuide({ show: "list", tour: null, ended });
/** Someone with no wallet starts at sign-in, unless they've already chosen to look around. */
export const startGuide = (ids: string[], path: string, outside: boolean) => setGuide({ show: "tour", tour: begin(outside ? [DOOR.id, ...ids] : ids, path) });
export const startBasics = (path: string, outside: boolean) => startGuide(BASICS, path, outside);
export function finished(id: string) {
  read();
  if (id === DOOR.id || done.includes(id)) return;
  done = [...done, id];
  put(localStorage, DONE, JSON.stringify(done));
  listeners.forEach((f) => f());
}

/** Bulan offers a guide on each page once a visit, until someone ticks it away or finishes the tour. The question mark always works. */
export const guideOff = () => get(localStorage, OFF) === "off";
export const setGuideOff = (off: boolean) => { put(localStorage, OFF, off ? "off" : null); listeners.forEach((f) => f()); };
export const useGuideOff = () => useSyncExternalStore(sub, guideOff, () => true);
const met = () => (get(sessionStorage, MET) ?? "").split(" ");
export const offered = (id: string) => met().includes(id);
export const offer = (id: string) => put(sessionStorage, MET, [...met(), id].join(" ").trim());
export const wasDone = (id: string) => { read(); return done.includes(id); };
