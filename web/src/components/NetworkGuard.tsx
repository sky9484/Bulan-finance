"use client";
import { BRAND } from "@/lib/brand";
import { useAccount, useSwitchChain } from "wagmi";
import { CHAIN } from "@/lib/wagmi";
import { useMounted } from "@/lib/useMounted";
import { Msg } from "./ui";

export function NetworkGuard() {
  const { isConnected, chainId } = useAccount();
  const { switchChain, isPending, error } = useSwitchChain();
  const mounted = useMounted();
  if (!mounted || !isConnected || chainId === CHAIN.id) return null;
  return (
    <Msg kind="warn">
      <p>Your wallet is on another network. {BRAND} runs on BNB Smart Chain testnet.{error ? ` ${error.message.split("\n")[0]}` : ""}</p>
      <button className="btn sm" disabled={isPending} onClick={() => switchChain({ chainId: CHAIN.id })}>{isPending ? "Confirm in MetaMask" : "Switch network"}</button>
    </Msg>
  );
}
