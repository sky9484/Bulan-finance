import "../landing.css";
import type { Metadata } from "next";
import { Foot } from "@/components/landing/Foot";
import { LandingNav } from "@/components/landing/LandingNav";
import { BRAND, SHORT } from "@/lib/brand";
import { UPDATED } from "@/lib/faq";

export const metadata: Metadata = { title: `Legal: ${BRAND}`, description: `What the ${BRAND} testnet demo is, who does what, the risks, and what the site stores.` };

const PARTS: [string, string[]][] = [
  ["This is a testnet demo", [`${BRAND} runs on BNB Smart Chain testnet. Test tokens have no value.`, "The funds on testnet hold no assets, and our team posts their prices. One of our own wallets plays the manager and the trustee.", "Nothing here is an offer to sell a fund, or advice to buy one."]],
  ["Who does what", [`You keep your keys and sign every move. ${SHORT} never holds your money.`, "A real fund needs a licensed fund manager to run it and an independent trustee to keep its assets.", "The app isn’t for US persons, or for people in places under sanctions."]],
  ["What can go wrong", ["Fund prices can fall, and lending rates change every day.", "Contracts can have faults. Ours haven’t had an outside audit.", "If a loan passes its limit, Venus can sell part of your savings to repay it."]],
  ["Shariah", ["A fund goes on the Shariah side only when its licensed manager and Shariah adviser say so.", "The Stablecoin Vault, Save, Borrow and Multiply involve interest. In our assessment they aren’t Shariah compliant."]],
  ["What this site stores", ["There are no accounts, and we ask for no name, email or ID.", "Your browser remembers that you accepted the notice, which wallet you used and your open orders. Clearing your browser removes this.", "Your browser asks public services for prices, rates and blockchain records. They can see your internet address.", "Everything you do on testnet is public on the blockchain, and nobody can delete it."]],
  ["Other companies’ names", ["BNB, Venus, NEAR Intents, Zama, PancakeSwap and other names and logos belong to their owners. We show them to say what the app is built with. None of them has endorsed it."]],
];

export default function Legal() {
  return (
    <div className="landing legal">
      <LandingNav home={false} />
      <main className="band white"><div className="wrap">
        <h1>Legal, in plain words</h1>
        <p className="note">Last updated {UPDATED.text}. This covers the testnet demo. Full terms and a privacy policy come before real money.</p>
        <div className="legalparts">{PARTS.map(([h, ps]) => <section key={h}><h2>{h}</h2><ul>{ps.map((p) => <li key={p}>{p}</li>)}</ul></section>)}</div>
      </div></main>
      <div className="dark deep"><Foot /></div>
    </div>
  );
}
