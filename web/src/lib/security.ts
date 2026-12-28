import noted from "@/config/code.bscTestnet.json";
import type { IsoName } from "./art";
import { BOTH, BOTH_NAME } from "./both";
import { SHORT } from "./brand";
import { deployment, fundByKey } from "./deployment";
import { LOOP_HELPER } from "./loopKeep";
import { HELPER, RUNS } from "./ranges";
import { LIVE, privateVaults, PUBLISHED } from "./sealed";
import { PUBLISHED_VAULTS, VAULTS } from "./vaults";

/** What the live checks read from the chain and the services we lean on. Null means nothing answered, and that's shown as it is, never as a pass. */
export type Facts = {
  /** When the server asked, in milliseconds. */
  at: number;
  chain: { block: string; time: number } | null;
  code: { same: number; of: number } | null;
  vault: { holds: number; owes: number } | null;
  prices: { asOf: number; maxAge: number }[] | null;
  venus: boolean | null;
  zama: boolean | null;
};
/** `guard`: a safety rule paused something on purpose. `next`: being built. `quiet`: no answer. */
export type State = "good" | "guard" | "next" | "bad" | "quiet";
export type Check = { id: string; art: IsoName; name: string; state: State; word: string; text: string };

/** The code of each contract, noted down on the day we read it. The live check compares the chain with this. `npm run note-code` writes it. */
export const NOTED = noted.code as Record<string, string>;
export const NOTED_ON = new Date(noted.checked).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });

const many = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
/** 42 becomes "42 seconds", 7200 becomes "2 hours". */
export const span = (s: number) => (s < 90 ? many(Math.max(0, Math.round(s)), "second") : s < 5400 ? many(Math.round(s / 60), "minute") : s < 172_800 ? many(Math.round(s / 3600), "hour") : many(Math.floor(s / 86_400), "day"));
/** The same, short enough to sit beside a title. */
export const brief = (s: number) => (s < 90 ? `${Math.max(0, Math.round(s))}s` : s < 5400 ? `${Math.round(s / 60)} min` : span(s));
const sum = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });

/** Turns what we read into words. Every line says what was checked, not how safe to feel. */
export function checks(f: Facts, live: boolean = LIVE): Check[] {
  const now = f.at / 1000;
  const say = (id: string, art: IsoName, name: string, r: Omit<Check, "id" | "art" | "name"> | null): Check => ({ id, art, name, ...(r ?? { state: "quiet" as const, word: "No answer", text: "It didn’t answer just now. We keep asking." }) });
  const age = f.chain ? now - f.chain.time : 0, old = f.prices?.filter((p) => now > p.asOf + p.maxAge) ?? [];
  return [
    say("chain", "chain", "BNB testnet", f.chain && (age < 90
      ? { state: "good", word: "Live", text: `Block ${Number(f.chain.block).toLocaleString("en-US")}, ${age < 2 ? "just now" : `${span(age)} ago`}.` }
      : { state: "bad", word: "Slow", text: `No new block for ${span(age)}. Wait before you send anything.` })),
    say("code", "certificate", "Our contracts", f.code && (f.code.same === f.code.of
      ? { state: "good", word: "Unchanged", text: `All ${f.code.of} are the same code we noted on ${NOTED_ON}.` }
      : { state: "bad", word: "Look at this", text: `${f.code.of - f.code.same} of ${f.code.of} ${f.code.of - f.code.same === 1 ? "isn’t" : "aren’t"} the code we noted. Don’t send money until we explain why.` })),
    say("vault", "vault", "Vault money", f.vault && (f.vault.holds + 1e-9 >= f.vault.owes
      ? { state: "good", word: "All there", text: `It holds ${sum(f.vault.holds)} test USDT and owes ${sum(f.vault.owes)}.` }
      : { state: "bad", word: "Short", text: `It holds ${sum(f.vault.holds)} test USDT but owes ${sum(f.vault.owes)}.` })),
    say("prices", "funds", "Fund prices", f.prices && f.prices.length > 0 ? (old.length
      ? { state: "guard", word: "Buying paused", text: `${old.length === f.prices.length ? "They’re" : `${old.length} of ${f.prices.length} ${old.length === 1 ? "is" : "are"}`} older than ${span(old[0].maxAge)}, so buying waits for new ones. That’s the rule at work.` }
      : { state: "good", word: "Fresh", text: `Signed by the manager. The oldest is from ${span(now - Math.min(...f.prices.map((p) => p.asOf)))} ago.` }) : null),
    say("venus", "lend", "Venus", f.venus ? { state: "good", word: "Answering", text: "Saving and borrowing run on it." } : null),
    say("zama", "sealed", "Zama", f.zama ? (live ? { state: "good", word: "Answering", text: "It seals and opens your private amounts." } : { state: "next", word: "Next", text: "It’s answering. Private orders open once our contracts are published." }) : null),
  ];
}

/** The one line at the top. Things that are still being built don't count as checks. */
export function overall(list: Check[]): { state: "good" | "bad" | "quiet"; text: string } {
  const real = list.filter((c) => c.state !== "next"), n = real.length, bad = real.filter((c) => c.state === "bad").length, quiet = real.filter((c) => c.state === "quiet").length;
  if (bad) return { state: "bad", text: `${bad} of ${n} checks need${bad === 1 ? "s" : ""} a look` };
  if (quiet) return { state: "quiet", text: quiet === n ? "Nothing answered just now" : `${n - quiet} of ${n} checks passed, ${quiet} didn’t answer` };
  return { state: "good", text: `All ${n} checks passed` };
}

