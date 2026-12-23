"use client";
import { useEffect, useState, type ReactNode } from "react";
import { useAccount } from "wagmi";
import { Art } from "@/lib/art";
import type { NavItem } from "@/lib/nav";
import { useMounted } from "@/lib/useMounted";
import { RatePeek } from "./RatePeek";
import { ScreenGrid } from "./ScreenGrid";
import { MoonLoader } from "./Flow";
import { Drawing } from "./ui";
import { WalletButton } from "./WalletButton";

/** The app needs your own wallet. Until one is connected we say what each screen is for and show live rates. */
export function WalletGate({ screen, children }: { screen: NavItem; children: ReactNode }) {
  const { status } = useAccount();
  const mounted = useMounted();
  // Give a returning wallet a moment to reconnect, but never hang: a locked MetaMask can stall.
  const [patience, setPatience] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setPatience(false), 1500);
    return () => clearTimeout(t);
  }, []);
  if (mounted && status === "connected") return <>{children}</>;
  if (!mounted || (status === "reconnecting" && patience)) return <MoonLoader text="Opening your account" />;
  return (
    <div className="gap">
      <section className="cert"><div className="in gate">
        <div>
          <h2>Connect to open {screen.label === "Portfolio" ? "your portfolio" : screen.label}</h2>
          <p>Your wallet is your account. There’s no sign-up and no password, and you sign every move yourself.</p>
          <WalletButton big />
          <p className="note">MetaMask, on BNB Smart Chain testnet. <a href="https://www.bnbchain.org/en/testnet-faucet" target="_blank" rel="noreferrer">Get free test BNB</a> for network fees.</p>
        </div>
        <Drawing svg={Art.vault()} />
      </div></section>
      <section className="panel"><h2>What’s inside</h2><ScreenGrid /></section>
      <RatePeek gate />
    </div>
  );
}
