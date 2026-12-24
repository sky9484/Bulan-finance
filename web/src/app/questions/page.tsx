import "../landing.css";
import type { Metadata } from "next";
import { Foot } from "@/components/landing/Foot";
import { LandingNav } from "@/components/landing/LandingNav";
import { WhoReads } from "@/components/landing/WhoReads";
import { Icon, type IconName } from "@/components/icons";
import { Questions } from "@/components/Questions";
import { BRAND, SHORT } from "@/lib/brand";
import { FAQ, faqData, UPDATED } from "@/lib/faq";
import { LIVE } from "@/lib/sealed";

export const metadata: Metadata = { title: `Questions and privacy: ${BRAND}`, description: `What works in ${BRAND} today, who can read your amounts, what it costs and what can go wrong.` };

const JOBS: [IconName, string, string][] = [
  ["Wallet", "You", "Open the wallet. Approve every move."],
  ["Manager", "Fund manager", "Licensed. Runs the fund."],
  ["Bank", "Trustee", "Keeps the fund’s assets."],
  ["Tools", SHORT, "Writes the software. Holds nothing."],
];
const GROUPS: [string, string[]][] = [
  ["Start here", ["real-money", "today", "path", "everyone", "why", "wallets", "signin", "chains", "name"]],
  ["Funds and vault", ["funds", "price", "withdraw", "vault", "vault-yield", "vault-or-save"]],
  ["Rates", ["fixed", "rates"]],
  ["Safety and privacy", ["custody", "privacy", "identity", "shariah", "assistant", "memory", "audit", "risk"]],
];

export default function QuestionsPage() {
  const shown = new Set(GROUPS.flatMap(([, ids]) => ids));
  const rest = FAQ.map((f) => f.id).filter((id) => !shown.has(id));
  const groups = rest.length ? [...GROUPS, ["More", rest] as [string, string[]]] : GROUPS;
  return (
    <div className="landing legal">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqData()).replace(/</g, "\\u003c") }} />
      <LandingNav home={false} />
      <main>
        <section className="band white" id="faq"><div className="wrap">
          <h1>Questions, answered</h1>
          <p className="note">Last updated {UPDATED.text}. Every answer is true of the testnet today.</p>
          <div className="faqs">{groups.map(([h, ids], i) => <section key={h}><h2>{h}</h2><Questions ids={ids} open={i === 0} anchors /></section>)}</div>
        </div></section>
        <section className="band leaf" id="privacy"><div className="wrap">
          <div className="head"><h2>Who can read what</h2><p>{LIVE ? "This is how it is when you pick Private. A public order shows everything." : "This starts with private orders. Until then, testnet orders are public."}</p></div>
          <WhoReads />
          <ul className="jobs swipe" id="jobs">{JOBS.map(([i, a, b]) => <li key={a}><span className="ic"><Icon name={i} /></span><div><h3>{a}</h3><p>{b}</p></div></li>)}</ul>
        </div></section>
      </main>
      <div className="dark deep"><Foot /></div>
    </div>
  );
}
