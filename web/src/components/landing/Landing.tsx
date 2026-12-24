import Link from "next/link";
import { FirstCertificate } from "./FirstCertificate";
import { Foot } from "./Foot";
import { HeroArt } from "./HeroArt";
import { InsideApp, StartLine } from "./InsideApp";
import { LandingNav } from "./LandingNav";
import { Settle } from "./Settle";
import { ThreeSteps } from "./ThreeSteps";
import { TwoSides } from "./TwoSides";
import { VaultAndProof } from "./VaultAndProof";
import { Why } from "./Why";
import type { IsoName } from "@/lib/art";
import { Icon } from "../icons";
import { Iso, Tech } from "../Marks";
import { Tag } from "../ui";
import { LIVE } from "@/lib/sealed";

const THREE: [IsoName, string, string, string][] = [
  ["wallet", "Your own wallet", "We never hold your money.", "/security"],
  ["cover", "Sealed amounts", LIVE ? "Encrypted with Zama." : "Coming next, with Zama.", "#try"],
  ["bank", "Licensed managers", "No real fund without one.", "/questions#jobs"],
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
            <h1>Earn on both sides.</h1>
            <p className="lead">DeFi on one side, funds and bonds on the other, Shariah if you want it. {LIVE ? "One wallet for both, and your amounts can stay private." : "One wallet for both, with private amounts next."}</p>
            <div className="cta"><Link className="btn" href="/app">Open the app</Link><a className="btn line" href="#try">Try a private order</a></div>
          </div>
          <HeroArt />
          <ul className="three swipe">{THREE.map(([i, a, b, to]) => { const In = to.startsWith("#") ? "a" : Link; return <li key={a}><In href={to}><Iso name={i} size={84} /><span><b>{a}</b><small>{b}</small></span><Icon name="Next" /></In></li>; })}</ul>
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
          <StartLine />
          <InsideApp />
        </div></section>

        <VaultAndProof />

        <section className="band leaf" id="why"><div className="wrap"><Why /></div></section>
      </main>

      <div className="last dark deep"><FirstCertificate /><Foot /></div>
    </div>
  );
}
