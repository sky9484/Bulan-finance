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
import { WhoReads } from "./WhoReads";
import { Icon, type IconName } from "../icons";
import { Tech } from "../Marks";
import { Questions } from "../Questions";
import { Tag } from "../ui";
import { VaultTour } from "../VaultTour";
import { SHORT } from "@/lib/brand";
import { FAQ } from "@/lib/faq";

const THREE: [IconName, string, string, string][] = [
  ["Wallet", "Your own wallet", "We never hold your money.", "#jobs"],
  ["Lock", "Sealed amounts", "Coming next, with Zama.", "#try"],
  ["Bank", "Licensed managers", "Every real fund needs one.", "#jobs"],
];
const STEPS = [
  ["Seal", "In your browser"],
  ["Wait", "Until the daily cut-off"],
  ["Open the total", "Never a single order"],
  ["Pay once", "To the fund’s trustee"],
  ["Get your units", "Still sealed"],
];
const JOBS: [IconName, string, string][] = [
  ["Wallet", "You", "Keep the keys. Sign every move."],
  ["Manager", "Fund manager", "Licensed. Runs the fund."],
  ["Bank", "Trustee", "Keeps the fund’s assets."],
  ["Tools", SHORT, "Writes the software. Holds nothing."],
];
const FIRST_ASKED = ["real-money", "custody", "privacy", "shariah", "risk"];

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
            <p className="lead">Shariah and conventional funds, in your own wallet.</p>
            <div className="cta"><Link className="btn" href="/app">Open the app</Link><a className="btn line" href="#try">Try a private order</a></div>
          </div>
          <HeroArt />
          <ul className="three swipe">{THREE.map(([i, a, b, to]) => <li key={a}><a href={to}><span className="ic"><Icon name={i} /></span><span><b>{a}</b><small>{b}</small></span></a></li>)}</ul>
          <div className="built">
            <p><span>Built with</span><Tech name="bnb" /><Tech name="venus" /><Tech name="near" /></p>
            <p><span>Coming next</span><Tech name="zama" /><Tech name="pancake" /></p>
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
            <p className="lead">A payment shows its size, so the day’s orders are paid together. Coming next on testnet.</p>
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

        <section className="band white" id="products"><div className="wrap"><Products /></div></section>

        <section className="band white" id="prove"><div className="wrap"><Prove /></div></section>

        <section className="band leaf" id="privacy"><div className="wrap">
          <div className="head"><h2>Who can read what</h2><p>This starts with private orders. Until then, testnet orders are public.</p></div>
          <WhoReads />
          <ul className="jobs swipe" id="jobs">{JOBS.map(([i, a, b]) => <li key={a}><span className="ic"><Icon name={i} /></span><div><h3>{a}</h3><p>{b}</p></div></li>)}</ul>
        </div></section>

        <section className="band white" id="faq"><div className="wrap faq">
          <div><h2>Questions people ask first</h2></div>
          <div>
            <Questions ids={FIRST_ASKED} open anchors />
            <details className="rest"><summary>{FAQ.length - FIRST_ASKED.length} more questions</summary><Questions ids={FAQ.map((f) => f.id).filter((id) => !FIRST_ASKED.includes(id))} anchors /></details>
          </div>
        </div></section>
      </main>

      <div className="last dark deep"><FirstCertificate /><Foot /></div>
    </div>
  );
}
