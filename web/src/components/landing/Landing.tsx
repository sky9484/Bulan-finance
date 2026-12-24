import Link from "next/link";
import { FirstCertificate } from "./FirstCertificate";
import { Foot } from "./Foot";
import { HeroArt } from "./HeroArt";
import { InsideApp } from "./InsideApp";
import { LandingNav } from "./LandingNav";
import { Prove } from "./Prove";
import { Settle } from "./Settle";
import { ThreeSteps } from "./ThreeSteps";
import { TwoSides } from "./TwoSides";
import { Why } from "./Why";
import { Icon, type IconName } from "../icons";
import { Tech } from "../Marks";
import { Tag } from "../ui";
import { LIVE } from "@/lib/sealed";
import { VaultTour } from "../VaultTour";

const THREE: [IconName, string, string, string][] = [
  ["Wallet", "Your own wallet", "We never hold your money.", "/questions#jobs"],
  ["Lock", "Sealed amounts", LIVE ? "Encrypted with Zama." : "Coming next, with Zama.", "#try"],
  ["Bank", "Licensed managers", "Every real fund needs one.", "/questions#jobs"],
];

export function Landing() {
  return (
    <div className="landing">
      <LandingNav />
      <Settle />
      <section className="hero dark deep">
        <div className="wrap">
          <div className="say">
            <Tag>BNB testnet</Tag>
            <h1>Earn in private.</h1>
            <p className="lead">DeFi on one side. Funds and bonds on the other. One wallet for both, and Shariah if you want it.</p>
            <div className="cta"><Link className="btn" href="/app">Open the app</Link><a className="btn line" href="#try">Try a private order</a></div>
          </div>
          <HeroArt />
          <ul className="three swipe">{THREE.map(([i, a, b, to]) => { const In = to.startsWith("#") ? "a" : Link; return <li key={a}><In href={to}><span className="ic"><Icon name={i} /></span><span><b>{a}</b><small>{b}</small></span></In></li>; })}</ul>
          <div className="built">
            <p><span>Built with</span>{LIVE && <Tech name="zama" />}<Tech name="bnb" /><Tech name="venus" /><Tech name="pancake" /><Tech name="near" /></p>
            {!LIVE && <p><span>Coming next</span><Tech name="zama" /></p>}
          </div>
        </div>
      </section>

      <main>
        <section className="band leaf" id="sides"><div className="wrap"><TwoSides /></div></section>

        <ThreeSteps />

        <section className="band leaf" id="inside"><div className="wrap">
          <div className="head"><h2>Inside the app</h2><p>Sample balances. Each screen says if it works today.</p></div>
          <InsideApp />
        </div></section>

        <section className="band white" id="vault"><div className="wrap">
          <div className="head"><h2>Inside the Stablecoin Vault</h2><p>Follow your money in and out.</p></div>
          <div className="slab"><VaultTour /></div>
        </div></section>

        <section className="band white" id="prove"><div className="wrap"><Prove /></div></section>

        <section className="band leaf" id="why"><div className="wrap"><Why /></div></section>
      </main>

      <div className="last dark deep"><FirstCertificate /><Foot /></div>
    </div>
  );
}
