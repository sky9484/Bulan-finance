/** The last few pages opened on this device, for the search box. Addresses of pages only, never an amount or a wallet. */
const SLOT = "bulan.recent.v1", KEEP = 6, PLACE = /^\/app(\/(?!0x)[a-z0-9-]+){0,2}$/;
export function recentPages(): string[] {
  try { const x: unknown = JSON.parse(localStorage.getItem(SLOT) ?? "[]"); return Array.isArray(x) ? x.filter((p): p is string => typeof p === "string" && PLACE.test(p)).slice(0, KEEP) : []; } catch { return []; }
}
export function visited(path: string) {
  const at = path.replace(/\/$/, "");
  if (!PLACE.test(at)) return;
  try { localStorage.setItem(SLOT, JSON.stringify([at, ...recentPages().filter((p) => p !== at)].slice(0, KEEP))); } catch { /* private window: no list */ }
}
export const forgetPages = () => { try { localStorage.removeItem(SLOT); } catch { /* nothing kept */ } };
