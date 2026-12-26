import helpers from "@/config/helpers.bscTestnet.json";
import { BRAND, SHORT } from "./brand";
import { DOOR_OPEN } from "./door";
import { LIVE, VAULT_LIVE } from "./sealed";
import { ALL_OPEN } from "./vaults";

/** One set of answers for the page and for search engines. Each answer stands on its own and is true today. */
export const UPDATED = { iso: "2026-12-26", text: "26 December 2026" };

export const OVERVIEW =
  `${BRAND} is a wallet app on BNB with two sides: open DeFi markets, and funds and bonds. You can pick conventional products, Shariah ones or both. It runs on testnet today, with demo funds and tokens that have no value. Fund units, vault shares and savings receipts stay in your own wallet.`;

/** Both Sides needs a contract of ours, so it has no question until that's in the code for everyone. */
const BOTH_LIVE = !!helpers.both;
export const FAQ: { id: string; q: string; a: string }[] = [
  { id: "real-money", q: `Is ${BRAND} live with real money?`, a: `No. ${BRAND} runs on BNB testnet, and its test tokens have no value. The Move Labs team posts the fund prices, so you can try every step. The lending rates, stock prices and cross-chain quotes come from real markets.` },
  { id: "today", q: `What works in ${BRAND} today?`, a: "You can buy and withdraw fund units, use a vault, and save, borrow or multiply on Venus. You can also swap coins, join a pool with your own price range, and send money out. " + (LIVE ? `Private orders${VAULT_LIVE ? " for a fund and the vault" : ""}, sealed USDT, certificates and access for an auditor work too, encrypted with Zama.` : "Private orders, certificates and auditor access come next.") },
  { id: "sides", q: `What are the two sides of ${BRAND}?`, a: "DeFi and TradFi, like two sides of the moon. DeFi is open markets run by code: vaults, lending, pools and swaps. TradFi is traditional finance on a blockchain: funds and bonds run by licensed managers, for approved investors. One wallet holds both, and each product is marked conventional or Shariah." },
  { id: "custody", q: `Does ${SHORT} hold my money?`, a: "No. Fund units, vault shares and savings receipts stay in your own wallet. Money for a fund goes straight to its trustee. Money in a vault belongs to its shares, and only your shares can take your part out." },
  { id: "path", q: "Where does my money go, and how does it come back?", a: "Straight from your wallet to a vault, fund, pool or lender you pick, and straight back to your wallet. There’s no Bulan account in the middle. From your wallet you can send it anywhere, on the Money page." },
  { id: "vault", q: "How do the vaults work?", a: "Pick a vault, put its coin in, and get vault shares in your own wallet. As interest comes in, each share is worth more. Give the shares back when you like, and the coin comes straight to you. No vault here charges a fee." },
  { id: "vault-yield", q: "Where does a vault’s interest come from?", a: ALL_OPEN ? "From people who borrow on Venus and pay for it. The USDC, Bitcoin, BNB and Solana vaults lend there by themselves. In the Stablecoin Vault, our team pays the interest in on testnet, at the rate Venus pays for USDT. If they stop, that one earns nothing." : "In the Stablecoin Vault, our team pays in test USDT at the rate Venus pays for USDT. If they stop, it earns nothing. The next four vaults, for USDC, Bitcoin, BNB and Solana, lend on Venus by themselves." },
  ...(BOTH_LIVE ? [{ id: "both", q: "What is Both Sides?", a: "One deposit, split in two. Part goes in the Stablecoin Vault, and the rest buys units of a fund. You set the split on a moon and can change it later. Both halves go in together or not at all. The contract has no owner and takes no fee, though the fund charges its own." }] : []),
  { id: "vault-or-save", q: "Should I use a vault or Save?", a: "Use a vault to hold one simple share that grows. Use Save to lend USDC or USDT on Venus yourself and borrow against it. Vault shares can’t back a loan. Both pay a rate that changes." },
  { id: "funds", q: `What are the funds in ${BRAND}?`, a: "There are three: a money market fund and a Shariah income fund for Malaysia, and a government bond fund for Indonesia. On testnet they’re demos that hold no assets, and one of our own wallets plays the manager and the trustee. Real funds need a licensed fund manager and an independent trustee." },
  { id: "price", q: "How is a fund’s unit price set?", a: "The fund’s manager signs each unit price, and a contract checks it before any order. The contract refuses a price that’s too old, repeated or moves too far. If the price is too old, buying pauses until a new one arrives." },
  { id: "withdraw", q: "How do I get my money out of a fund?", a: "Ask to withdraw, and your units lock until the fund’s trustee pays you at that day’s unit price. You can cancel before you’re paid and get your units back. Withdrawals stay open even when buying is paused." },
  { id: "privacy", q: "Can other people see my amounts?", a: LIVE ? "Not if you pick Private. Zama encrypts your amount, orders are added up while they’re sealed, and only the total opens. People still see that your wallet took part, and a fund’s manager can read its holders’ units. Public orders, savings, loans and swaps show their amounts." : "Yes, today. Anyone who knows your wallet address can look up its orders on BNB. Private orders, coming next, will hide each amount and show only the total. Your wallet address will still be visible." },
  ...(VAULT_LIVE ? [{ id: "private-vault", q: "Can I earn in private?", a: "Yes, in the Stablecoin Vault. Pick Private and Zama seals your amount. People going in and people coming out meet while their orders are still sealed, so only the difference opens. Sealed shares earn the same as plain ones. Everyone can still see that your wallet took part, and which way." }] : []),
  ...(LIVE ? [{ id: "no-wallet", q: "Can I try a private order without a wallet?", a: "Yes, on the Try page. Your browser seals a real amount with Zama, our live contracts run your order as a rehearsal, and you can ask Zama to open other people’s orders. It costs nothing, and nothing is saved." }] : []),
  { id: "identity", q: "Do I need an identity check?", a: `Not on testnet, where one button marks your wallet as approved. Real funds check each investor once, and the fund manager does it. ${SHORT} never sees your documents. Saving and borrowing need no check from us.` },
  { id: "shariah", q: `Is ${BRAND} Shariah compliant?`, a: "Only some products are meant to be. A fund goes on the Shariah side when its licensed manager and Shariah adviser say so. The vaults, Save, Borrow and Multiply involve interest, so they’re on the conventional side." },
  { id: "everyone", q: `Who is ${SHORT} for?`, a: "Everyone. Some people want interest, some want Shariah funds, and some want both. Every product says which side it’s on, and you decide what to see first in Settings. You can change your mind at any time." },
  { id: "name", q: `What does ${SHORT} mean?`, a: "Bulan means moon in Malay. In Sabah you’ll also hear vuhan or wulan in Kadazandusun, and kha in Tidung. It’s the same moon wherever you stand, so it suits a wallet that’s open to everyone." },
  { id: "chains", q: "Can I add money from another chain?", a: `Not yet. ${BRAND} already shows live NEAR Intents quotes for about 200 coins on 30 chains, like bitcoin, SOL and USDC, into USDT, USDC or BNB. Deposits open on mainnet, because NEAR Intents has no testnet. They’ll work from any wallet, with nothing to connect.` },
  { id: "wallets", q: `Which wallets work with ${BRAND}?`, a: DOOR_OPEN ? `MetaMask, Phantom, or a wallet ${SHORT} opens for you with Google or your email. Each one asks you before every step. Phantom doesn’t have BNB’s test network yet, so for now it’s for looking around and linking. On a phone, use Google or email in any browser, or pick your wallet and the site opens inside its app.` : "MetaMask and Phantom. With MetaMask you can do everything on BNB testnet, and the app asks it to switch to that network for you. Phantom doesn’t have BNB’s test network yet, so for now it’s for looking around and linking. On a phone, pick your wallet and the site opens inside its app." },
  // Only while that door is open, so the page never describes something you can't use yet.
  ...(DOOR_OPEN ? [{ id: "signin", q: "What happens when I sign in with Google or email?", a: `Privy, a wallet service, checks that it’s you and opens a wallet that only your sign-in can use. ${SHORT} never sees its key, and nothing is signed until you press Approve. Privy keeps your email and knows which wallet is yours. With a wallet of your own there’s no email at all.` }] : []),
  { id: "why", q: "Why use Bulan instead of a fintech app or a Web3 protocol?", a: "Fintech apps are simple, but the company usually holds your money. Web3 protocols leave you in control, but each does one job. Bulan puts funds, vaults and on-chain rates in one place, in your own wallet, and marks each one as conventional or Shariah." },
  { id: "fixed", q: "What is a fixed rate?", a: "You buy a token below its full value today, and it pays full value on a set date. The gap is your return, so you know it on day one. You can still lose money if the asset behind it fails, or if you sell early." },
  { id: "halal", q: "How do I know if a coin is halal?", a: "Open Halal check. It shows the official status from the Shariah Advisory Council of the Securities Commission Malaysia, with the meeting and date. Fifteen coins have a ruling. BNB, USDT and USDC don’t, and that isn’t a yes or a no. We never give our own ruling." },
  { id: "pools", q: "How does a pool pay me?", a: "You put two coins in a pool, and traders pay a small fee to swap between them. You earn a share of the fees while the price stays in the range you picked. If one coin moves a lot, you can end up with less than if you had kept both." },
  { id: "multiply", q: "How does Multiply work?", a: "You save a coin that earns, borrow a cheaper one, swap it for more of the first, and save again. You gain when the savings pay more than the loan costs. If the loan gets dearer or the saved coin falls, you can lose money, and the lender can sell your savings. With a coin whose price moves, such as BTC, you gain only if it rises. On testnet, Venus’s own contract does all of it in one transaction." },
  { id: "rates", q: "Where do the rates on the Yield page come from?", a: "Fixed rates come from Pendle’s public market list. Floating rates come from DefiLlama. Both are read live, with the time shown. If a source doesn’t answer, the page says so and shows no number. Bulan doesn’t set any of these rates." },
  { id: "picks", q: `How does ${SHORT} choose its picks of the week?`, a: "By rules that are the same for everyone, from seven days of real rates. A pick needs enough money in it, a rate of 10% or less, and a week that hardly moved. Then the highest seven-day average wins. It isn’t personal advice, and nobody can pay to be picked." },
  { id: "assistant", q: `What can Ask ${SHORT} do?`, a: "It compares yields, works out what-ifs, gives the facts for and against a purchase or a sale, checks your wallet and explains money words. It also gets steps ready, such as buying fund units or swapping. It never tells you what to buy, and it can’t sign or move anything. You check each step and sign in your own wallet." },
  { id: "memory", q: "Where does the assistant keep my chat?", a: "In your browser, separately for each wallet. When the AI is on, your last few messages go to an AI model to be answered, with wallet addresses taken out first. " + (LIVE ? "You can also save a locked copy for your other devices, and only your wallet can open it." : "Next comes a locked copy for your other devices that only your wallet can open.") },
  { id: "audit", q: `Is ${BRAND} audited?`, a: "Not yet. An outside audit comes before real money. Until then the Security page shows live checks: that our contracts haven’t changed, that the vault holds what it owes, and that fund prices are fresh. It also lists what isn’t done." },
  { id: "risk", q: "Can I lose money?", a: "Yes, once real money is involved. Fund prices can fall, lending rates change every day, and contracts can have faults. A loan that passes its limit can cost you part of your savings. No return is guaranteed." },
];

