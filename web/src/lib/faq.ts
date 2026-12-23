/** One set of answers for both designs and for search engines. Each answer stands on its own and is true today. */
export const UPDATED = { iso: "2026-12-23", text: "23 December 2026" };

export const OVERVIEW =
  "Splashz Treasury is a wallet app on BNB Chain for holding fund units, saving stablecoins and borrowing against them. It runs on testnet today, with tokens that have no value. Fund units, vault shares and savings receipts stay in your own wallet.";

export const FAQ: { id: string; q: string; a: string }[] = [
  { id: "real-money", q: "Is Splashz Treasury live with real money?", a: "No. Splashz Treasury runs on BNB Chain testnet, and its test tokens have no value. The Move Labs team posts the fund prices, so you can try every step. The lending rates, stock prices and cross-chain quotes come from real markets." },
  { id: "today", q: "What works in Splashz Treasury today?", a: "You can buy and withdraw fund units, use the Stablecoin Vault, and save, borrow and loop on Venus. Quotes from other chains and stock prices are live. Private orders, certificates and auditor access come next." },
  { id: "custody", q: "Does Splashz hold my money?", a: "No. Fund units, vault shares and savings receipts stay in your own wallet. Money for a fund goes straight to its trustee. Money in the vault sits in the vault’s contract, and only your shares can take your part out." },
  { id: "vault", q: "How does the Stablecoin Vault work?", a: "You put test USDT in and get vault shares in your wallet. When interest is added, each share is worth more. You can give the shares back at any time for USDT at that day’s share price. The vault charges no fee." },
  { id: "vault-yield", q: "Where does the vault’s interest come from?", a: "On testnet, a script run by our team pays in test USDT at the rate Venus pays for USDT. If the script stops, the vault earns nothing. The next version will lend the vault’s USDT on Venus and earn the real rate." },
  { id: "vault-or-save", q: "Should I use the Stablecoin Vault or Save?", a: "Use the vault to hold one simple share that grows. Use Save to lend USDC or USDT on Venus yourself and borrow against it. Vault shares can’t back a loan. Both pay a rate that changes." },
  { id: "funds", q: "What are the funds in Splashz Treasury?", a: "There are three: a Shariah income fund and a money market fund for Malaysia, and a government bond fund for Indonesia. On testnet they’re demos that hold no assets, and one of our own wallets plays the manager and the trustee. Real funds need a licensed fund manager and an independent trustee." },
  { id: "price", q: "How is a fund’s unit price set?", a: "The fund’s manager signs each unit price, and a contract checks it before any order. The contract refuses a price that’s too old, repeated or moves too far. If the price is too old, buying pauses until a new one arrives." },
  { id: "withdraw", q: "How do I get my money out of a fund?", a: "Ask to withdraw, and your units lock until the fund’s trustee pays you at that day’s unit price. You can cancel before you’re paid and get your units back. Withdrawals stay open even when buying is paused." },
  { id: "privacy", q: "Can other people see my amounts?", a: "Yes, today. Anyone who knows your wallet address can look up its orders on BNB Chain. Private orders, coming next, will hide each amount and show only the day’s total. Your wallet address will still be visible." },
  { id: "identity", q: "Do I need an identity check?", a: "Not on testnet, where one button marks your wallet as approved. Real funds check each investor once, and the fund manager does it. Splashz never sees your documents. Saving and borrowing need no check from us." },
  { id: "shariah", q: "Is Splashz Treasury Shariah compliant?", a: "Only some products are meant to be. A fund goes on the Shariah side when its licensed manager and Shariah adviser say so. The Stablecoin Vault, Save, Borrow and Loop involve interest, so they’re on the conventional side." },
  { id: "chains", q: "Can I add money from another chain?", a: "Not yet. Splashz Treasury already shows live NEAR Intents quotes from Solana, Ethereum and Tron to USDT on BNB Chain. Deposits open on mainnet, because NEAR Intents has no testnet." },
  { id: "wallets", q: "Which wallets work with Splashz Treasury?", a: "MetaMask works, on BNB Smart Chain testnet. The app asks MetaMask to switch to that network for you. On a phone, open the site inside the MetaMask app. You also need a little free test BNB for network fees." },
  { id: "risk", q: "Can I lose money?", a: "Yes, once real money is involved. Fund prices can fall, lending rates change every day, and contracts can have faults. A loan that passes its limit can cost you part of your savings. No return is guaranteed." },
];

/** Structured data, built only from the answers shown on the page. */
export const structuredData = () => ({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Organization", "@id": "#org", name: "Move Labs", url: "https://earn.splashz.xyz" },
    { "@type": "WebApplication", name: "Splashz Treasury", url: "https://earn.splashz.xyz", applicationCategory: "FinanceApplication", operatingSystem: "Web", description: OVERVIEW, publisher: { "@id": "#org" }, dateModified: UPDATED.iso },
    { "@type": "FAQPage", dateModified: UPDATED.iso, mainEntity: FAQ.map((f) => ({ "@type": "Question", "@id": `#${f.id}`, name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
  ],
});
