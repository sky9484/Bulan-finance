import { isAddress } from "viem";
import type { IsoName } from "./art";
import { BOTH_NAME, bothOpen, snap, splitOf } from "./both";
import { deployment } from "./deployment";
import type { Fill } from "./fill";
import { fmtAmount, parseAmount } from "./format";
import { PLAYS } from "./leverage";
import { lessonAt } from "./guide";
import { SCREENS } from "./nav";
import type { Prefs } from "./prefs";
import { fundMeta, SHELF } from "./products";
import { auditsOn, usdcSealed, vaultSealed } from "./sealed";
import { type Sendable, SENDABLE, SENDABLES } from "./sendOut";
import { STOCKS } from "./stocks";
import { COIN_IDS } from "./swap";
import { vaultBy, vaultOpen, VAULTS } from "./vaults";

/**
 * Everything the assistant can get ready. Nothing in this file does anything: `prepare` checks a request and returns a card.
 * The person says yes or no to the card. Yes opens the right screen with the form filled in. They still press the button there,
 * read the check window and sign in their own wallet. The AI's requests and our own go through the same checks.
 */
export type Args = Record<string, unknown>;
export type Act = { name: string; args: Args };
export type Card = {
  title: string;
  art: IsoName;
  rows: [string, string][];
  /** One plain warning, when there's something to lose or to know. */
  note?: string;
  yes: string;
  href?: string;
  fill?: Fill;
  prefs?: Partial<Prefs>;
  fact?: string;
  forget?: true;
  /** A lesson of the guide to walk through, or "all" for the whole tour. */
  guide?: string;
};
export type Prepared = Card | { problem: string };
/** `said` is everything the person typed in this chat. A wallet address must come from there, never from the AI. */
export type Ctx = { said: string; sealedOn: boolean };
export const isCard = (p: Prepared): p is Card => "title" in p;
export const FUNDS = deployment.funds.map((f) => f.key), KINDS = ["usdt", "usdc", "vault", "usdc-vault", ...FUNDS];

/* ---------- wallet addresses ---------- */
const ADDRESS = /0x[0-9a-fA-F]{40}(?![0-9a-fA-F])/g;
/** The addresses someone typed, in the order they first typed them. */
export const walletsIn = (said: string) => (said.match(ADDRESS) ?? []).filter((x, i, all) => all.findIndex((y) => y.toLowerCase() === x.toLowerCase()) === i);
/** What we send out says "wallet 1" in place of an address. The AI can point at one, but it can't read, change or invent one. */
export const hideWallets = (text: string, typed: string[] = []) =>
  text.replace(ADDRESS, (x) => { const i = typed.findIndex((t) => t.toLowerCase() === x.toLowerCase()); return i < 0 ? "[a wallet address]" : `[wallet ${i + 1}]`; })
    // A piece of an address, or any other long code, tells the AI nothing it needs.
    .replace(/0x[0-9a-fA-F]{8,}/g, "[a long code]");

/* ---------- checks ---------- */
/** A plain positive decimal, kept as text so no digit is lost. Extra decimals are cut, never rounded up. */
export function readAmount(v: unknown, decimals = 18): string | null {
  const s = (typeof v === "number" ? String(v) : typeof v === "string" ? v : "").trim().replace(/,(?=\d{3})/g, "");
  if (!/^\d{1,12}(\.\d{1,18})?$/.test(s)) return null;
  const [a, b = ""] = s.split("."), whole = a.replace(/^0+(?=\d)/, ""), part = b.slice(0, decimals).replace(/0+$/, "");
  const out = part ? `${whole}.${part}` : whole;
  return /[1-9]/.test(out) ? out : null;
}
const show = (s: string) => { const [a, b] = s.split("."); return a.replace(/\B(?=(\d{3})+$)/g, ",") + (b ? `.${b}` : ""); };
/** "600 USDT", not "600.00 USDT". */
const round = (n: bigint) => fmtAmount(n).replace(/\.00$/, "");
const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

