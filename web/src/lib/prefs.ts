"use client";
import { useSyncExternalStore } from "react";
import { PREFS_SLOT } from "./boot";

/** What someone has chosen on this device. Kept in their browser only, and never sent anywhere. */
export type Prefs = {
  theme: "light" | "dark" | "system";
  menu: "open" | "small";
  /** Show what's about to be signed before MetaMask opens. */
  review: boolean;
  /** Cover balances, for when someone is looking over your shoulder. */
  hide: boolean;
  /** The most a swap price may slip, in hundredths of a percent. */
  slip: number;
  /** Which side to show first where a page has both. */
  side: "all" | "conv" | "shariah";
  calm: boolean;
  /** May the assistant read the chart on screen? */
  readChart: boolean;
  /** May the AI see public balances? Off until someone turns it on. It never sees the address. */
  seeWallet: boolean;
  /** Keep the assistant's chat in this browser. */
  keepChat: boolean;
  /** Say when a price range is nearly out, or out. */
  rangeAlerts: boolean;
  /** Say when a private order can be closed, collected or taken back. */
  orderAlerts: boolean;
  /** Say when a loan uses a lot of its limit, when the savings rate moves, and when a fund they hold has a new price. */
  loanAlerts: boolean; rateAlerts: boolean; priceAlerts: boolean;
  /** Say it as a note from the browser too, for when Bulan is in another tab. */
  browserNotes: boolean;
  /** Start every new range and loop with auto-rebalance on. We still ask each time. */
  autoMove: boolean;
  /** The most a helper may lose each time, in hundredths of a percent. */
  rangeCost: number;
  /** Show the next of the eight first steps on the Portfolio. */
  firstSteps: boolean;
};
export const DEFAULTS: Prefs = { theme: "system", menu: "open", review: true, hide: false, slip: 100, side: "all", calm: false, readChart: true, seeWallet: false, keepChat: true, orderAlerts: true, rangeAlerts: true, loanAlerts: true, rateAlerts: false, priceAlerts: false, browserNotes: false, autoMove: true, rangeCost: 100, firstSteps: true };
export const SLIPS = [50, 100, 300] as const;
export const MOVE_COSTS = [50, 100, 200] as const;

/** Only known values count, so an old or edited save can't break a page. */
export function cleanPrefs(raw: unknown): Prefs {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const pick = <K extends keyof Prefs>(k: K, ok: readonly Prefs[K][]): Prefs[K] => (ok.includes(r[k] as Prefs[K]) ? (r[k] as Prefs[K]) : DEFAULTS[k]);
  const bool = [true, false] as const;
  return { theme: pick("theme", ["light", "dark", "system"]), menu: pick("menu", ["open", "small"]), review: pick("review", bool), hide: pick("hide", bool), slip: pick("slip", SLIPS), side: pick("side", ["all", "conv", "shariah"]), calm: pick("calm", bool), readChart: pick("readChart", bool), seeWallet: pick("seeWallet", bool), keepChat: pick("keepChat", bool),
    orderAlerts: pick("orderAlerts", bool), rangeAlerts: pick("rangeAlerts", bool), loanAlerts: pick("loanAlerts", bool), rateAlerts: pick("rateAlerts", bool), priceAlerts: pick("priceAlerts", bool), browserNotes: pick("browserNotes", bool), autoMove: pick("autoMove", bool), rangeCost: pick("rangeCost", MOVE_COSTS), firstSteps: pick("firstSteps", bool) };
}

let now: Prefs = DEFAULTS, loaded = false;
const listeners = new Set<() => void>();
const read = () => {
  if (!loaded && typeof window !== "undefined") {
    loaded = true;
    try { now = cleanPrefs(JSON.parse(localStorage.getItem(PREFS_SLOT) ?? "null")); } catch { now = DEFAULTS; }
  }
  return now;
};
const dark = (p: Prefs) => p.theme === "dark" || (p.theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
/** The same marks the first script on the page sets, so nothing flashes. */
export function applyPrefs(p: Prefs = read()) {
  const d = document.documentElement.dataset;
  d.theme = dark(p) ? "dark" : "light";
  d.menu = p.menu;
  if (p.calm) d.calm = "1"; else delete d.calm;
  if (p.hide) d.hide = "1"; else delete d.hide;
}
export function clearMarks() {
  const d = document.documentElement.dataset;
  delete d.theme; delete d.menu; delete d.calm; delete d.hide;
}
export function setPrefs(change: Partial<Prefs>) {
  now = { ...read(), ...change };
  try { localStorage.setItem(PREFS_SLOT, JSON.stringify(now)); } catch { /* private window: it lasts until the tab closes */ }
  applyPrefs(now);
  listeners.forEach((f) => f());
}
export const getPrefs = read;
export function usePrefs(): Prefs {
  return useSyncExternalStore((f) => {
    listeners.add(f);
    const other = (e: StorageEvent) => { if (e.key === PREFS_SLOT) { loaded = false; applyPrefs(read()); f(); } };
    const media = matchMedia("(prefers-color-scheme: dark)"), turn = () => { applyPrefs(); f(); };
    addEventListener("storage", other);
    media.addEventListener("change", turn);
    return () => { listeners.delete(f); removeEventListener("storage", other); media.removeEventListener("change", turn); };
  }, read, () => DEFAULTS);
}
/** Is the page dark right now? */
export const useDark = () => {
  const p = usePrefs();
  return useSyncExternalStore((f) => { const m = matchMedia("(prefers-color-scheme: dark)"); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, () => dark(p), () => false);
};

