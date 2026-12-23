import Link from "next/link";
import { Compare } from "@/components/Compare";
import { LiveStrip } from "@/components/LiveStrip";
import { Wordmark } from "@/components/Logo";
import { Reveal } from "@/components/motion";
import { Questions } from "@/components/Questions";
import { Kv, StatusTag, type Status } from "@/components/ui";
import { VaultTour } from "@/components/VaultTour";
import { deployment, explorer } from "@/lib/deployment";
import { OVERVIEW, UPDATED } from "@/lib/faq";
import { shortAddr } from "@/lib/format";
import { HeroCard } from "./HeroCard";
import { LiveTicker } from "./LiveTicker";

const Arrow = ({ down }: { down?: boolean }) => (
  <span className="ico"><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" style={down ? { transform: "rotate(90deg)" } : undefined}><path d="M2 6h8M6.5 2.5L10 6l-3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg></span>
);
const Launch = ({ children = "Launch app" }: { children?: string }) => <Link href="/app" className="btn"><Arrow />{children}</Link>;

const SECTIONS = [["products", "Products"], ["vault", "Inside the vault"], ["how", "How it works"], ["why", "Why Splashz"], ["faq", "FAQ"]];
const PRODUCTS: { status: Status; title: string; body: string; facts: [string, string][]; href: string; go: string }[] = [
  { status: "Testnet", title: "Funds and bonds", body: "A money market fund, a Shariah income fund and a government bond fund. Made to be run by licensed fund managers in Malaysia and Indonesia.", facts: [["You own", "Fund units, in your wallet"], ["You earn from", "What the fund holds"], ["Taking it out", "The trustee pays you"], ["Fee", "Shown first, 1% at most"]], href: "/app/markets", go: "See the funds" },
  { status: "Testnet", title: "Stablecoin Vault", body: "One share that grows with interest. Put USDT in, and leave when you like.", facts: [["You own", "Vault shares, in your wallet"], ["You earn from", "Interest at the Venus rate"], ["Taking it out", "Any time"], ["Fee", "None"]], href: "/app/vault", go: "Open the vault" },
  { status: "Live prices", title: "Tokenized stocks", body: "Live prices for tokenized US stocks, read on BNB Chain and checked against a second source.", facts: [["You own", "Nothing yet, prices only"], ["Price check", "Two sources must agree"], ["Orders", "Open with a licensed partner"], ["Pay with", "USDT"]], href: "/app/stocks", go: "See the prices" },
];
const MORE: [string, string, Status, string][] = [
  ["Save", "Lend USDC or USDT on Venus from your own wallet.", "Testnet", "/app/save"],
  ["Borrow", "Borrow against your savings. You see your limit before you sign.", "Testnet", "/app/borrow"],
  ["Loop", "Save, borrow and save again. The app warns you when it would lose money.", "Testnet", "/app/loop"],
  ["Add from any chain", "See what you’d get from Solana, Ethereum or Tron, through NEAR Intents.", "Live quotes", "/app/add"],
  ["Private orders", "Buy and withdraw without showing the public your amount, with Zama encryption.", "Coming next", "/app/markets"],
  ["Certificates", "Prove you hold enough with a yes or no.", "Coming next", "/app/certificates"],
];
const HOW = [
  ["Connect", "Open the app and connect MetaMask. There’s no sign-up form and no password.", "Free"],
  ["Get approved", "Real funds check who you are once. On testnet it’s one button.", "One signature"],
  ["Buy", "Your USDT goes from your wallet to the fund’s trustee. Units arrive at the price the manager signed.", "Two signatures"],
  ["Hold or withdraw", "Ask for your money any time. Until the trustee pays, you can cancel and get your units back.", "One signature"],
];
const WHY = [
  ["Your keys, your units", "Every unit and vault share sits in your own wallet. Our order contract passes money on and keeps nothing."],
  ["Licensed on the other side", "Real funds need a licensed manager and a trustee. We write the software between you and them."],
  ["A price you can check", "The manager signs each unit price. The contract refuses one that’s old, repeated or moves too far."],
  ["Real rates, or none", "Lending rates come from DefiLlama and Venus. If a source is down, we show “unavailable”, never a guess."],
  ["Receipts by default", "Each order, withdrawal and vault move is an event on BNB Chain, with a link to BscScan."],
  ["Shariah kept separate", "A fund goes on the Shariah side only when its manager and Shariah adviser say so."],
];
const CONTRACTS: [string, string][] = [["Stablecoin Vault", deployment.vault], ["Approved wallets", deployment.registry], ...deployment.funds.map((f): [string, string] => [f.name, f.router])];

