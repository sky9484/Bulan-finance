import "../landing.css";
import type { Metadata } from "next";
import { Foot } from "@/components/landing/Foot";
import { LandingNav } from "@/components/landing/LandingNav";
import { TryIt, TryNext } from "@/components/landing/TryIt";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Try a private order: ${BRAND}`, description: "Seal an amount in your browser, send it to live contracts on BNB testnet, and try to read other people’s orders. No wallet needed." };

export default function TryPage() {
  return (
    <div className="landing legal trypage">
      <LandingNav home={false} />
      <main>
        <section className="band leaf"><div className="wrap">
          <div className="head"><h1>Try it without a wallet.</h1><p>Real encryption, live contracts on BNB testnet, and no fee.</p></div>
          <TryIt />
          <TryNext />
        </div></section>
      </main>
      <div className="dark deep"><Foot /></div>
    </div>
  );
}
