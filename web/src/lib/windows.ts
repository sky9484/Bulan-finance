const STOPS = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
const seen = (x: HTMLElement) => x.getClientRects().length > 0;

/** While a window is open, Tab stays inside it. One place for every window, so none can be forgotten. */
export function stayInside(e: KeyboardEvent) {
  if (e.key !== "Tab" || e.defaultPrevented) return;
  const open = [...document.querySelectorAll<HTMLElement>('[aria-modal="true"]')].filter(seen), at = document.activeElement;
  const win = open.find((w) => w.contains(at)) ?? open.at(-1);
  if (!win) return;
  const all = [...win.querySelectorAll<HTMLElement>(STOPS)].filter(seen), end = e.shiftKey ? all[0] : all.at(-1);
  if (at && at !== win && win.contains(at) && at !== end) return;
  e.preventDefault();
  (e.shiftKey ? all.at(-1) : all[0])?.focus();
}