/** The first design, kept as it was: same headline, order and look. The words, details and screens inside it are new. */
export function OriginalLanding() {
  return (
    <div className="o">
      <header className="o-nav">
        <Link className="brand" href="/" aria-label="Splashz Treasury home"><Wordmark /></Link>
        <nav aria-label="Sections">{SECTIONS.map(([id, t]) => <a key={id} href={`#${id}`}>{t}</a>)}</nav>
        <Launch />
      </header>

      <main>
        <section className="o-hero"><div className="o-wrap">
          <p className="chainpill"><i />Built on BNB Chain. Testnet live</p>
          <h1>Idle stablecoins, <em>put to work</em> without leaving your wallet.</h1>
          <p className="o-lede">Funds and bonds from Malaysia and Indonesia, a stablecoin vault and live stock prices. One app, and every holding stays in your own wallet.</p>
          <div className="cta"><Launch /><a href="#vault" className="btn line"><Arrow down />See inside the vault</a></div>
          <HeroCard />
          <LiveStrip />
          <LiveTicker />
        </div></section>

        <section id="products" className="o-sec"><div className="o-wrap">
          <Reveal><p className="eyebrow">Products</p><h2>Three ways to earn. One wallet.</h2><p className="o-sub">Pick what fits the money you have sitting still, and see where it goes before you sign.</p></Reveal>
          <div className="o-products">
            {PRODUCTS.map((p, i) => (
              <Reveal as="article" i={i} key={p.title}>
                <p><StatusTag s={p.status} /></p><h3>{p.title}</h3><p className="o-body">{p.body}</p><Kv rows={p.facts} /><Link className="o-go" href={p.href}>{p.go}<Arrow /></Link>
              </Reveal>
            ))}
          </div>
          <div className="o-feat links">{MORE.map(([t, d, s, h]) => <Link key={t} href={h}><h3>{t}<StatusTag s={s} /></h3><p>{d}</p></Link>)}</div>
        </div></section>

        <section id="vault" className="o-sec tint"><div className="o-wrap">
          <Reveal><p className="eyebrow">Inside the vault</p><h2>Follow your money, step by step.</h2><p className="o-sub">Pick a step to see what you hold, what the public sees and what could go wrong. Then compare today’s vault with the private one we’re building.</p></Reveal>
          <div className="panel o-gap"><VaultTour /></div>
          <div className="panel o-gap"><h3>Funds, vault or Save?</h3><Compare /></div>
        </div></section>

        <section id="how" className="o-sec"><div className="o-wrap">
          <Reveal><p className="eyebrow">How it works</p><h2>From connect to units in your wallet, in four steps.</h2></Reveal>
          <ol className="o-steps">{HOW.map(([t, d, n], i) => <Reveal as="li" i={i} key={t}><span className="n">0{i + 1}</span><h3>{t}</h3><p>{d}</p><small>{n}</small></Reveal>)}</ol>
        </div></section>

        <section id="why" className="o-sec tint"><div className="o-wrap">
          <Reveal><p className="eyebrow">Why Splashz</p><h2>The yield of a fund. The control of a wallet.</h2><p className="o-sub">Most yield apps ask you to hand over your stablecoins. Here, what you own comes back to your wallet.</p></Reveal>
          <div className="o-feat">{WHY.map(([t, d]) => <div key={t}><h3>{t}</h3><p>{d}</p></div>)}</div>
        </div></section>

        <section className="o-sec"><div className="o-wrap">
          <Reveal className="o-proof">
            <div><p className="eyebrow">Proof</p><h2>Every step is a contract event you can open.</h2><p>The Activity page reads your orders straight from BNB Chain. There’s no Splashz database between you and your record.</p></div>
            <ul>{CONTRACTS.map(([n, a]) => <li key={n}><span>{n}</span><a className="mono" href={`${explorer}/address/${a}`} target="_blank" rel="noreferrer">{shortAddr(a)}</a></li>)}</ul>
          </Reveal>
        </div></section>

        <section id="faq" className="o-sec near"><div className="o-wrap o-faq">
          <div><p className="eyebrow">Questions</p><h2>Before you launch</h2><p className="o-sub">{OVERVIEW}</p><p className="note">Last updated {UPDATED.text}</p></div>
          <Questions open />
        </div></section>

        <section className="o-sec last"><div className="o-wrap">
          <Reveal className="o-ready"><div><p className="eyebrow">Ready</p><h2>Connect a wallet and try the full flow on testnet.</h2></div><Launch /></Reveal>
        </div></section>
      </main>

      <footer className="o-foot"><div className="o-wrap">
        <div><span className="brand"><Wordmark /></span><p>© 2026 Move Labs. earn.splashz.xyz</p></div>
        <p>Testnet demo on BNB Smart Chain. Test tokens have no value, and nothing here is an offer. Funds, bonds and vaults can lose value, and past yields aren’t promises. Not available to US persons. Splashz never holds your money.</p>
      </div></footer>
    </div>
  );
}
