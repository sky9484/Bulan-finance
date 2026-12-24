"use client";
import type { ReactNode } from "react";
import { useAccount } from "wagmi";
import { Art } from "@/lib/art";
import type { NavItem } from "@/lib/nav";
import { DOOR_OPEN } from "@/lib/door";
import { useMounted } from "@/lib/useMounted";
import { RatePeek } from "./RatePeek";
import { ScreenGrid } from "./ScreenGrid";
import { useComingBack } from "./door/Door";
import { MoonLoader } from "./Flow";
import { Drawing } from "./ui";
import { WalletButton } from "./WalletButton";

/** The app needs your own wallet. Until one is open we say what each screen is for and show live rates. */
export function WalletGate({ screen, children }: { screen: NavItem; children: ReactNode }) {
  const { status } = useAccount(), back = useComingBack();
  const mounted = useMounted();
  if (mounted && status === "connected") return <>{children}</>;
  if (!mounted || back) return <MoonLoader text="Opening your account" />;
  return (
    <div className="gap">
      <section className="cert"><div className="in gate">
        <div>
          <h2>Sign in to open {screen.label === "Portfolio" ? "your portfolio" : screen.label}</h2>
          <p>{DOOR_OPEN ? "Use Google, an email or MetaMask. Either way the wallet is yours, and you approve every move yourself." : "Your wallet is your account. There’s no password, and you approve every move yourself."}</p>
          <WalletButton big />
          <p className="note">On BNB Smart Chain testnet, where the money is for practice. <a href="https://www.bnbchain.org/en/testnet-faucet" target="_blank" rel="noreferrer">Get free test BNB</a> for network fees.</p>
        </div>
        <Drawing svg={Art.vault()} />
      </div></section>
      <section className="panel"><h2>What’s inside</h2><ScreenGrid /></section>
      <RatePeek gate />
    </div>
  );
}