/** Ordinary words that a secret phrase almost never strings together. */
const EVERYDAY = new Set("what does the how can you and for this that with from have will would should which when where there show tell please want need make open more than much many money fund vault price are was not but put take buy sell save swap usdt usdc".split(" "));
/** A private key, or 12 to 24 plain words in a row like a wallet's secret phrase. It must never be sent or kept. */
export function looksSecret(q: string): boolean {
  if (/(^|[^0-9a-f])(0x)?[0-9a-f]{64}($|[^0-9a-f])/i.test(q)) return true;
  const w = q.trim().toLowerCase().replace(/[,\n]+/g, " ").split(/\s+/).filter((x) => !/^\d{1,2}[.)]?$/.test(x));
  return w.length >= 12 && w.length <= 24 && w.length % 3 === 0 && w.every((x) => /^[a-z]{3,8}$/.test(x)) && w.filter((x) => EVERYDAY.has(x)).length < 3;
}
/** Secrets and identity numbers. We never keep these, even when someone asks. */
const SECRET = /\b(seed|recovery|secret)\s?(phrase|words?)\b|\bprivate key\b|\bpass(word|code)\b|\bcvv\b|\bpin\b.*\d{4}|\b(0x)?[0-9a-f]{64}\b|\b\d{6}-?\d{2}-?\d{4}\b|\b(\d[ -]?){13,19}\b/i;
export function readFact(v: unknown): string | null {
  const s = typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "";
  return s.length < 3 || s.length > 200 || SECRET.test(s) || looksSecret(s) ? null : s;
}

const oneOf = <T extends string>(v: unknown, list: readonly T[]): T | null => (list.includes(v as T) ? (v as T) : null);
const ASK_AMOUNT = { problem: "How much? Tell me a number, such as 100." }, NOT_ON = { problem: "Private amounts aren’t published on testnet yet, so I can’t prepare that one." };
const VAULT_NEXT = { problem: "The private side of that vault opens next, so its shares can’t be sealed yet." }, USDC_NEXT = { problem: "Sealed USDC opens next. Today you can seal USDT." };

/** Somebody named a coin this can't be done with. Say what works, and never fill in another coin. */
function cannot(name: string, { cant, coin }: Args): string {
  const vault = vaultBy(typeof coin === "string" ? coin : "USDT"), rule: Record<string, string> = {
    vault: VAULTS.some((v) => v.sym === cant) && vault ? `The ${vault.name} takes ${vault.sym}.` : `The vaults take ${VAULTS.map((v) => v.sym).join(", ").replace(/, (\w+)$/, " and $1")}.`,
    where: `The vaults take ${VAULTS.map((v) => v.sym).join(", ").replace(/, (\w+)$/, " and $1")}, and the funds take test USDT.`, both_sides: "Both Sides takes test USDT.", buy_fund: "The funds take test USDT.", lend_or_borrow: "On testnet you can save and borrow USDT and USDC.", send_out: "From here you can send test USDT, USDC and BNB.",
    swap: "Swap works between test BNB, BUSD, test USDT and USDC.", multiply: "A loop starts from your own USDC, and it works for BTC, SOL and BNB. Venus has paused ETH on its testnet.",
    sealed_money: `${usdcSealed() ? "USDT and USDC" : "USDT"} can be sealed, next to fund units and vault shares. Every sealed coin needs a crowd of its own, and a small crowd hides nobody.`,
    make_certificate: `A certificate counts what you’ve sealed: ${usdcSealed() ? "USDT, USDC" : "USDT"}, fund units or vault shares.`,
  };
  return `I can’t do that with ${cant}. ${rule[name] ?? ""}${name !== "swap" && ["USDT", "USDC", "BNB", "BUSD"].includes(String(cant)) ? " [Swap](/app/swap) can change it first." : ""}`.trim();
}

const NTH = /^\[?wallet (\d{1,2})\]?$/i;
/**
 * Writes the real address on a card the moment it's made. "Wallet 1" is only a place in a list, and that list changes when the chat gets
 * long and its first lines go. A card must never change who it pays.
 */
export function pin(act: Act, ctx: Ctx): Act {
  const n = typeof act.args?.person === "string" ? NTH.exec(act.args.person.trim()) : null;
  return n ? { ...act, args: { ...act.args, person: walletsIn(ctx.said)[Number(n[1]) - 1] ?? "" } } : act;
}
/** The same card without a place in a list, for one that was kept from before. It asks for the address again. */
export const unplaced = (act: Act): Act => (typeof act.args?.person === "string" && NTH.test(act.args.person.trim()) ? { ...act, args: { ...act.args, person: "" } } : act);

