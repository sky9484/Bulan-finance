"use client";
import { useEffect, useState, type ReactNode } from "react";
import { useAccount } from "wagmi";
import { Art } from "@/lib/art";
import { useMounted } from "@/lib/useMounted";
import { LiveMarkets } from "./LiveMarkets";
import { PageHead } from "./PageHead";
import { Drawing, Kv, Skel } from "./ui";
import { WalletButton } from "./WalletButton";

/** The app needs your own wallet. Until one is connected we show what is live, and nothing else. */
export function WalletGate({ children }: { children: ReactNode }) {
  const { status } = useAccount();
  const mounted = useMounted();
  // Give a returning wallet a moment to reconnect, but never hang: a locked MetaMask can stall.
  const [patience, setPatience] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setPatience(false), 1500);
    return () => clearTimeout(t);
  }, []);
  if (mounted && status === "connected") return <>{children}</>;
  if (!mounted || (status === "reconnecting" && patience)) return <div className="panel" aria-busy="true"><Skel w={240} /></div>;
  return (
    <div className="gap">
      <PageHead title="Connect to continue" />
      <section className="cert"><div className="in gate">
        <div>
          <h2>Your wallet is your account.</h2>
          <p>There’s no sign-up and no password. Connect MetaMask to buy fund units, save, borrow and see what you hold. Every move is a transaction you sign yourself.</p>
          <Kv rows={[["Wallet", "MetaMask"], ["Network", "BNB Smart Chain testnet"], ["Network fees", <a key="f" href="https://www.bnbchain.org/en/testnet-faucet" target="_blank" rel="noreferrer">Free test BNB</a>]]} />
          <WalletButton big />
        </div>
        <Drawing svg={Art.vault()} />
      </div></section>
      <LiveMarkets />
    </div>
  );
}
