/** Did this page load because Google sent someone back here? Read once, because the wallet service tidies the address afterwards. */
const seen = typeof location !== "undefined" && new URLSearchParams(location.search).has("privy_oauth_code");
export const cameFromGoogle = () => seen;

/** Google always sends people back to this one page. Privy only accepts exact addresses, and a short list keeps a fake link from sending someone's sign-in to another site. */
export const GOOGLE_RETURN = "/app";
const SLOT = "bulan.goback";
/** Remembers the page someone signed in from, for as long as this tab is open. */
export const keepPlace = () => { try { sessionStorage.setItem(SLOT, location.pathname + location.search); } catch { /* private window: they land on the portfolio */ } };
/** That page, once. Only a page of this app counts. */
export function takePlace(): string | null {
  try {
    const place = sessionStorage.getItem(SLOT);
    sessionStorage.removeItem(SLOT);
    return place && /^\/app(?:[/?]|$)/.test(place) ? place : null;
  } catch { return null; }
}
