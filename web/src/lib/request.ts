/**
 * One request at a time per wallet. MetaMask keeps a request open when our page reloads or a second tab asks again, and
 * lets someone confirm both, which would save or buy twice. So we note each request before MetaMask opens, and clear the
 * note once it's declined or on the chain. A note that's still here means nobody told us how the last request ended.
 */
export type OpenRequest = { id: string; nonce: number; at: number };
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export const REQUEST_KEPT_MS = 10 * 60_000;
const key = (user: string) => `bulan.request.${user}`.toLowerCase();
const browser = (): Store | null => {
  try {
    return localStorage;
  } catch {
    return null;
  }
};

export function openRequest(user: string, now = Date.now(), store = browser()): OpenRequest | null {
  try {
    const v = JSON.parse(store?.getItem(key(user)) ?? "null") as Partial<OpenRequest> | null;
    if (!v || typeof v.id !== "string" || typeof v.nonce !== "number" || typeof v.at !== "number") return null;
    return now - v.at < REQUEST_KEPT_MS && now >= v.at ? { id: v.id, nonce: v.nonce, at: v.at } : null;
  } catch {
    return null;
  }
}

/** `nonce` is how many transactions the wallet had sent before this one, so we can tell later if anything went out. */
export function noteRequest(user: string, nonce: number, now = Date.now(), store = browser()): string {
  const id = `${now}-${Math.random().toString(36).slice(2)}`;
  try {
    store?.setItem(key(user), JSON.stringify({ id, nonce, at: now }));
  } catch {
    /* private mode: we lose the warning, nothing else */
  }
  return id;
}

/**
 * Did the wallet itself answer, for example with "declined"? A reload or a lost connection also ends the call with an error,
 * but then the request may still be open. Wallet answers carry a code. -1 is viem's "unknown", and 4900, 4901 and 1013 mean
 * the connection dropped.
 */
export function walletAnswered(e: unknown): boolean {
  for (let x = e as { code?: unknown; cause?: unknown } | null | undefined, i = 0; x && typeof x === "object" && i < 10; x = x.cause as typeof x, i++) {
    if (typeof x.code === "number" && ![-1, 4900, 4901, 1013].includes(x.code)) return true;
  }
  return false;
}

/** Clears only its own note, so one tab can't clear another's. */
export function clearRequest(user: string, id: string, store = browser()) {
  try {
    const v = JSON.parse(store?.getItem(key(user)) ?? "null") as Partial<OpenRequest> | null;
    if (v?.id === id) store?.removeItem(key(user));
  } catch {
    /* no storage */
  }
}
