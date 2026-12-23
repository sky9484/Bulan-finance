import Link from "next/link";
import { AnyChain } from "./AnyChain";
import { FirstCertificate } from "./FirstCertificate";
import { HeroArt } from "./HeroArt";
import { InsideApp } from "./InsideApp";
import { OneTotal } from "./OneTotal";
import { Products } from "./Products";
import { Prove } from "./Prove";
import { StepRail } from "./StepRail";
import { TryOrder } from "./TryOrder";
import { Compare } from "../Compare";
import { Icon, type IconName } from "../icons";
import { Wordmark } from "../Logo";
import { Questions } from "../Questions";
import { Bar, Tag } from "../ui";
import { VaultTour } from "../VaultTour";
import { BRAND, SHORT } from "@/lib/brand";
import { OVERVIEW, UPDATED } from "@/lib/faq";

const SECTIONS = [["any-chain", "Add money"], ["try", "Private orders"], ["inside", "Inside the app"], ["vault", "Vault"], ["products", "Ways to earn"], ["privacy", "Privacy"], ["faq", "Questions"]];
const THREE: [IconName, string, string, string][] = [
  ["Wallet", "Held in your wallet", `${SHORT} never keeps your units.`, "#jobs"],
  ["Lock", "Amounts sealed", "Encrypted with Zama. Coming next on testnet.", "#try"],
  ["Bank", "Made for licensed managers", "Real funds need an independent trustee too.", "#jobs"],
];
const STEPS = [
  ["Seal", "Your browser encrypts the amount before it leaves."],
  ["Wait", "Orders collect until the daily cut-off. You can cancel before then."],
  ["Open the total", "Only the day’s total opens. No single order does."],
  ["Pay once", "One payment goes to the fund’s trustee, or to Venus for the vault."],
  ["Get your units", "The manager posts the new price, and sealed units reach your wallet."],
];
const READ = [
  ["The amount of your order", "Yes", "Yes, for its own fund", "Only if you allow it", "No"],
  ["How many units you hold", "Yes", "Yes, for its own fund", "Only if you allow it", "No"],
  ["“Holds at least 1,000”", "Yes", "Yes", "Only the person you name", "No"],
  ["Your share of the Stablecoin Vault", "Yes", "No", "Only if you allow it", "No"],
  ["The fund’s total and unit price", "Yes", "Yes", "Yes", "Yes"],
  ["That your wallet placed an order", "Yes", "Yes", "Yes", "Yes"],
  ["Money you turn private, at that moment", "Yes", "Yes", "Yes", "Yes"],
  ["Save, borrow and loop", "Yes", "Yes", "Yes", "Yes"],
];
const COLS = ["You", "Fund manager and auditor", "Someone you choose", "Public"];
const JOBS: [IconName, string, string][] = [
  ["Wallet", "You", "Keep your keys, sign every move and decide who gets a view."],
  ["Manager", "Fund manager", "Licensed. Checks who you are, runs the fund and posts the unit price."],
  ["Bank", "Trustee", `Keeps the fund’s assets, apart from the manager and from ${SHORT}.`],
  ["Tools", SHORT, "Writes the software. Holds no units, sees no documents and picks no funds for you."],
];

