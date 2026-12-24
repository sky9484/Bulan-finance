"use client";
import { useSyncExternalStore } from "react";
import { base58, isSolana, signedOnSolana } from "./solana";

/**
 * Solana wallets announce themselves to a page in one agreed way, the Wallet Standard. Phantom, Solflare and MetaMask's Solana
 * account all do. We only ever ask one for its address and one signed message. We never ask it for a transaction.
 */
type Account = { readonly address: string; readonly chains?: readonly string[]; readonly features?: readonly string[] };
export type SolWallet = {
  readonly name: string; readonly icon?: string;
  readonly features: {
    readonly "standard:connect": { connect(): Promise<{ accounts: readonly Account[] }> };
    readonly "solana:signMessage": { signMessage(x: { account: Account; message: Uint8Array }): Promise<readonly { signedMessage?: ArrayLike<number>; signature: ArrayLike<number> }[]> };
  };
};
/** Only a wallet that says it speaks Solana, and can do both things we ask. */
export function usable(w: unknown): w is SolWallet {
  const x = w as { name?: unknown; chains?: unknown; features?: Record<string, Record<string, unknown> | undefined> } | null;
  return !!x && typeof x === "object" && typeof x.name === "string" && Array.isArray(x.chains) && x.chains.some((c) => String(c).startsWith("solana:"))
    && typeof x.features?.["standard:connect"]?.connect === "function" && typeof x.features["solana:signMessage"]?.signMessage === "function";
}
/** Wallets bring their own picture. We show it only when it's a picture. */
export const iconOf = (w: SolWallet) => (typeof w.icon === "string" && /^data:image\/(svg\+xml|png|webp|gif|jpeg)[;,]/.test(w.icon) ? w.icon : null);

const NONE: readonly SolWallet[] = [], listeners = new Set<() => void>();
let found = NONE, started = false;
const tell = (now: readonly SolWallet[]) => { found = now; listeners.forEach((f) => f()); };
const api = Object.freeze({
  register: (...all: unknown[]) => {
    const add = all.filter(usable).filter((w) => !found.includes(w));
    if (add.length) tell([...found, ...add]);
    return () => tell(found.filter((w) => !add.includes(w)));
  },
});
function start() {
  if (started) return;
  started = true;
  addEventListener("wallet-standard:register-wallet", (e) => { const hello = (e as CustomEvent<unknown>).detail; if (typeof hello === "function") hello(api); });
  dispatchEvent(new CustomEvent("wallet-standard:app-ready", { detail: api }));
}
/** The Solana wallets in this browser. The list fills in as they answer. */
export const useSolWallets = () => useSyncExternalStore((f) => { listeners.add(f); start(); return () => { listeners.delete(f); }; }, () => found, () => NONE);

/** Something the person should read, in words they know. */
export class LinkProblem extends Error {}
export type Proof = { address: string; wallet: string; text: string; signature: string };
/** The wallet shares its address and signs our words. We check the signature ourselves before we believe either. */
export async function proveSolana(w: SolWallet, wordsFor: (address: string) => string): Promise<Proof> {
  const { accounts } = await w.features["standard:connect"].connect();
  const a = accounts.find((x) => isSolana(x.address) && (!x.features || x.features.includes("solana:signMessage")));
  if (!a) throw new LinkProblem(`${w.name} didn’t share a Solana address that can sign.`);
  const text = wordsFor(a.address), message = new TextEncoder().encode(text);
  const [out] = await w.features["solana:signMessage"].signMessage({ account: a, message });
  const theirs = out?.signedMessage;
  if (!out?.signature || (theirs && (theirs.length !== message.length || message.some((b, i) => b !== theirs[i])))) throw new LinkProblem(`${w.name} signed something else, so we didn’t link it.`);
  const ok = await signedOnSolana(a.address, message, out.signature);
  if (ok === null) throw new LinkProblem("This browser can’t check a Solana signature. Update it, or use another one.");
  if (!ok) throw new LinkProblem("That signature isn’t from this address, so we didn’t link it.");
  return { address: a.address, wallet: w.name, text, signature: base58(out.signature) };
}
