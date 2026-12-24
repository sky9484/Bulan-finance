import "../landing.css";
import type { Metadata } from "next";
import { Foot } from "@/components/landing/Foot";
import { LandingNav } from "@/components/landing/LandingNav";
import { BRAND, SHORT } from "@/lib/brand";
import { DOOR_OPEN } from "@/lib/door";
import { LIVE } from "@/lib/sealed";
import { UPDATED } from "@/lib/faq";

export const metadata: Metadata = { title: `Legal: ${BRAND}`, description: `What the ${BRAND} testnet demo is, who does what, the risks, and what the site stores.` };

const PARTS: [string, string[]][] = [
  ["This is a testnet demo", [`${BRAND} runs on BNB Smart Chain testnet. Test tokens have no value.`, "The funds on testnet hold no assets, and our team posts their prices. One of our own wallets plays the manager and the trustee.", "Nothing here is an offer to sell a fund, or advice to buy one."]],
  ["Who does what", [`Only you can open your wallet, and you approve every move. ${SHORT} never holds your money.`, "A real fund needs a licensed fund manager to run it and an independent trustee to keep its assets.", "The app isn’t for US persons, or for people in places under sanctions."]],
  ["What can go wrong", ["Fund prices can fall, and lending rates change every day.", "Contracts can have faults. Ours haven’t had an outside audit.", "The assistant can be wrong. It never moves money, and you approve every step yourself.", "If a loan passes its limit, Venus can sell what you saved to repay it. With Multiply on a coin that moves, one bad day can be enough.", "A pool leaves you with more of the coin that falls.", "Money sent to a wrong address can’t come back."]],
  ["Shariah", ["A fund goes on the Shariah side only when its licensed manager and Shariah adviser say so.", "The Stablecoin Vault, Save, Borrow and Multiply involve interest. In our assessment they aren’t Shariah compliant."]],
  ["What this site stores", [DOOR_OPEN ? "We keep no accounts, and we ask for no name or ID. If you sign in with Google or an email, Privy, the wallet service, keeps your email and which wallet is yours, and sees your IP address. We don’t save your email. A wallet of your own needs none of this." : "There are no accounts, and we ask for no name, email or ID.", "Your browser remembers that you accepted the notice, which wallet you used, your settings, whether you want the tour, chart drawings, open orders and your chat with the assistant. Clearing your browser removes this.", "When the assistant’s AI is on, your last few messages and the notes you asked it to keep pass through our server to an AI company, which writes the answer. Wallet addresses are taken out first, and our server keeps no copy. The chat names the AI it uses.", "If you save a private copy of your notes, the locked file goes to Walrus, a public storage network, for about 53 days. Only your wallet can open it.", "Your browser asks public services for prices, rates and blockchain records. They can see your internet address.", LIVE ? "Everything you do on testnet is public on the blockchain, apart from amounts you seal. Nobody can delete it." : "Everything you do on testnet is public on the blockchain, and nobody can delete it."]],
  ["Other companies’ names", ["BNB, Venus, NEAR Intents, Zama, PancakeSwap, Walrus, Privy, Google, MetaMask, Phantom and other names and logos belong to their owners. We show them to say what the app is built with. None of them has endorsed it."]],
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