/** Our own test suites, counted on the day they last ran. Update both together. */
export const TESTED = { count: 1669, on: "28 December 2026" };

/** Our launch contract gives up the right to print units before it ends. Funds published one by one, like the first set, kept it. */
const NOBODY_PRINTS = deployment.verify?.some((v) => v.name === "TreasuryLaunch") ?? false;

/** How it's built. Each line is something the code does, so anyone can look it up. */
export const PARTS: { art: "wallet" | "cover" | "shield" | "card" | "chain" | "ask"; title: string; points: string[]; next?: boolean }[] = [
  { art: "wallet", title: "Your wallet decides", points: ["We show each step in plain words, then your wallet asks again.", "Each approval is for the exact amount, never unlimited.", "You can add your own limits, a lock and a safety word."] },
  { art: "chain", title: "Contracts that can’t change", points: [NOBODY_PRINTS ? "No upgrade switch, and nobody has the right to print fund units." : "There’s no upgrade switch. What’s published stays.", "Nothing in the vault’s code lets us take money out.", "The fund fee is 0.25%, and the code stops it at 1%."] },
  { art: "card", title: "Prices with a guard", points: ["Only the fund manager’s signature is accepted.", "A jump of more than 5% is refused.", "After 7 days without a new price, buying stops by itself."] },
  { art: "cover", title: "Amounts you can seal", next: !LIVE, points: ["Money comes in and goes out in the open. Only inside is it sealed.", PUBLISHED?.book ? "Only an auditor we accept can ask to look, and only you can say yes." : "Your browser encrypts the amount before it leaves.", "Zama splits the key between 13 operators, so none can open it alone."] },
  { art: "ask", title: "An assistant that can’t sign", points: ["It fills in forms. Only you can approve them.", "It never sees your wallet address or a sealed amount.", "An address must be one you typed yourself."] },
  { art: "shield", title: "Tested before it ships", points: [`${TESTED.count.toLocaleString("en-US")} automated tests passed on ${TESTED.on}.`, "Money moves are rehearsed on a copy of BNB testnet.", "Every release is searched for leaked keys."] },
];

/** What isn't done. It stays on the page until it is. */
export const NOT_YET: [string, string][] = [
  ["Outside audit", "Nobody independent has read our contracts yet."],
  ["Paid bug hunting", "There’s no reward for finding a fault yet."],
  ["Insurance", "Nothing here is insured."],
  ["A team on watch", `The checks run when somebody looks. Nobody is on call at night${HELPER && !RUNS ? ", and auto-rebalance isn’t started day and night yet" : ""}.`],
  ...(NOBODY_PRINTS ? [] : [["Newest fund contracts", "The funds online are the first version. The wallet that published them could still let itself print units. In the new one, nobody can."]] as [string, string][]),
  ["A real fund manager", `For now our own wallet plays the manager and the trustee. It can change the fee up to 1%, the trustee, the limits on a price and who may invest. Whoever stole it could set a false price and buy units for almost nothing. With real money it has to be several people and a waiting time.`],
];

/** Every contract we published, and what it's for. */
export const CONTRACTS: [string, string, string][] = [
  ["Stablecoin Vault", "Keeps the vault’s USDT", deployment.vault], ...VAULTS.filter((v) => v.market && PUBLISHED_VAULTS[v.id]).map((v): [string, string, string] => [v.name, "Lends its coins on Venus", PUBLISHED_VAULTS[v.id]!]),
  ...([[BOTH_NAME, "Splits one deposit, and keeps nothing", BOTH], ["Auto-rebalance", "Moves a pool range", HELPER], ["Auto-rebalance", "Makes a loop smaller", LOOP_HELPER]] as [string, string, string | null][]).filter((c): c is [string, string, string] => !!c[2]),
  ["Investor list", "Who may hold fund units", deployment.registry], ["Test USDT", "The practice coin", deployment.stable],
  ...deployment.funds.flatMap((f): [string, string, string][] => [[f.name, "Units", f.share], [f.name, "Orders", f.router], [f.name, "Price", f.oracle]]),
  ...(PUBLISHED ? [["Sealed USDT", "Keeps the USDT behind encrypted balances", PUBLISHED.money], ...(PUBLISHED.memory ? [["Assistant’s memory", "Keeps each person’s sealed key", PUBLISHED.memory]] : []),
    ...(PUBLISHED.usdc ? [["Sealed USDC", "Keeps the USDC behind encrypted balances", PUBLISHED.usdc.money]] : []), ...(PUBLISHED.book ? [["Auditors’ book", "Who may ask, and what they asked", PUBLISHED.book]] : []),
    ...(PUBLISHED.moon ? [["Payday", "Keeps sealed savings, and pays at full moon", PUBLISHED.moon]] : []), ...(PUBLISHED.family ? [["Family", "Who may collect after a long silence", PUBLISHED.family]] : []), ...(PUBLISHED.papers ? [["Papers", "Sealed ID answers, one drawer each", PUBLISHED.papers]] : []),
    ...privateVaults(PUBLISHED).flatMap((v) => [[v.name, "Sealed shares", v.shares], [v.name, "Private orders", v.desk]]),
    ...Object.entries(PUBLISHED.funds).flatMap(([k, f]) => { const name = fundByKey(k)?.name ?? k; return [[name, "Sealed units", f.units], [name, "Private buying", f.buy], [name, "Private withdrawals", f.exit]]; })] as [string, string, string][] : []),
];
export const SECURITY_WHAT = `How ${SHORT} protects your money, checked live, and what isn’t done yet.`;
