"use client";
import { BRAND } from "@/lib/brand";
import { useAccount, useSwitchChain } from "wagmi";
import { askSignIn } from "@/lib/look";
import { useWallet } from "@/lib/useWallet";
import { CHAIN } from "@/lib/wagmi";
import { useMounted } from "@/lib/useMounted";
import { Icon } from "./icons";
import { useSignOut } from "./Twice";
import { Msg } from "./ui";

export function NetworkGuard() {
  const { isConnected, chainId } = useAccount();
  const { switchChain, isPending, error } = useSwitchChain();
  const mounted = useMounted(), { name, canSend } = useWallet(), signOut = useSignOut();
  if (!mounted || !isConnected) return null;
  // No request to switch would help here: the wallet doesn't have this network at all.
  if (!canSend) return (
    <div className="lookbar" role="status">
      <Icon name="Eye" /><p><b>You’re in with {name}, to look around.</b> It works on BNB, but not on BNB’s test network yet. To try things with test coins, use MetaMask.</p>
      <button type="button" className="btn line sm" onClick={() => void signOut().then((yes) => { if (yes) askSignIn(); })}>Change wallet</button>
    </div>
  );
  if (chainId === CHAIN.id) return null;
  return (
    <div className="netbar"><Msg kind="warn">
      <p>Your wallet is on another network. {BRAND} runs on BNB Smart Chain testnet.{error ? ` ${error.message.split("\n")[0]}` : ""}</p>
      <button className="btn sm" disabled={isPending} onClick={() => switchChain({ chainId: CHAIN.id })}>{isPending ? `Confirm in ${name}` : "Switch network"}</button>
    </Msg></div>
  );
}
