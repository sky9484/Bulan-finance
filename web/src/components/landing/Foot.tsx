import Link from "next/link";
import { FOUNDERS } from "@/lib/brand";
import { Icon } from "../icons";
import { Wordmark } from "../Logo";

const COLS: [string, [string, string][]][] = [
  ["DeFi", [["Stablecoin Vault", "/app/vault"], ["Rates", "/app/yield"], ["Lend and borrow", "/app/lend"], ["Multiply", "/app/loop"]]],
  ["TradFi", [["Funds and bonds", "/app/markets"], ["Stocks", "/app/stocks"], ["Halal check", "/app/stocks?tab=halal"]]],
  ["Private", [["Sealed money", "/app/sealed"], ["Certificates", "/app/certificates"], ["Access", "/app/access"], ["Try without a wallet", "/try"]]],
  ["Learn", [["How it works", "/#any-chain"], ["Security", "/security"], ["Questions", "/questions"], ["Who can read what", "/questions#who"]]],
];

/** Every page ends with this: where things are, who makes it, and what it is. */
export const Foot = () => (
  <footer><div className="wrap">
    <nav className="footcols" aria-label="All pages">{COLS.map(([h, links]) => <section key={h}><h3>{h}</h3><ul>{links.map(([t, to]) => <li key={to}><Link href={to}>{t}</Link></li>)}</ul></section>)}</nav>
    <section className="founders" aria-label="Who makes it"><h3>Follow us</h3><ul>{FOUNDERS.map((f) => <li key={f.x}><a href={`https://x.com/${f.x}`} target="_blank" rel="noreferrer"><Icon name="XLogo" /><span><b>{f.name}</b><small>@{f.x}</small></span></a></li>)}</ul></section>
    <div className="footline"><span className="brand"><Wordmark size={34} /></span><p>Testnet demo. Test tokens have no value, and nothing here is an offer or advice.</p><Link href="/legal">Legal</Link></div>
  </div></footer>
);
