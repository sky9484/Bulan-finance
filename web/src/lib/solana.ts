/** Just enough of Solana to prove who owns a wallet there: an address, a signed message and a balance. No keys, and nothing that moves money. */
const ABC = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

export function base58(bytes: ArrayLike<number>): string {
  const all = Array.from(bytes);
  let n = all.reduce((t, b) => t * 256n + BigInt(b), 0n), s = "";
  while (n > 0n) { s = ABC[Number(n % 58n)] + s; n /= 58n; }
  const zeros = all.findIndex((b) => b !== 0);
  return "1".repeat(zeros < 0 ? all.length : zeros) + s;
}
/** Null when it isn't base58 at all. */
export function unbase58(text: string): Uint8Array | null {
  if (text.length > 128) return null;
  let n = 0n;
  for (const c of text) { const i = ABC.indexOf(c); if (i < 0) return null; n = n * 58n + BigInt(i); }
  const out: number[] = [];
  while (n > 0n) { out.unshift(Number(n % 256n)); n /= 256n; }
  return Uint8Array.from([...Array<number>(/^1*/.exec(text)![0].length).fill(0), ...out]);
}
export const isSolana = (a: unknown): a is string => typeof a === "string" && unbase58(a)?.length === 32;
export const shortSol = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

const bytes = (x: ArrayLike<number>) => Uint8Array.from(x);
/** Did the owner of this address sign this very message? Null when this browser has no way to check. */
export async function signedOnSolana(address: string, message: ArrayLike<number>, signature: ArrayLike<number>): Promise<boolean | null> {
  const raw = unbase58(address);
  if (raw?.length !== 32 || signature.length !== 64) return false;
  let key: CryptoKey;
  try { key = await crypto.subtle.importKey("raw", bytes(raw), { name: "Ed25519" }, false, ["verify"]); } catch { return null; }
  return crypto.subtle.verify({ name: "Ed25519" }, key, bytes(signature), bytes(message)).catch(() => false);
}

/** A public node that lets a web page ask. It answers plain balances, and nothing else we need. */
export const SOLANA_NODE = "https://solana-rpc.publicnode.com";
/** What a wallet holds on Solana's main network, in lamports: a billion of them make one SOL. */
export async function solBalance(address: string, ask: typeof fetch = fetch): Promise<bigint> {
  const r = await ask(SOLANA_NODE, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getBalance", params: [address] }), signal: AbortSignal.timeout(9000) });
  const v = ((await r.json()) as { result?: { value?: unknown } }).result?.value;
  if (!r.ok || typeof v !== "number" || !Number.isSafeInteger(v) || v < 0) throw new Error("no balance");
  return BigInt(v);
}