/** Who we are, for search engines. The questions have their own block on the page that shows them. */
export const structuredData = () => ({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Organization", "@id": "#org", name: "Move Labs", url: "https://earn.splashz.xyz" },
    { "@type": "WebApplication", name: BRAND, url: "https://earn.splashz.xyz", applicationCategory: "FinanceApplication", operatingSystem: "Web", description: OVERVIEW, publisher: { "@id": "#org" }, dateModified: UPDATED.iso },
  ],
});
/** The Questions page, in reading order. A test checks that every question has its place. */
export const GROUPS: [string, string[]][] = [
  ["Start here", ["real-money", "today", "sides", "path", "everyone", "why", "wallets", "signin", "no-wallet", "chains", "name"]],
  ["Funds and vault", ["both", "funds", "price", "withdraw", "vault", "vault-yield", "vault-or-save"]],
  ["Rates, pools and Multiply", ["fixed", "rates", "picks", "pools", "multiply"]],
  ["Safety and privacy", ["custody", "privacy", "private-vault", "identity", "shariah", "halal", "assistant", "memory", "audit", "risk"]],
];
export const faqData = () => ({
  "@context": "https://schema.org", "@type": "FAQPage", dateModified: UPDATED.iso,
  mainEntity: FAQ.map((f) => ({ "@type": "Question", "@id": `#${f.id}`, name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
});
