import "../landing.css";
import type { Metadata } from "next";
import Link from "next/link";
import { Foot } from "@/components/landing/Foot";
import { LandingNav } from "@/components/landing/LandingNav";
import { Icon } from "@/components/icons";
import { LivePanel } from "@/components/security/LivePanel";
import { Drawing } from "@/components/ui";
import { Art } from "@/lib/art";
import { BRAND, FOUNDERS } from "@/lib/brand";
import { explorer } from "@/lib/deployment";
import { shortAddr } from "@/lib/format";
import { CONTRACTS, NOT_YET, PARTS, SECURITY_WHAT } from "@/lib/security";

export const metadata: Metadata = { title: `Security: ${BRAND}`, description: SECURITY_WHAT };

/** From the top of the picture down. */
const LAYERS: [string, string][] = [
  ["Your wallet", "Only you can sign."],
  ["The checks", "Exact amounts, tried first, in plain words."],
  ["Our contracts", "No upgrade switch. No way for us to take money out."],
  ["BNB", "Every move is on public record."],
];

export default function SecurityPage() {
  return (
    <div className="landing legal secpage">
      <LandingNav home={false} />
      <main>
        <section className="band guardband"><div className="wrap">
          <div className="guardwords">
            <h1>Nothing moves without you.</h1>
            <p>Four layers protect your money. This page checks them while you look.</p>
            <div className="btns"><a className="btn" href="#live">See the live checks</a><Link className="btn line" href="/app">Open the app</Link></div>
          </div>
          <div className="guardpic"><Drawing className="block" svg={Art.layers()} /><ol>{LAYERS.map(([a, b]) => <li key={a}><b>{a}</b><span>{b}</span></li>)}</ol></div>
        </div></section>
        <section className="band white" id="live"><div className="wrap"><LivePanel /></div></section>
        <section className="band leaf" id="built"><div className="wrap">
          <div className="head"><h2>How it’s built</h2><p>Each line is something the code does, so anyone can check it.</p></div>
          <ol className="builtgrid">{PARTS.map((p) => (
            <li key={p.title} className="slab"><Drawing className="block" svg={Art.iso[p.art]()} /><div><h3>{p.title}</h3>{p.next && <span className="tag next">Coming next</span>}<ul>{p.points.map((x) => <li key={x}>{x}</li>)}</ul></div></li>
          ))}</ol>
        </div></section>
        <section className="band white" id="not-yet"><div className="wrap">
          <div className="head"><h2>What isn’t done yet</h2><p>All of it comes before real money.</p></div>
          <ul className="todo">{NOT_YET.map(([a, b]) => <li key={a}><i aria-hidden="true" /><div><h3>{a}</h3><p>{b}</p></div></li>)}</ul>
          <div className="lookup">
            <details className="slab"><summary>See all {CONTRACTS.length} contracts<Icon name="Caret" /></summary>
              <ul>{CONTRACTS.map(([a, b, at]) => <li key={at}><b>{a}</b><span>{b}</span><a href={`${explorer}/address/${at}#code`} target="_blank" rel="noreferrer">{shortAddr(at)}</a></li>)}</ul>
            </details>
            <div className="tellus"><div><h3>Found a problem?</h3><p>Tell us on X before you post it, so nobody gets hurt.</p></div><div className="btns">{FOUNDERS.map((f) => <a key={f.x} className="btn line" href={`https://x.com/${f.x}`} target="_blank" rel="noreferrer"><Icon name="XLogo" />{f.name}</a>)}</div></div>
          </div>
        </div></section>
      </main>
      <div className="dark deep"><Foot /></div>
    </div>
  );
}