export function prepare(act: Act, ctx: Ctx): Prepared {
  if (typeof act.args?.cant === "string") return { problem: cannot(act.name, act.args) };
  const a = act.args ?? {}, fund = deployment.funds.find((f) => f.key === a.fund);
  const typed = walletsIn(ctx.said);
  const person = () => {
    const p = typeof a.person === "string" ? a.person.trim() : "", n = NTH.exec(p);
    const hit = n ? typed[Number(n[1]) - 1] : typed.find((x) => x.toLowerCase() === p.toLowerCase());
    return hit && isAddress(hit, { strict: false }) ? hit : null;
  };
  const NO_PERSON = { problem: "Paste the full wallet address in your message, so nobody has to guess it." };
  const kind = oneOf(a.kind, KINDS), kindName = { usdt: "USDT", usdc: "USDC", vault: "Stablecoin Vault shares", "usdc-vault": "USDC Vault shares" }[kind ?? ""] ?? `${deployment.funds.find((f) => f.key === kind)?.name ?? ""} units`, dollar = kind?.startsWith("usdc") ? "USDC" : "USDT";
  const noShares = (kind === "vault" && !vaultSealed()) || (kind === "usdc-vault" && !vaultSealed("USDC")), noCoin = kind === "usdc" && !usdcSealed();

  switch (act.name) {
    case "buy_fund": {
      const amount = readAmount(a.amount);
      if (!fund) return { problem: "Which fund: Money Market, Government Bond or Shariah Income?" };
      if (!amount) return ASK_AMOUNT;
      const hidden = a.hidden === true;
      if (hidden && !ctx.sealedOn) return NOT_ON;
      return { title: `Buy ${fund.name}`, art: fundMeta(fund.key).emblem, rows: [["You pay", `${show(amount)} ${hidden ? "sealed" : "test"} USDT`], ["You get", hidden ? "Sealed units, once your batch settles" : "Units at today’s price"], ["Side", SHELF[fundMeta(fund.key).shelf]]], note: "The unit price can fall as well as rise.", yes: "Fill it in", href: `/app/funds/${fund.key}`, fill: { act: "buy", amount, hidden } };
    }
    case "withdraw_fund": {
      const amount = readAmount(a.units);
      if (!fund) return { problem: "Which fund: Money Market, Government Bond or Shariah Income?" };
      if (!amount) return { problem: "How many units? Tell me a number, such as 50." };
      return { title: `Withdraw from ${fund.name}`, art: fundMeta(fund.key).emblem, rows: [["You give back", `${show(amount)} units`], ["You get", "Test USDT, once the trustee pays"]], yes: "Fill it in", href: `/app/funds/${fund.key}`, fill: { act: "out", amount } };
    }
    case "vault": {
      const v = vaultBy(typeof a.coin === "string" ? a.coin : "USDT") ?? VAULTS[0], amount = readAmount(a.amount, v.places), move = oneOf(a.move, ["in", "out"] as const);
      if (!move) return { problem: "In or out of the vault?" };
      const hidden = a.hidden === true;
      if (hidden && v.id === "USDC" && !vaultSealed("USDC")) return { problem: "The private side of the USDC Vault opens next. Today it shows its amounts. The Stablecoin Vault already has one." };
      if (hidden && v.id !== "USDC" && v.market) return { problem: `Only the Stablecoin Vault${vaultSealed("USDC") ? " and the USDC Vault have" : " has"} a private side. The ${v.name} shows its amounts.` };
      if (!vaultOpen(v.id)) return { problem: `The ${v.name} opens next. Today you can use the Stablecoin Vault, with USDT.` };
      if (hidden && !ctx.sealedOn) return NOT_ON;
      if (hidden && !vaultSealed(v.id)) return { problem: "The private side of the vault opens next. Today the vault shows your amount. A private order for the Money Market Fund already works." };
      if (!amount) return ASK_AMOUNT;
      if (hidden) return { title: `${move === "in" ? "Put money in" : "Take money out of"} the ${v.id === "USDT" ? "vault" : v.name} in private`, art: "sealed", rows: [[move === "in" ? "You send" : "You give back", `${show(amount)} sealed ${move === "in" ? v.sym : "vault shares"}`], ["You get", `Sealed ${move === "in" ? "vault shares" : v.sym}, once your batch closes`], ["Who can read it", "Only you"], ["Side", "Conventional, it earns interest"]], note: "It needs three wallets and five minutes. You can take it back until the batch closes.", yes: "Fill it in", href: "/app/vault", fill: { act: move, coin: v.id, amount, hidden } };
      return { title: move === "in" ? `Put money in the ${v.name}` : `Take money out of the ${v.name}`, art: v.art, rows: [[move === "in" ? "You put in" : "You take out", `${show(amount)} test ${v.sym}`], ["Side", "Conventional, it earns interest"]], ...(!v.dollar && { note: `The price of ${v.sym} goes up and down. The vault doesn’t change that.` }), yes: "Fill it in", href: "/app/vault", fill: { act: move, coin: v.id, amount } };
    }
    case "both_sides": {
      const move = oneOf(a.move, ["in", "split", "out"] as const) ?? "in", amount = readAmount(a.amount), said = a.defi === undefined || a.defi === null || a.defi === "" ? NaN : Number(a.defi);
      const defi = Number.isFinite(said) ? snap(said) : null, to = fund ?? deployment.funds.find((f) => f.key === "money-market")!;
      const card = { art: "both" as const, yes: "Fill it in", href: "/app/both" };
      if (move === "out") return bothOpen() ? { ...card, title: "Take money out of both sides", rows: [["You choose", "A quarter, half, three quarters or all of it"], ["The vault part", "In your wallet at once"], ["The fund part", "When its trustee pays"]], fill: { act: "out" } } : { problem: `${BOTH_NAME} opens next. Until then, take money out of the vault and each fund on its own page.` };
      if (move === "split") {
        if (!bothOpen()) return { problem: `${BOTH_NAME} opens next. Until then, you can move money between the vault and a fund by hand.` };
        if (defi === null) return { problem: "What split would you like? Say it like 70/30, with the DeFi part first." };
        return { ...card, title: "Change your split", rows: [["New split", `${defi}% DeFi, ${100 - defi}% TradFi`], ["More in a fund", "One go"], ["More in the vault", "The fund’s trustee pays you first"]], fill: { act: "split", split: defi, ...(fund && { into: fund.key }) } };
      }
      if (!amount) return ASK_AMOUNT;
      const pct = defi ?? 60, cut = splitOf(parseAmount(amount)!, pct);
      if (!bothOpen()) return { problem: `${BOTH_NAME} opens next. Until then, do it in two steps: put ${round(cut.vault)} USDT in the Stablecoin Vault, then buy the ${to.name} with ${round(cut.fund)} USDT.` };
      return { ...card, title: "Put money on both sides", rows: [["You put in", `${show(amount)} test USDT`], ...(pct > 0 ? [[`DeFi, ${pct}%`, `${round(cut.vault)} USDT in the Stablecoin Vault`] as [string, string]] : []), ...(pct < 100 ? [[`TradFi, ${100 - pct}%`, `${round(cut.fund)} USDT in the ${to.name}`] as [string, string]] : [])], note: `${defi === null ? "You didn’t name a split, so this starts at 60/40. " : ""}You can still drag it before you confirm. A fund’s price can fall.`, fill: { act: "in", amount, split: pct, into: to.key } };
    }
    case "lend_or_borrow": {
      const move = oneOf(a.move, ["save", "take_out", "borrow", "repay"] as const), coin = oneOf(a.coin, ["USDC", "USDT"] as const), amount = readAmount(a.amount, 6);
      if (!move) return { problem: "Do you want to save, take out, borrow or repay?" };
      if (!amount) return ASK_AMOUNT;
      if (!coin) return { problem: "Which coin: USDC or USDT?" };
      const [title, label] = ({ save: ["Save and earn interest", "You save"], take_out: ["Take savings out", "You take out"], borrow: ["Borrow against your savings", "You borrow"], repay: ["Pay your loan back", "You repay"] } as const)[move];
      return { title, art: "lend", rows: [[label, `${show(amount)} ${coin}`], ["Where", "Venus, on BNB testnet"]], ...(move === "borrow" && { note: "You pay interest on a loan. If your savings fall too far, Venus can sell them to repay it." }), yes: "Fill it in", href: "/app/lend", fill: { act: move === "take_out" ? "out" : move, coin, amount } };
    }
    case "swap": {
      const from = oneOf(a.from, COIN_IDS), to = oneOf(a.to, COIN_IDS);
      if (!from || !to || from === to) return { problem: `Which two coins? I can swap ${COIN_IDS.join(", ")}.` };
      const amount = readAmount(a.amount, from === "USDC" ? 6 : 18);
      if (!amount) return ASK_AMOUNT;
      return { title: `Swap ${from} for ${to}`, art: "swap", rows: [["You pay", `${show(amount)} ${from}`], ["You get", `${to}, at the pool’s price`]], yes: "Fill it in", href: "/app/swap", fill: { coin: from, into: to, amount } };
    }
    case "multiply": {
      const amount = readAmount(a.amount, 6), times = [1.5, 2, 2.5, 3].find((t) => t === Number(a.times)) ?? 2;
      const coin = oneOf(a.coin, PLAYS) ?? "USDC";
      if (!amount) return ASK_AMOUNT;
      return { title: coin === "USDC" ? "Practise a loop" : `Buy ${coin} with a loan`, art: "loop", rows: [["Your money", `${show(amount)} USDC`], [coin === "USDC" ? "Total savings" : `Total ${coin}`, `${times} times that`], ["Where", "Venus, on BNB testnet"]], note: coin === "USDC" ? "A loop borrows to save more. It can earn less than plain saving, or lose money." : `You gain only if ${coin} rises. If it falls too far, Venus sells it to repay the loan.`, yes: "Fill it in", href: "/app/loop?side=conv", fill: { amount, times, coin } };
    }
    case "send_out": {
      const coin = oneOf(a.coin, SENDABLES) as Sendable | null, amount = coin && readAmount(a.amount, SENDABLE[coin].decimals), to = person();
      if (!coin) return { problem: `Which coin: ${SENDABLES.join(", ")}?` };
      if (!amount) return ASK_AMOUNT;
      if (!to) return NO_PERSON;
      return { title: `Send ${coin} out`, art: "send", rows: [["Amount", `${show(amount)} ${coin}`], ["To", short(to)], ["Who can see it", "Everyone. It’s a public payment"]], note: "It can’t be undone, so check the address.", yes: "Fill it in", href: "/app/money/send", fill: { coin, amount, who: to } };
    }
    case "show_around": {
      const s = SCREENS.find((x) => x.label === a.screen), l = s && lessonAt(s.href);
      return l ? { title: `Show me ${s.label}`, art: s.art, rows: [["You’ll see", "What it’s for, and where to press"], ["Steps", String(l.stops.length)]], yes: "Show me", guide: l.id }
        : { title: "Show me around", art: "more", rows: [["You’ll see", "Six screens, and where to press"], ["Takes", "About two minutes"]], yes: "Show me", guide: "all" };
    }
    case "sealed_money": {
      const move = oneOf(a.move, ["seal", "send", "unseal"] as const), amount = readAmount(a.amount, 6);
      if (!move || !kind) return { problem: "What should I seal: USDT, units of a fund, or vault shares?" };
      if (!ctx.sealedOn) return NOT_ON;
      if (noCoin) return USDC_NEXT;
      if (noShares) return move === "send" ? { problem: "Vault shares can’t be sent from here yet. Take the money out of the vault first, then send the USDT." } : VAULT_NEXT;
      if (!amount) return ASK_AMOUNT;
      const to = move === "send" ? person() : null;
      if (move === "send" && !to) return NO_PERSON;
      return { title: { seal: `Seal ${kindName}`, send: `Send sealed ${kindName}`, unseal: `Unseal ${kindName}` }[move], art: "sealed", rows: [["Amount", `${show(amount)} ${kindName}`], ...(to ? [["To", short(to)] as [string, string]] : []), ["Who can read it", move === "seal" ? "Only you" : move === "send" ? "You two" : "Everyone, once it’s unsealed"]], yes: "Fill it in", href: "/app/sealed", fill: { act: move, coin: kind, amount, ...(to && { who: to }) } };
    }
    case "make_certificate": {
      const amount = readAmount(a.at_least, 6), who = person();
      if (!kind) return { problem: "What should it count: sealed USDT, units of a fund, or vault shares?" };
      if (!ctx.sealedOn) return NOT_ON;
      if (noCoin) return USDC_NEXT;
      if (noShares) return VAULT_NEXT;
      if (!amount) return { problem: "At least how much should it prove? Tell me a number." };
      if (!who) return NO_PERSON;
      return { title: "Prove you hold enough", art: "certificate", rows: [["It proves", `At least ${show(amount)} ${dollar}`], ["Counted from", `Your sealed ${kindName}`], ["Who may read it", short(who)]], yes: "Fill it in", href: "/app/certificates", fill: { coin: kind, amount, who } };
    }
    case "give_access": {
      if (!ctx.sealedOn) return NOT_ON;
      return { title: "See who may read your amounts", art: "access", rows: [["Who can ask", "Only auditors Bulan accepts"], ["Who decides", "You, each time: Share or No"], ["It ends", "By itself, after a month at most"]], note: auditsOn() ? "Nobody can be given access from this chat. Your answer is a signature on the Access page." : "Auditors can’t ask yet. That part is built, and it opens next.", yes: "Open it", href: "/app/access" };
    }
    case "open_screen": {
      const s = SCREENS.find((x) => x.label === a.screen);
      return s ? { title: `Open ${s.label}`, art: s.art, rows: [["What it’s for", s.what]], yes: "Open it", href: s.href } : { problem: "I couldn’t find that screen." };
    }
    case "open_stock": {
      const s = STOCKS.find((x) => x.ticker === a.ticker);
      return s ? { title: `Open ${s.name}’s chart`, art: "stocks", rows: [["Ticker", s.ticker], ["You can", "Look, draw and ask. There’s no buying here yet"]], yes: "Open it", href: `/app/stocks?s=${s.ticker}` } : { problem: "I don’t have a chart for that one." };
    }
    case "change_settings": {
      const prefs: Partial<Prefs> = {}, rows: [string, string][] = [];
      const theme = oneOf(a.theme, ["light", "dark", "system"] as const), menu = oneOf(a.menu, ["open", "small"] as const), side = oneOf(a.show_first, ["all", "conventional", "shariah"] as const), slip = [0.5, 1, 3].find((x) => x === Number(a.swap_limit));
      if (theme) { prefs.theme = theme; rows.push(["Colours", { light: "Light", dark: "Dark", system: "Same as this device" }[theme]]); }
      if (menu) { prefs.menu = menu; rows.push(["Menu", menu === "small" ? "Icons only" : "Icons and names"]); }
      if (typeof a.cover_balances === "boolean") { prefs.hide = a.cover_balances; rows.push(["Balances on screen", a.cover_balances ? "Covered" : "Shown"]); }
      if (typeof a.less_movement === "boolean") { prefs.calm = a.less_movement; rows.push(["Animations", a.less_movement ? "Off" : "On"]); }
      if (side) { prefs.side = side === "conventional" ? "conv" : side; rows.push(["Show first", { all: "Everything", conventional: "Conventional", shariah: "Shariah" }[side]]); }
      if (slip) { prefs.slip = slip * 100; rows.push(["Swap price limit", `${slip}%`]); }
      return rows.length ? { title: rows.length > 1 ? "Change these settings" : "Change this setting", art: "settings", rows, yes: "Change it", prefs } : { problem: "What would you like to change? Colours, the menu, balances on screen or animations?" };
    }
    case "remember": {
      const fact = readFact(a.fact);
      return fact ? { title: "Remember this?", art: "access", rows: [["Note", fact]], yes: "Remember it", fact } : { problem: "I can keep one short, ordinary note. I never keep passwords, secret phrases, keys or identity numbers." };
    }
    case "forget_notes": return { title: "Forget my notes about you?", art: "access", rows: [["This deletes", "Everything you asked me to remember, on this device"]], yes: "Forget them", forget: true };
    default: return { problem: "I can’t prepare that one." };
  }
}
