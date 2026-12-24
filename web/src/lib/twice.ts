"use client";
import { useSyncExternalStore } from "react";
import { useCallback } from "react";
import type { Hex } from "viem";
import { useAccount, useSignMessage } from "wagmi";
import { type Kind, signedBy, textFor } from "./signText";

/** A second yes, from the wallet itself: it signs a free message. Null when the signature isn't this wallet's. Throws when they say no. */
export function useWalletYes() {
  const { address } = useAccount(), { signMessageAsync } = useSignMessage();
  return useCallback(async (kind: Kind, lines: readonly string[]): Promise<Hex | null> => {
    if (!address) return null;
    const message = textFor(kind, address, lines), signature = await signMessageAsync({ message, account: address });
    return (await signedBy(address, message, signature)) ? signature : null;
  }, [address, signMessageAsync]);
}

/** One question, answered twice: first here, then in the wallet. */
export type Twice = {
  title: string; text: string;
  /** What the two buttons say. */
  yes: string; no: string;
  kind: Kind; lines: string[];
  /** Offered when the wallet doesn't answer. Only for things that make someone safer, like signing out. */
  wayOut?: string;
};
let asking: Twice | null = null, reply: ((yes: boolean) => void) | null = null;
const listeners = new Set<() => void>();
export const useTwice = () => useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => asking, () => null);
export function askTwice(t: Twice): Promise<boolean> {
  reply?.(false);
  return new Promise((r) => { asking = t; reply = r; listeners.forEach((f) => f()); });
}
export function answerTwice(yes: boolean) {
  const r = reply;
  asking = null; reply = null;
  listeners.forEach((f) => f());
  r?.(yes);
}
