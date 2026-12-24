import Link from "next/link";
import { AnyChain } from "./AnyChain";
import { FirstCertificate } from "./FirstCertificate";
import { Foot } from "./Foot";
import { HeroArt } from "./HeroArt";
import { InsideApp } from "./InsideApp";
import { LandingNav } from "./LandingNav";
import { OneTotal } from "./OneTotal";
import { Products } from "./Products";
import { Prove } from "./Prove";
import { Settle } from "./Settle";
import { StepRail } from "./StepRail";
import { TryOrder } from "./TryOrder";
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
const STEPS = [
  ["Seal", "In your browser"],
  ["Wait", "Until enough people are in"],
  ["Open the total", "Never a single order"],
  ["Pay once", "To the fund’s trustee"],
  ["Get your units", "Still sealed"],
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
            <p className="lead">Licensed funds and DeFi in one wallet. Open to everyone, with a Shariah side if you want it.</p>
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
        <section className="band white" id="any-chain"><div className="wrap">
          <StepRail at={1} />
          <div className="head"><h2>Any chain in. One treasury.</h2><p>Pick a coin and where it goes. The quotes and rates are live. Deposits open on mainnet.</p></div>
          <AnyChain />
        </div></section>

        <section className="band white" id="try"><div className="wrap">
          <StepRail at={2} />
          <div className="head"><h2>Try a private order</h2><p>You see the amount. The public doesn’t.</p></div>
          <TryOrder />
        </div></section>

        <section className="band dark deep" id="how"><div className="wrap">
          <OneTotal>
            <StepRail at={3} />
            <h2>Many sealed orders. One public total.</h2>
            <p className="lead">A payment shows its size, so sealed orders are added up and paid together.{LIVE ? "" : " Coming next on testnet."}</p>
          </OneTotal>
          <ol className="steps">{STEPS.map(([a, b], i) => <li key={a}><span className="d">{i + 1}</span><div><b>{a}</b><p>{b}</p></div></li>)}</ol>
        </div></section>

        <section className="band leaf" id="inside"><div className="wrap">
          <div className="head"><h2>Inside the app</h2><p>Sample balances. Each screen says if it works today.</p></div>
          <InsideApp />
        </div></section>

        <section className="band white" id="vault"><div className="wrap">
          <div className="head"><h2>Inside the Stablecoin Vault</h2><p>Follow your money in and out.</p></div>
          <div className="slab"><VaultTour /></div>
        </div></section>

        <section className="band dark deep" id="products"><div className="wrap"><Products /></div></section>

        <section className="band white" id="prove"><div className="wrap"><Prove /></div></section>

        <section className="band leaf" id="why"><div className="wrap"><Why /></div></section>
      </main>

      <div className="last dark deep"><FirstCertificate /><Foot /></div>
    </div>
  );
}
