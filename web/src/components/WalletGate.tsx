"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { useAccount } from "wagmi";
import { Art } from "@/lib/art";
import { look, useLooking } from "@/lib/look";
import type { NavItem } from "@/lib/nav";
import { DOOR_OPEN } from "@/lib/door";
import { LIVE } from "@/lib/sealed";
import { useMounted } from "@/lib/useMounted";
import { RatePeek } from "./RatePeek";
import { ScreenGrid } from "./ScreenGrid";
import { useComingBack } from "./door/Door";
import { MoonLoader } from "./Flow";
import { Icon } from "./icons";
import { Drawing } from "./ui";
import { WalletButton } from "./WalletButton";

/** The app needs your own wallet. Until one is open we say what each screen is for and show live rates, or let you look around with nothing in it. */
export function WalletGate({ screen, children }: { screen: NavItem; children: ReactNode }) {
  const { status } = useAccount(), back = useComingBack(), looking = useLooking();
  const mounted = useMounted();
  if (mounted && status === "connected") return <>{children}</>;
  if (!mounted || back) return <MoonLoader text="Opening your account" />;
  if (looking) return <><div className="lookbar"><Icon name="Eye" /><p><b>You’re looking around.</b> This is an empty account. Sign in to use your own.</p><WalletButton /></div>{children}</>;
  return (
    <div className="gap">
      <section className="cert"><div className="in gate">
        <div>
          <h2>Sign in to open {screen.label === "Portfolio" ? "your portfolio" : screen.label}</h2>
          <p>{DOOR_OPEN ? "Use Google, an email, MetaMask or Phantom. Either way the wallet is yours, and you approve every move yourself." : "Your wallet is your account. There’s no password, and you approve every move yourself."}</p>
          <div data-guide="door"><WalletButton big /></div>
          <button type="button" className="btn line full" onClick={() => look(true)}><Icon name="Eye" />Look around first</button>
          {LIVE && <p className="note">No wallet? <Link href="/try">Try a private order</Link> right here in your browser.</p>}
          <p className="note">On BNB Smart Chain testnet, where the money is for practice. <a href="https://www.bnbchain.org/en/testnet-faucet" target="_blank" rel="noreferrer">Get free test BNB</a> for network fees.</p>
        </div>
        <Drawing svg={Art.treasury()} />
      </div></section>
      <section className="panel"><h2>What’s inside</h2><ScreenGrid /></section>
      <RatePeek gate />
    </div>
  );
}
