"use client";
import { useAccount } from "wagmi";
import { INAPP } from "./inapp";
import { CHAIN } from "./wagmi";
import { canSendWith, walletById } from "./wallets";

/** The wallet someone signed in with: what to call it, and whether it can send on the network we're on. */
export function useWallet() {
  const id = useAccount().connector?.id, inside = id === INAPP;
  return { inside, name: inside ? "your wallet" : walletById(id)?.name ?? "MetaMask", canSend: inside || canSendWith(id, CHAIN.id) };
}
