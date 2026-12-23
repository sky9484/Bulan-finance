import Link from "next/link";
import { AnyChain } from "@/components/landing/AnyChain";
import { HeroArt } from "@/components/landing/HeroArt";
import { InsideApp } from "@/components/landing/InsideApp";
import { Products } from "@/components/landing/Products";
import { TryOrder } from "@/components/landing/TryOrder";
import { Icon, type IconName } from "@/components/icons";
import { Wordmark } from "@/components/Logo";
import { ProofCard } from "@/components/ProofCard";
import { Bar, StatusTag, Tag } from "@/components/ui";
import { Edge, Press, Shelf, Watermark } from "./Pictures";
import { Compare } from "@/components/Compare";
import { Questions } from "@/components/Questions";
import { VaultTour } from "@/components/VaultTour";
import { OVERVIEW, UPDATED } from "@/lib/faq";

const SECTIONS = [["how", "How it works"], ["inside", "Inside the app"], ["vault", "Vault"], ["products", "Products"], ["privacy", "Privacy"], ["faq", "Questions"]];
const THREE: [IconName, string, string][] = [
  ["Wallet", "Held in your wallet", "Splashz never keeps your units."],
  ["Lock", "Amounts sealed", "Encrypted with Zama. Coming next on testnet."],
  ["Bank", "Made for licensed managers", "Real funds need an independent trustee too."],
];
const STEPS = [
  ["Seal", "You type an amount. It’s encrypted before it leaves your browser."],
  ["Wait for the cut-off", "Orders collect all day. Cancel any time before it closes."],
  ["Show one total", "Only the day’s total is opened. No single order is."],
  ["Pay it once", "One payment goes to the fund’s trustee. For the Stablecoin Vault, it goes to Venus."],
  ["Issue your units", "The manager posts the new unit price. Sealed units arrive in your wallet."],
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
const JOBS = [
  ["You", "Keep your keys, sign every move and decide who gets a view."],
  ["Fund manager", "Licensed. Checks who you are, runs the fund and posts the unit price."],
  ["Trustee", "Keeps the fund’s assets, apart from the manager and from Splashz."],
  ["Splashz", "Writes the software. Holds no units, sees no documents and picks no funds for you."],
];

export function CertificateLanding() {
  return (
    <>
      <div className="dark">
        <header className="top"><div className="wrap">
          <Link className="brand" href="/" aria-label="Splashz Treasury home"><Wordmark size={34} /></Link>
          <nav aria-label="Sections">{SECTIONS.map(([id, t]) => <a key={id} href={`#${id}`}>{t}</a>)}</nav>
          <Link className="btn sm" href="/app">Open the app</Link>
        </div></header>
        <section className="hero">
          <Watermark />
          <div className="wrap">
            <div>
              <Tag>BNB Chain testnet</Tag>
              <h1>A security you can hold. An amount the public can’t see.</h1>
              <p className="lead">Shariah and conventional funds, bonds and a stablecoin vault, held in your own wallet on BNB Chain. Next, we seal your amount, so the public sees only the total.</p>
              <div className="cta"><Link className="btn" href="/app">Open the app</Link><a className="btn line" href="#try">Try a private order</a></div>
            </div>
            <HeroArt />
            <ul className="three">{THREE.map(([i, a, b]) => <li key={a}><Icon name={i} /><div><b>{a}</b><span>{b}</span></div></li>)}</ul>
          </div>
        </section>
      </div>
      <div className="wrap works"><p><span>Working today</span><b>BNB Chain</b><b>Venus</b><b>NEAR Intents quotes</b></p><p><span>Coming next</span><b>Zama</b><b>PancakeSwap</b></p></div>

      <main>
        <section className="band wrap first" id="try">
          <div className="head"><h2>Try a private order</h2><p>Change the amount and watch both records. Yours shows the number. The public one never does.</p></div>
          <TryOrder />
        </section>

        <Edge />
        <section className="band tint" id="any-chain"><div className="wrap">
          <div className="head"><h2>Any chain in. One treasury. Every way to use it.</h2><p>Start with the stablecoin you already have. Pick where it comes from and where it goes, and see the whole trip.</p></div>
          <AnyChain />
          <p className="note after">Live mainnet quotes from NEAR Intents and live rates from Venus. Both change. Deposits from other chains open on mainnet.</p>
        </div></section>

        <section className="band dark" id="how"><div className="wrap">
          <div className="head"><h2>Many sealed orders. One public total.</h2><p>Think of a printing press. Sealed orders go in all day. At the cut-off it shows a single number, then prints each person’s certificate.</p></div>
          <div className="pressrow"><ol className="steps">{STEPS.map(([a, b], i) => <li key={a}><span className="d">{i + 1}</span><div><b>{a}</b><p>{b}</p></div></li>)}</ol><figure><Press /></figure></div>
          <p className="note after">This is how private orders will work. 42,000 is a sample. If only a few people order on a day, the total waits, so no one can work out a single order.</p>
        </div></section>

        <section className="band wrap" id="inside">
          <div className="head"><h2>Inside the app</h2><p>Pick a screen to see what it does. These pictures use sample balances, and each one says if it works today.</p></div>
          <InsideApp />
        </section>

        <section className="band tint" id="vault"><div className="wrap">
          <div className="head"><h2>Inside the Stablecoin Vault</h2><p>Follow your money from your wallet and back. Pick a step to see what you hold, what the public sees and what could go wrong.</p></div>
          <div className="slab"><VaultTour /></div>
        </div></section>

        <section className="band" id="products"><div className="wrap">
          <div className="head"><h2>Shariah or conventional. One treasury.</h2><p>Show both, or only the side you want. Save, Borrow and Loop happen in public on Venus.</p></div>
          <Products />
          <div className="after"><h3>Funds, vault or Save?</h3><Compare /></div>
        </div></section>

        <section className="band tealband dark"><div className="wrap prove">
          <div>
            <StatusTag s="Coming next" />
            <h2>Prove you hold enough. Keep the number.</h2>
            <p>A landlord, a lender or a business partner asks for proof of funds. Today you send a full statement. Here you’ll send one answer: yes or no.</p>
            <p>The contract checks your sealed units against the figure they asked for. Only the person you name can read the answer.</p>
            <Link className="btn" href="/app/certificates"><Icon name="Certificate" />How certificates work</Link>
          </div>
          <ProofCard />
        </div></section>

        <section className="band wrap" id="privacy">
          <div className="head"><h2>Who can read what</h2><p>Private from the public, open to the manager and auditor who must check it. This is the whole list once private orders open. Until then, testnet orders are public.</p></div>
          <table className="stack">
            <thead><tr><th scope="col"><span className="sr">What</span></th>{COLS.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
            <tbody>{READ.map(([what, ...who]) => <tr key={what}><th scope="row">{what}</th>{who.map((w, i) => <td key={i} data-l={COLS[i]}><span className={w === "No" ? "no" : "yes"}>{w === "No" ? <><Bar w={46} label="Hidden" /> No</> : w}</span></td>)}</tr>)}</tbody>
          </table>
          <ul className="jobs">{JOBS.map(([a, b]) => <li key={a}><h3>{a}</h3><p>{b}</p></li>)}</ul>
          <p className="note">On testnet, one of our own wallets plays the manager and the trustee.</p>
        </section>

        <section className="band wrap faqband" id="faq"><div className="faq"><div><h2>Questions people ask first</h2><p>{OVERVIEW}</p><p className="note">Last updated {UPDATED.text}</p></div><Questions open /></div></section>
      </main>

      <section className="end dark"><div className="wrap"><div className="txt"><h2>Hold your first certificate</h2><p>Get free test tokens, then buy, save or borrow from your own wallet.</p><Link className="btn" href="/app">Open the app</Link></div></div><Shelf /></section>
      <footer><div className="wrap"><span className="brand"><Wordmark size={30} /></span><p>Testnet demo by Move Labs. Test tokens have no value. Nothing here is an offer to sell a fund or advice to buy one. Splashz never holds your money.</p></div></footer>
    </>
  );
}