export function Landing() {
  return (
    <>
      <header className="top"><div className="wrap">
        <Link className="brand" href="/" aria-label={`${BRAND} home`}><Wordmark size={38} /></Link>
        <nav aria-label="Sections">{SECTIONS.map(([id, t]) => <a key={id} href={`#${id}`}>{t}</a>)}</nav>
        <Link className="btn sm" href="/app">Open the app</Link>
      </div></header>
      <section className="hero dark night">
        <div className="wrap">
          <div>
            <Tag>BNB Chain testnet</Tag>
            <h1>A security you can hold. An amount the public can’t see.</h1>
            <p className="lead">Shariah and conventional funds, bonds and a stablecoin vault, held in your own wallet on BNB Chain. Next, we seal your amount, so the public sees only the total.</p>
            <div className="cta"><Link className="btn" href="/app">Open the app</Link><a className="btn line" href="#try">Try a private order</a></div>
          </div>
          <HeroArt />
          <ul className="three">{THREE.map(([i, a, b, to]) => <li key={a}><a href={to}><span className="ic"><Icon name={i} /></span><span><b>{a}</b><small>{b}</small></span></a></li>)}</ul>
        </div>
      </section>
      <div className="wrap works"><p><span>Working today</span><b>BNB Chain</b><b>Venus</b><b>NEAR Intents quotes</b></p><p><span>Coming next</span><b>Zama</b><b>PancakeSwap</b></p></div>

      <main>
        <section className="band day" id="any-chain"><div className="wrap">
          <StepRail at={1} />
          <div className="head"><h2>Any chain in. One treasury. Every way to use it.</h2><p><b>This part is about getting money in.</b> Pick the stablecoin you already have and where it should go, and see the whole trip.</p></div>
          <AnyChain />
          <p className="note after">Live mainnet quotes from NEAR Intents and live rates from Venus. Both change. Deposits from other chains open on mainnet.</p>
        </div></section>

        <section className="band dusk" id="try"><div className="wrap">
          <StepRail at={2} />
          <div className="head"><h2>Try a private order</h2><p><b>This part is about buying without showing your amount.</b> Change the amount and watch both records. Yours shows the number. The public one never does.</p></div>
          <TryOrder />
        </div></section>

        <section className="band dark night" id="how"><div className="wrap">
          <StepRail at={3} />
          <div className="head"><h2>Many sealed orders. One public total.</h2><p><b>This is why nobody can work out your amount.</b> A fund is paid with real money, and a payment shows its size. So the day’s orders are paid together, and the public sees one number.</p></div>
          <OneTotal />
          <ol className="steps">{STEPS.map(([a, b], i) => <li key={a}><span className="d">{i + 1}</span><div><b>{a}</b><p>{b}</p></div></li>)}</ol>
          <p className="note after">This is how private orders will work. They come next on testnet.</p>
        </div></section>

        <section className="band dawn" id="inside"><div className="wrap">
          <div className="head"><h2>Inside the app</h2><p>Pick a screen to see what it does. These pictures use sample balances, and each one says if it works today.</p></div>
          <InsideApp />
        </div></section>

        <section className="band glow" id="vault"><div className="wrap">
          <div className="head"><h2>Inside the Stablecoin Vault</h2><p>Follow your money from your wallet and back. Pick a step to see what you hold, what the public sees and what could go wrong.</p></div>
          <div className="slab"><VaultTour /></div>
        </div></section>

        <section className="band split" id="products"><div className="wrap">
          <div className="head"><h2>Many ways to earn. Shariah or conventional.</h2><p>Green is Shariah, apricot is conventional, and some products come in both. Show only the side you want. Save, Borrow and Loop happen in public on Venus.</p></div>
          <Products />
          <div className="slab after"><h3>Funds, vault or Save?</h3><Compare /></div>
        </div></section>

        <section className="band prooves" id="prove"><div className="wrap"><Prove /></div></section>

        <section className="band calm" id="privacy"><div className="wrap">
          <div className="head"><h2>Who can read what</h2><p>Private from the public, open to the manager and auditor who must check it. This is the whole list once private orders open. Until then, testnet orders are public.</p></div>
          <div className="slab"><table className="stack">
            <thead><tr><th scope="col"><span className="sr">What</span></th>{COLS.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
            <tbody>{READ.map(([what, ...who]) => <tr key={what}><th scope="row">{what}</th>{who.map((w, i) => <td key={i} data-l={COLS[i]}><span className={w === "No" ? "no" : "yes"}>{w === "No" ? <><Bar w={46} label="Hidden" /> No</> : w}</span></td>)}</tr>)}</tbody>
          </table></div>
          <ul className="jobs" id="jobs">{JOBS.map(([i, a, b]) => <li key={a}><span className="ic"><Icon name={i} /></span><h3>{a}</h3><p>{b}</p></li>)}</ul>
          <p className="note after">On testnet, one of our own wallets plays the manager and the trustee.</p>
        </div></section>

        <section className="band faqband" id="faq"><div className="wrap faq"><div><h2>Questions people ask first</h2><p>{OVERVIEW}</p><p className="note">Last updated {UPDATED.text}</p></div><Questions open /></div></section>
      </main>

      <FirstCertificate />
      <footer><div className="wrap"><span className="brand"><Wordmark size={34} /></span><p>Testnet demo by Move Labs. Test tokens have no value. Nothing here is an offer to sell a fund or advice to buy one. {SHORT} never holds your money.</p></div></footer>
    </>
  );
}
