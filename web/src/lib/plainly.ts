import { type Abi, type Address, decodeAbiParameters, decodeFunctionData, encodeDeployData, encodeFunctionData, formatUnits, getContractAddress, type Hex, maxUint256, parseAbi, zeroAddress } from "viem";
import { erc20Abi, mockUsdtAbi, oracleAbi, registryAbi, routerAbi, SHARE_DECIMALS, vaultAbi } from "./abi";
import { auditAbi, type Auditor, countryName, daysOf, REMARKS, toCode, WHY } from "./audit";
import { BOTH, BOTH_NAME, bothAbi, learnBoth } from "./both";
import { deployment } from "./deployment";
import { familyAbi } from "./family";
import { GOES, moonAbi } from "./moon";
import { DRAWERS, papersAbi } from "./papers";
import { shortAddr } from "./format";
import { ACL, aclAbi, deskAbi, isDesk, memoryAbi, noteSide, type PrivateSide, privateVaults, PUBLISHED, SEALED_DECIMALS, sealedAbi, vaultDeskAbi } from "./sealed";
import { bnbIn, coin3At, feeName, isBnb, MANAGER, managerAbi, myRange, pairOf, rangeOf, ROUTER3, router3Abi, shownPrice, stepOf, unpack } from "./pool3";
import { fmtPrice, isEvery } from "./range";
import { BUNDLER, bundlerAbi, PRICE_NAMES, showPrice, type Update } from "./prices";
import { between, HELPER, helperAbi } from "./ranges";
import { COINS, routerAbi as pancakeAbi, ROUTER, WBNB } from "./swap";
import { freeAbi, learnVaults, lendVaultAbi, PUBLISHED_VAULTS, sharePlaces, vaultAt, type VaultBook, VAULTS, wrapAbi } from "./vaults";
import { ONE_CLICK, oneClickAbi } from "./leverage";
import { keeperAbi, LOOP_HELPER } from "./loopKeep";
import { COMPTROLLER, comptrollerAbi, LOOP_COINS, LOOP_IDS, testTokenAbi, VENUS, VENUS_ASSETS, VENUS_DECIMALS, vTokenAbi } from "./venus";

/**
 * Turns a raw request into words, for the window where you approve it with the wallet inside Bulan.
 * It reads only the request itself, never what a page says about it, so a page can't dress one thing up as another.
 */
export type Plain = { action: string; place: string; lines: [string, string][]; warn?: string };
export type Typed = { domain?: { name?: string; chainId?: number | string | bigint; verifyingContract?: Address }; primaryType: string; message: Record<string, unknown>; types: Record<string, { name: string; type: string }[]> };

type Coin = { sym: string; decimals: number; /** For a sealed coin: how many decimals the plain one has, when that isn’t eighteen. */ plain?: number };
type Entry = { name: string; abi: Abi; coin?: Coin };
const low = (a: string) => a.toLowerCase();
const book = new Map<string, Entry>();
/** The first name wins, so nothing that's learned later can rename a contract we already know. */
const put = (a: Address, name: string, abi: Abi, coin?: Coin) => { if (a !== zeroAddress && !book.has(low(a))) book.set(low(a), { name, abi, coin }); };
const tokenAbi = [...erc20Abi, ...parseAbi(["function transfer(address to, uint256 amount) returns (bool)"])] as Abi;

VENUS_ASSETS.forEach((a) => {
  put(VENUS[a].vToken, `Venus ${a}`, vTokenAbi, { sym: `Venus ${a}`, decimals: 8 });
  put(VENUS[a].underlying, `Venus test ${a}`, [...tokenAbi, ...testTokenAbi], { sym: a, decimals: VENUS_DECIMALS });
});
put(COMPTROLLER, "Venus", comptrollerAbi);
put(ONE_CLICK, "Venus one-click", oneClickAbi as Abi);
put(ROUTER, "PancakeSwap", pancakeAbi);
put(MANAGER, "PancakeSwap price ranges", managerAbi as Abi);
put(ROUTER3, "PancakeSwap v3", router3Abi as Abi);
put(COINS.tBNB.address, "Wrapped test BNB", [...tokenAbi, ...wrapAbi], { sym: "tBNB", decimals: 18 });
put(COINS.BUSD.address, "Test BUSD", tokenAbi, { sym: "BUSD", decimals: 18 });
// After tBNB, which is the same coin as Venus's BNB and keeps its name.
LOOP_IDS.forEach((a) => {
  put(LOOP_COINS[a].vToken, `Venus ${a}`, vTokenAbi, { sym: `Venus ${a}`, decimals: 8 });
  put(LOOP_COINS[a].underlying, `Venus test ${a}`, a === "SOL" ? [...tokenAbi, ...freeAbi] : tokenAbi, { sym: a, decimals: 18 });
});
put(deployment.stable, "Test USDT", [...tokenAbi, ...mockUsdtAbi], { sym: "USDT", decimals: 18 });
put(deployment.registry, "Investor list", registryAbi);
put(deployment.vault, "Stablecoin Vault", [...tokenAbi, ...vaultAbi], { sym: "vault shares", decimals: SHARE_DECIMALS });
deployment.funds.forEach((f) => {
  put(f.router, f.name, routerAbi);
  put(f.share, `${f.name} units`, tokenAbi, { sym: "units", decimals: 18 });
  put(f.oracle, `${f.name} price`, oracleAbi);
});
put(BUNDLER, "Multicall3", bundlerAbi);
/** The vaults that lend on Venus. None of them has an owner, and shares only ever go back to coins for whoever holds them. */
export const knowVaults = (b: VaultBook) => { VAULTS.forEach((v) => { const a = b[v.id]; if (a) put(a, v.name, [...tokenAbi, ...lendVaultAbi], { sym: "vault shares", decimals: sharePlaces(v) }); }); learnVaults(b); };
knowVaults(PUBLISHED_VAULTS);
const AUDITORS = "Auditors’ book", MOON_SAVINGS = "Full-moon savings", FAMILY = "Family book", PAPERS = "Your sealed papers";
export function knowSide(side: PrivateSide | null) {
  noteSide(side);
  if (!side) return;
  put(side.money, "Sealed USDT", sealedAbi, { sym: "USDT", decimals: SEALED_DECIMALS });
  if (side.usdc) put(side.usdc.money, "Sealed USDC", sealedAbi, { sym: "USDC", decimals: SEALED_DECIMALS, plain: VENUS_DECIMALS });
  if (side.memory) put(side.memory, "Your assistant’s private copy", memoryAbi);
  for (const [k, f] of Object.entries(side.funds)) {
    const name = deployment.funds.find((x) => x.key === k)?.name ?? "Fund";
    put(f.units, `Sealed ${name} units`, sealedAbi, { sym: "units", decimals: SEALED_DECIMALS });
    put(f.buy, `${name} private orders`, deskAbi);
    put(f.exit, `${name} private withdrawals`, deskAbi);
  }
  for (const v of privateVaults(side)) {
    put(v.shares, `Sealed ${v.name} shares`, sealedAbi, { sym: "vault shares", decimals: SEALED_DECIMALS, plain: sharePlaces(VAULTS.find((x) => x.id === v.id)!) });
    put(v.desk, `${v.name} private orders`, vaultDeskAbi);
  }
  if (side.book) put(side.book, AUDITORS, auditAbi as Abi);
  if (side.papers) put(side.papers, PAPERS, papersAbi as Abi);
  if (side.moon) put(side.moon, MOON_SAVINGS, moonAbi as Abi);
  if (side.earlier) put(side.earlier, MOON_SAVINGS, moonAbi as Abi);
  if (side.family) put(side.family, FAMILY, familyAbi as Abi);
  put(ACL, "Zama’s access list", aclAbi);
}
/** The auditors we accept, by the name we accepted them under. Read from the book on the chain. */
let auditors: readonly Auditor[] = [];
export const knowAuditors = (list: readonly Auditor[]) => { auditors = list; };
/** The five drawers papers lie in, and whoever checks them. Both are read from the papers' own contract. */
let checkers: readonly string[] = [];
export const knowDrawers = (list: readonly Address[]) => list.forEach((a, i) => { if (DRAWERS[i]) put(a, DRAWERS[i].what, papersAbi as Abi); });
export const knowCheckers = (list: readonly Address[]) => { checkers = list.map(low); };
const auditorAt = (a: string) => auditors.find((x) => low(x.who) === low(a));
knowSide(PUBLISHED);
/** The helper that can move a price range. It's ours, but it has no owner and no way to send coins to anyone but you. */
export const knowHelper = (a: Address | null) => { if (a) put(a, "Range helper", helperAbi as Abi); };
knowHelper(HELPER);
/** The one that can make a loop smaller. Venus's permission is wide, but this contract has no way to borrow or to pay anyone else. */
export const knowLoopHelper = (a: Address | null) => { if (a) put(a, "Loop helper", keeperAbi as Abi); };
knowLoopHelper(LOOP_HELPER);
/** The one that splits a deposit between the vault and a fund. Whatever it buys goes to whoever sent the request, and nobody can change that. */
export const knowBoth = (a: Address | null) => { if (a) put(a, BOTH_NAME, bothAbi as Abi); learnBoth(a); };
knowBoth(BOTH);
const isLoopHelper = (a: Address) => nameOf(a) === "Loop helper";
/** A coin someone pasted. It gets a name here so amounts can be read, but never a clean bill of health. */
export const knowCoin = (a: Address) => { const c = coin3At(a); if (c && !c.known) put(a, `${c.sym}, a pasted coin`, tokenAbi, { sym: c.sym, decimals: c.decimals }); };
/** PancakeSwap makes a new contract for each pool, so the pool screen tells us which ones it found. */
export const knowPool = (a: Address, name: string) => put(a, name, tokenAbi, { sym: "pool shares", decimals: 18 });

export const isKnown = (a: string) => book.has(low(a));
export const nameOf = (a: string) => book.get(low(a))?.name ?? shortAddr(a);

/** Every plain coin on the list, and every contract on it that can take one. For the page that shows what may still act for you. */
const PULLS = /^(put|putIn|subscribe|deposit|mint|swapExactTokensForTokens|multicall|exactInputSingle|wrap|enterLeverageFromBorrow)$/;
const pulls = (e?: Entry) => !!e && e.abi.some((f) => f.type === "function" && PULLS.test(f.name) && f.inputs.length > 0);
export const spendersListed = (): Address[] => [...book].filter(([, e]) => pulls(e)).map(([a]) => a as Address);
export const coinsListed = (): Address[] => [...book].filter(([, e]) => e.coin && e.abi.some((f) => f.type === "function" && f.name === "allowance") && !/^(Sealed|Venus [A-Z]+$)/.test(e.name)).map(([a]) => a as Address);
export const amountOf = (coin: Address, n: bigint) => (n >= 2n ** 200n ? `any amount of ${coinAt(coin)?.sym ?? "this coin"}` : exact(n, coinAt(coin)));

/** Less than a millionth of a coin. A pool takes a hair less than you allowed, and that hair stays behind as a permission nobody could use. */
export const isDust = (coin: Address, n: bigint) => n < 10n ** BigInt(Math.max((coinAt(coin)?.decimals ?? 18) - 6, 0));

/** The Publish page joins two contracts right after making them, before either has a name here. */
const setupAbi = parseAbi(["function setExitDesk(address desk)"]) as Abi;
/** A contract's address follows from who made it and when, so this works out which ones came from this wallet. Nobody has to tell us. */
export const madeBy = (from: Address, sent: number) => new Set(Array.from({ length: Math.min(sent, 100) }, (_, i) => low(getContractAddress({ from, nonce: BigInt(sent - 1 - i) }))));
/** Never rounded. A figure with a very long tail is cut after six places, and the dots say there's more. */
const exact = (n: bigint, c?: Coin) => {
  const [int, frac = ""] = formatUnits(n, c?.decimals ?? 0).split("."), long = frac.length > 6 && (int !== "0" || /[1-9]/.test(frac.slice(0, 6)));
  return `${BigInt(int).toLocaleString("en-US")}${frac ? `.${long ? `${frac.slice(0, 6)}…` : frac}` : ""}${c ? ` ${c.sym}` : ""}`;
};
const coinAt = (a: string) => book.get(low(a))?.coin;
/** Who gets something is always shown in full, unless we know the name: a look-alike address matches the first and last few figures. */
const who = (a: string) => book.get(low(a))?.name ?? a;
/** The coin behind a Venus market. Undefined for a market that isn't on the list. */
const loopSide = (market: string): Coin | undefined => { const usd = VENUS_ASSETS.find((x) => low(VENUS[x].vToken) === low(market)), c = LOOP_IDS.find((x) => low(LOOP_COINS[x].vToken) === low(market)); return usd ? { sym: usd, decimals: VENUS_DECIMALS } : c ? { sym: c, decimals: 18 } : undefined; };
const listed = (...coins: (Coin | undefined)[]) => (coins.every(Boolean) ? undefined : "One of these coins isn’t on Bulan’s list.");
/** On the chain, a rate’s source has its pool’s long ID and the exact time. People need the name and the day. */
const source = (s: string) => { const m = /^(\w+) [0-9a-f-]{36} @ (\S+)$/.exec(s), at = m ? Date.parse(m[2]) : NaN; return m && at ? `${m[1]}, ${day(BigInt(Math.floor(at / 1000)))}` : s; };
const day = (s: bigint) => new Date(Number(s) * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export const WORDS: Record<string, string> = {
  approve: "Let a contract take coins", transfer: "Send coins", faucet: "Get free test USDT", allocateTo: "Get free test coins", selfCertify: "Confirm you may invest",
  put: "Put money on both sides", shift: "Move money from the vault into a fund", subscribe: "Buy fund units", requestRedeem: "Ask to withdraw", cancelRedemption: "Cancel a withdrawal", deposit: "Put money in", redeem: "Take money out", withdraw: "Take money out",
  mint: "Save", redeemUnderlying: "Take savings out", borrow: "Borrow", repayBorrow: "Pay back a loan", enterMarkets: "Let savings back a loan",
  swapExactTokensForTokens: "Swap", swapExactETHForTokens: "Swap", swapExactTokensForETH: "Swap", addLiquidity: "Add to a pool", addLiquidityETH: "Add to a pool", removeLiquidity: "Take out of a pool", removeLiquidityETH: "Take out of a pool",
  updateDelegate: "Let a contract act for you", enterLeverageFromBorrow: "Open a loop", enterSingleAssetLeverage: "Open a loop", exitLeverage: "Make your loop smaller, or close it", exitSingleAssetLeverage: "Make your loop smaller, or close it",
  wrap: "Seal money", unwrap: "Unseal money", finalizeUnwrap: "Finish unsealing", confidentialTransfer: "Send a sealed amount", confidentialTransferAndCall: "Send a sealed order", issueCertificate: "Make a certificate",
  setApprovalForAll: "Let a contract move your pool positions", watch: "Keep a range in range", stop: "Stop watching a range", move: "Move a range", moveMine: "Move your range", moveTo: "Move your range",
  delegateForUserDecryption: "Let someone read amounts", revokeDelegationForUserDecryption: "Stop someone reading amounts", dispatchBatch: "Close the batch", dispatchBatchCallback: "Open the total", claim: "Collect your part", giveBack: "Give a sealed order back", quit: "Take an order back", close: "Close the batch", finish: "Open one figure for the batch", takeBack: "Take an order back", save: "Save a private copy", forget: "Delete the private copy",
  submit: "Post a fund’s price", settleRedemption: "Pay a withdrawal", accrue: "Add interest to the vault", aggregate3: "Several things at once", multicall: "Several things at once",
  drop: "Stop accepting an auditor", ask: "Ask somebody to share", refuse: "Say no to an auditor",
};
const SEALED = "Sealed. Nobody can read it, not even this window";
type Say = { lines: [string, string][]; goes?: Address; warn?: string; /** When the request is a bundle, what the bundle does. */ action?: string };
const ODD = "We can’t tell what all of this does. Decline unless you’re sure.";
const NOT_OURS = "This wallet isn’t an auditor Bulan accepted. Decline this.";
/** Whoever checks papers may be shown papers, and never an amount. */
const checksThese = (to: Address, what: readonly Address[]) => checkers.includes(low(to)) && what.length > 0 && what.every((a) => DRAWERS.some((d) => d.what === nameOf(a)));
/** Zama's list can take several answers at once. We only make ones that share with one person, or that stop one person. */
function shares(datas: readonly Hex[], value: bigint): Say {
  const odd: Say = { action: "Several things at once", lines: [["How many", String(datas.length)]], warn: ODD };
  try {
    const all = datas.map((data) => decodeFunctionData({ abi: aclAbi, data })), fn = all[0]?.functionName, a = all.map((d) => d.args as readonly [Address, Address, bigint]), to = a[0]?.[0];
    if (!to || value !== 0n || !/^(delegate|revokeDelegation)ForUserDecryption$/.test(fn) || all.some((d, i) => d.functionName !== fn || low(a[i][0]) !== low(to) || a[i][2] !== a[0][2])) return odd;
    const known = auditorAt(to), what = a.map(([, coin]) => nameOf(coin)).join(", ");
    if (fn !== "delegateForUserDecryption") return { action: "Stop someone reading amounts", lines: [["Who stops reading", known?.name ?? shortAddr(to)], ["What", what]] };
    const checks = !known?.accepted && checksThese(to, a.map(([, x]) => x));
    if (checks) return { action: "Show your papers to the checker", lines: [["Who may look", `Bulan’s checker, ${to}`], ["What", what], ["Until", day(a[0][2])], ["They can move", "Nothing"]] };
    return { action: known ? "Share with an auditor" : "Let someone read amounts", lines: [["Who may read", known ? `${known.name}, ${to}` : to], ["What", what], ["Until", day(a[0][2])], ["They can move", "Nothing"]], warn: !known?.accepted ? NOT_OURS : a.some(([, coin]) => !book.has(low(coin))) ? "One of these contracts isn’t on Bulan’s list. Decline this." : undefined };
  } catch { return odd; }
}
/** What the auditors' book does. Nothing in it moves money or opens an amount. */
function bookSays(fn: string, a: readonly unknown[]): Say {
  const person = (i: number) => { const x = a[i] as Address, k = auditorAt(x); return k ? `${k.name}, ${x}` : x; };
  switch (fn) {
    case "applyFor": return { action: "Apply to be an auditor", lines: [["Country", countryName(toCode(a[0] as Hex))], ["Name", String(a[1])], ["Licence", String(a[2])], ["Everyone can see", "All of this, and how it ends"]] };
    case "remark": return { action: "Say what you think of an application", lines: [["Application", `Number ${a[0]}`], ["You say", REMARKS[a[1] as number] ?? "Something we don’t know"]] };
    case "decide": return { action: a[1] ? "Accept an auditor" : "Turn an application down", lines: [["Application", `Number ${a[0]}`], ["They may", a[1] ? "Ask people to share. Nothing opens until a person says yes" : "Do nothing. They can apply again"]] };
    case "takeBack": return { action: "Take your application back", lines: [["Application", `Number ${a[0]}`]] };
    case "drop": return { action: "Stop accepting an auditor", lines: [["Who", person(0)], ["What changes", "They can’t ask anybody any more"]] };
    case "ask": return { action: "Ask somebody to share", lines: [["Who you ask", a[0] as Address], ["What", (a[1] as Address[]).map(nameOf).join(", ")], ["Why", WHY[a[2] as number] ?? "Another reason"], ["You could read for", daysOf(a[3] as number)], ["They have", `${daysOf(a[4] as number)} to answer`]] };
    case "refuse": return { action: "Say no to an auditor", lines: [["Request", `Number ${a[0]}`], ["What they can read", "Nothing"]] };
    case "open": return { action: "Note that you’re looking", lines: [["Request", `Number ${a[0]}`], ["What they see", "That you opened it, and when"]] };
    case "close": return { action: "Finish an audit", lines: [["Request", `Number ${a[0]}`]] };
    default: return { lines: [], warn: ODD };
  }
}
const PAID_OUT = "Goes to your own wallet, as sealed USDT";
/** Where the interest goes from now on, in words. A place that isn't the sender's own wallet always gets a warning. */
const placeWords = (goes: number, to: Address): Say => {
  if (goes === GOES.stay) return { lines: [["The interest", "Stays in, and earns too"]] };
  return { lines: [["The interest", goes === GOES.wallet ? PAID_OUT : "Buys units of a fund"]], goes: to };
};
/** Full-moon savings. Only the person themself can take their savings out, and no request here can send them anywhere else. */
function moonSays(fn: string, a: readonly unknown[]): Say {
  const usdt: Coin = { sym: "USDT", decimals: 18 };
  switch (fn) {
    case "putIn": { const w = placeWords(a[1] as number, a[2] as Address); return { ...w, action: "Put money in your full-moon savings", lines: [["You put in", exact(a[0] as bigint, usdt)], ...w.lines] }; }
    case "choose": return { ...placeWords(a[0] as number, a[1] as Address), action: "Choose where your interest goes" };
    case "takeOut": return { action: "Take some savings out", lines: [["Amount", SEALED], ["You get", "Sealed vault shares, in your own wallet"]] };
    case "leave": return { action: "Take all your savings out", lines: [["You get", "All of it, as sealed vault shares in your own wallet"], ["Your moon", "Starts empty if you come back"]] };
    case "count": return { action: "Count people in for payday", lines: [["How many", String((a[0] as readonly Address[]).length)], ["What opens", "Nothing. Everything is worked out while it’s sealed"]] };
    case "close": return { action: "Close the counting", lines: [["What opens", "One total for each place, and nobody’s own"]] };
    case "settle": return { action: "Open one total and pay it out", lines: [["Payday", `Number ${a[0]}`], ["What opened", `${exact(a[2] as bigint, { sym: "vault shares", decimals: SEALED_DECIMALS })} in all`]] };
    case "pay": return { action: "Hand out a payday", lines: [["Payday", `Number ${a[0]}`], ["Who gets paid", (a[1] as readonly Address[]).map(shortAddr).join(", ")], ["Each amount", SEALED]] };
    case "sendFees": return { action: "Send Bulan’s part to its treasury", lines: [["Amount", SEALED]] };
    case "redirect": return { action: "Send your part of a payday to another wallet", lines: [["Payday", `Number ${a[0]}`], ["Goes to", a[1] as string]], warn: "Your part of this payday goes to this wallet, and it can’t be taken back. Only confirm if it’s yours." };
    default: return { lines: [], warn: ODD };
  }
}
/** The family book. It holds nothing. The one thing it can do is let the people somebody named collect, after the silence that person chose. */
function familySays(fn: string, a: readonly unknown[]): Say {
  const whose: [string, string] = ["Whose savings", String(a[0])];
  switch (fn) {
    case "name": { const parts = a[1] as readonly number[], last = a[4] as Address; return { action: parts.length ? "Name your family" : "Take your family plan away", lines: [["People", String(parts.length)], ...(parts.length ? [["Their parts", parts.map((p) => `${p / 100}%`).join(", ")], ["After", `${a[2]} quiet moons, and then some notice`], ["Interest for the bills", a[3] ? "Yes, after 3 quiet moons" : "No"]] as [string, string][] : []), ...(low(last) === low(zeroAddress) ? [] : [["If nobody comes", `${last}, after ${a[5]} quiet moons more`] as [string, string]])] }; }
    case "accept": return { action: "Say yes to being their family", lines: [whose, ["Everyone can see", "That your two wallets belong together"], ["What you get now", "Nothing. It only matters if they go quiet"]] };
    case "here": return { action: "Say you’re here", lines: [["What happens", "The clock starts again, and anything your family asked is off"]] };
    case "takeRest": return { action: "Take back what’s left", lines: [["You get", "The parts nobody collected, with no fee"]] };
    case "lookAfter": return { action: "Look after somebody’s interest", lines: [whose, ["You get", "Their interest at each payday, until they’re back"], ["Their savings", "Stay where they are"]] };
    case "ask": return { action: "Ask for somebody’s savings", lines: [whose, ["What happens", "They still get time to say they’re here"]] };
    case "collect": return { action: "Collect your part", lines: [whose, ["You get", "The part they named for you, sealed"]] };
    case "sendToLast": return { action: "Send what’s left to the last place", lines: [whose, ["Where it goes", "The place they chose themselves"]] };
    default: return { lines: [], warn: ODD };
  }
}
/** Sealed papers. Nobody but their owner can open them, and nothing here can pay anyone. */
function papersSay(fn: string, a: readonly unknown[]): Say {
  switch (fn) {
    case "put": return { action: "Put your sealed papers in", lines: [["What", "Name, birthday, country and number. All sealed on this device"], ["Who may be shown them", "Nobody, until you share a drawer"], ["Who you ask to check", a[5] as Address]] };
    case "empty": return { action: "Empty your drawers", lines: [["Your check", "Ends"]] };
    case "look": return { action: "Note that you’re looking", lines: [["Whose papers", a[0] as Address], ["What they see", "That you looked, and when. You can do it once"]] };
    case "confirm": return { action: "Mark somebody as checked", lines: [["Who", a[0] as Address], ["Until", day(BigInt(a[2] as number))], ["What’s written down", "The date, and nothing from their papers"]] };
    case "turnDown": return { action: "Turn somebody’s papers down", lines: [["Who", a[0] as Address]] };
    default: return { lines: [], warn: ODD };
  }
}
/** The coin at an address, for a pool. One that somebody pasted keeps its address beside its name, because anyone can copy a name. */
const poolCoin = (a: string): (Coin & { odd: boolean }) | undefined => { const c = coin3At(a); return c && { sym: c.known ? (isBnb(c) ? "test BNB" : c.sym) : `${c.sym} (${shortAddr(c.address)})`, decimals: c.decimals, odd: !c.known }; };
const ODD_COIN = "One of these coins isn’t on Bulan’s list. Anyone can copy a coin’s name, so check its address.";
/**
 * PancakeSwap bundles several small calls into one. Only the bundles this app makes are put into words. Anything else in there,
 * a call that's out of place, or a coin we know nothing about, and the whole thing gets a warning instead.
 */
function bundle(datas: readonly Hex[], value: bigint): Say {
  const odd: Say = { action: "Several things at once", lines: [["How many", String(datas.length)]], warn: ODD };
  let calls: { functionName: string; args?: readonly unknown[] }[];
  try { calls = datas.map((data) => decodeFunctionData({ abi: managerAbi, data })); } catch { return odd; }
  const names = calls.map((c) => c.functionName).join(" "), of = <T,>(fn: string) => calls.find((c) => c.functionName === fn)?.args as T | undefined;
  if (/^(createAndInitializePoolIfNecessary )?mint( refundETH)?$/.test(names)) {
    const [m] = of<readonly [{ token0: Address; token1: Address; fee: number; tickLower: number; tickUpper: number; amount0Desired: bigint; amount1Desired: bigint; recipient: Address }]>("mint")!, open = of<readonly [Address, Address, number, bigint]>("createAndInitializePoolIfNecessary");
    const x = coin3At(m.token0), y = coin3At(m.token1);
    if (!x || !y || BigInt(m.token0) >= BigInt(m.token1) || !stepOf(m.fee) || (open && (low(open[0]) !== low(m.token0) || low(open[1]) !== low(m.token1) || open[2] !== m.fee)) || (value > 0n && !names.endsWith("refundETH"))) return odd;
    const p = pairOf(x, y, m.fee), put = unpack(p, [m.amount0Desired, m.amount1Desired]), r = rangeOf(p, m.tickLower, m.tickUpper), ca = poolCoin(p.a.address)!, cb = poolCoin(p.b.address)!;
    return {
      action: "Add to a pool", goes: m.recipient,
      lines: [
        ["You put in up to", [put.a > 0n && exact(put.a, ca), put.b > 0n && exact(put.b, cb)].filter(Boolean).join(" and ")],
        [`Earns while one ${p.a.sym} costs`, isEvery(r) ? "Any price" : `${fmtPrice(r.lo)} to ${fmtPrice(r.hi)} ${p.b.sym}`],
        ["Fee on each trade", feeName(m.fee)],
        ...(open ? [["Opens the pool at", `${fmtPrice(shownPrice(p, open[3]))} ${p.b.sym} for one ${p.a.sym}`] as [string, string]] : []),
      ],
      warn: bnbIn(p, put) !== value ? "The BNB it sends isn’t the amount it says." : ca.odd || cb.odd ? ODD_COIN : undefined,
    };
  }
  if (/^increaseLiquidity( refundETH)?$/.test(names)) {
    const [m] = of<readonly [{ tokenId: bigint; amount0Desired: bigint; amount1Desired: bigint }]>("increaseLiquidity")!, p = myRange(m.tokenId), at: [string, string] = ["Position", `Number ${m.tokenId}`];
    if (value > 0n && !names.endsWith("refundETH")) return odd;
    if (!p) return { action: "Add to a position", lines: [at], warn: "We can’t see this position in your wallet, so you may not get this back. Decline unless you’re sure." };
    const put = unpack(p, [m.amount0Desired, m.amount1Desired]), ca = poolCoin(p.a.address)!, cb = poolCoin(p.b.address)!;
    return { action: "Add to your range", lines: [["You put in up to", [put.a > 0n && exact(put.a, ca), put.b > 0n && exact(put.b, cb)].filter(Boolean).join(" and ")], at], warn: bnbIn(p, put) !== value ? "The BNB it sends isn’t the amount it says." : ca.odd || cb.odd ? ODD_COIN : undefined };
  }
  const all = /^decreaseLiquidity collect( unwrapWETH9 sweepToken)? burn$/.test(names), out = all || /^decreaseLiquidity collect( unwrapWETH9 sweepToken)?$/.test(names);
  if (out || /^collect( unwrapWETH9 sweepToken)?$/.test(names)) {
    const wrapped = of<readonly [bigint, Address]>("unwrapWETH9"), swept = of<readonly [Address, bigint, Address]>("sweepToken"), [c] = of<readonly [{ tokenId: bigint; recipient: Address }]>("collect")!;
    const same = !out || (of<readonly [{ tokenId: bigint }]>("decreaseLiquidity")![0].tokenId === c.tokenId && (!all || of<readonly [bigint]>("burn")![0] === c.tokenId));
    if (!same || value > 0n) return odd;
    const head: [string, string] = ["Position", `Number ${c.tokenId}`], action = all ? "Take everything out of a pool" : out ? "Take some out of a pool" : "Collect your fees";
    if (!wrapped || !swept) return c.recipient === zeroAddress ? odd : { action, goes: c.recipient, lines: [head, ["You get", out ? "Both coins, and your fees" : "All the fees it has earned so far"]] };
    const coin = poolCoin(swept[0]);
    if (low(wrapped[1]) !== low(swept[2]) || !coin || c.recipient !== zeroAddress) return odd;
    return { action, goes: wrapped[1], lines: [head, out ? ["You get at least", `${exact(wrapped[0], { sym: "test BNB", decimals: 18 })} and ${exact(swept[1], coin)}, plus your fees`] : ["You get", "All the fees it has earned so far"]], warn: coin.odd ? ODD_COIN : undefined };
  }
  return odd;
}
type Trade = { tokenIn: Address; tokenOut: Address; fee: number; recipient: Address; amountIn: bigint; amountOutMinimum: bigint };
const traded = (t: Trade, goes: Address): Say => { const x = poolCoin(t.tokenIn), y = poolCoin(t.tokenOut); return { action: "Trade through a pool", lines: [["You give", exact(t.amountIn, x)], ["You get at least", exact(t.amountOutMinimum, y)]], goes, warn: !x || !y || x.odd || y.odd ? ODD_COIN : undefined }; };
/** A trade that ends in plain BNB is two small calls: swap, then unwrap. Nothing else is put into words. */
function routerBundle(datas: readonly Hex[]): Say {
  try {
    const [one, two, more] = datas.map((data) => decodeFunctionData({ abi: router3Abi, data }));
    if (!more && one.functionName === "exactInputSingle" && two?.functionName === "unwrapWETH9") {
      const t = one.args[0] as Trade, [least, to] = two.args as readonly [bigint, Address];
      if (t.recipient === zeroAddress && least === t.amountOutMinimum && coin3At(t.tokenOut) && isBnb(coin3At(t.tokenOut)!)) return traded(t, to);
    }
  } catch { /* something else */ }
  return { action: "Several things at once", lines: [["How many", String(datas.length)]], warn: ODD };
}
type Carried = readonly { target: Address; allowFailure: boolean; callData: Hex }[];
/** One batch at one of our private desks: opened, handed out, or both. Null when there's anything else in there. */
function batchBundle(calls: Carried, value: bigint): Say | null {
  const desk = calls[0]?.target;
  if (!desk || value !== 0n || !isDesk(desk) || !calls.every((c) => low(c.target) === low(desk))) return null;
  try {
    const all = calls.map((c) => decodeFunctionData({ abi: book.get(low(desk))!.abi, data: c.callData })), ids = new Set(all.map((d) => String((d.args as readonly unknown[])[0])));
    const opens = all.filter((d) => d.functionName === "finish" || d.functionName === "dispatchBatchCallback"), pays = all.filter((d) => d.functionName === "claim" || d.functionName === "giveBack");
    if (ids.size !== 1 || opens.length > 1 || opens.length + pays.length !== all.length || !pays.length) return null;
    const opened = opens[0] && figures(opens[0].functionName, opens[0].args as readonly unknown[], desk, 0n).lines.find(([k]) => k === "What opened"), who = pays.map((d) => shortAddr((d.args as readonly [bigint, Address])[1]));
    return { action: opens.length ? "Open one figure, and hand out the batch" : "Hand out a batch", lines: [["Desk", nameOf(desk)], ["Batch", [...ids][0]], ...(opened ? [opened] : []), [`Who gets paid (${who.length})`, who.join(", ")], ["Each amount", SEALED]] };
  } catch { return null; }
}
/** One payday's total, opened and paid out in one transaction. */
function moonBundle(calls: Carried, value: bigint): Say | null {
  const at = calls[0]?.target;
  if (!at || value !== 0n || nameOf(at) !== MOON_SAVINGS || !calls.every((c) => low(c.target) === low(at))) return null;
  try {
    const all = calls.map((c) => decodeFunctionData({ abi: moonAbi, data: c.callData })), first = all[0], pays = all.slice(1), ids = new Set(all.map((d) => String((d.args as readonly unknown[])[0])));
    if (first.functionName !== "settle" || ids.size !== 1 || pays.some((d) => d.functionName !== "pay")) return null;
    const who = pays.flatMap((d) => (d.args as readonly [number, readonly Address[]])[1]).map(shortAddr), [payday, opened] = moonSays("settle", first.args as readonly unknown[]).lines;
    return { action: "Open one total and pay it out", lines: [payday, opened, ...(who.length ? [[`Who gets paid (${who.length})`, who.join(", ")] as [string, string]] : []), ["Each amount", SEALED]] };
  } catch { return null; }
}
/** Several unit prices carried in one transaction. If there's anything else in there, the whole thing gets a warning instead. */
function priceBundle(calls: Carried, value: bigint): Say {
  const lines = calls.map((c): [string, string] | null => {
    const fund = deployment.funds.find((f) => low(f.oracle) === low(c.target));
    try { const d = decodeFunctionData({ abi: oracleAbi, data: c.callData }); return fund && !c.allowFailure && d.functionName === "submit" ? [fund.name, showPrice((d.args as readonly [Update, Hex])[0].nav)] : null; } catch { return null; }
  });
  return lines.length && value === 0n && lines.every((l) => l !== null) ? { action: `Post ${lines.length} unit prices`, lines } : { action: "Several things at once", lines: [["How many", String(calls.length)]], warn: ODD };
}
/** What the helper may do with a position, in the words of its own limits. */
const helperSays = (fn: string, a: readonly unknown[]): Say => {
  const id: [string, string] = ["Position", `Number ${a[0]}`];
  if (fn === "watch") return { lines: [id, ["It may", "Move the range when the price leaves it"], ["Until", day(BigInt(a[1] as number))], ["At most once in", `${Math.round((a[2] as number) / 3600)} hours`], ["One move may cost up to", `${(a[3] as number) / 100}%`]] };
  if (fn === "moveMine") return { lines: [id, ["What happens", "Out, half swapped, and back in around today’s price"], ["It may cost up to", `${(a[1] as number) / 100}%`]] };
  if (fn === "moveTo") {
    const p = myRange(a[0] as bigint);
    return { lines: [id, ["What happens", "Out, swapped only as needed, and back in at new prices"], ...(p ? [["New prices", between(rangeOf(p, a[1] as number, a[2] as number), p.b.sym)] as [string, string]] : []), ["It may cost up to", `${(a[3] as number) / 100}%`]] };
  }
  return { lines: [id] };
};
const loopHelperSays = (fn: string, a: readonly unknown[]): Say => {
  if (fn !== "watch") return { action: "Turn off auto-rebalance", lines: [["What stops", "It won’t touch your loop any more"]] };
  const [coin, loan] = [loopSide(a[0] as Address), loopSide(a[1] as Address)], far = (i: number) => `${(a[i] as number) / 100}%`;
  return { action: "Turn on auto-rebalance", lines: [["It may sell", coin?.sym ?? "A coin we don’t know"], ["Only to pay back", `Your ${loan?.sym ?? "unknown"} loan`], ["It starts when a sale is", `A ${far(3)} fall away`], ["It stops when a sale is", `A ${far(4)} fall away`], ["One sale may lose up to", far(5)], ["Until", day(BigInt(a[2] as number))]], warn: listed(coin, loan) };
};
/** What each action's own figures mean. `goes` is where the money or units end up, when the request can choose. */
function figures(fn: string, a: readonly unknown[], to: Address, value: bigint): Say {
  const n = (i: number) => a[i] as bigint, at = (i: number) => a[i] as Address, usdt: Coin = { sym: "USDT", decimals: 18 }, units: Coin = { sym: "units", decimals: 18 }, bnb: Coin = { sym: "test BNB", decimals: 18 };
  const mine = coinAt(to), under = VENUS_ASSETS.find((x) => low(VENUS[x].vToken) === low(to)), save: Coin = { sym: under ?? "", decimals: VENUS_DECIMALS };
  const vault = vaultAt(to), kept: Coin = vault ? { sym: vault.sym, decimals: vault.places } : usdt;
  const path = (i: number) => { const p = a[i] as Address[]; return [coinAt(p[0]), coinAt(p[p.length - 1])] as const; };
  if (nameOf(to) === AUDITORS) return bookSays(fn, a);
  if (nameOf(to) === MOON_SAVINGS) return moonSays(fn, a);
  if (nameOf(to) === FAMILY) return familySays(fn, a);
  if (nameOf(to) === PAPERS) return papersSay(fn, a);
  switch (fn) {
    case "approve": if (low(to) === low(MANAGER)) return { action: "Let a contract move one position", lines: [["Contract", who(at(0))], ["Position", `Number ${n(1)}`]], warn: nameOf(at(0)) === "Range helper" ? undefined : "This would let a contract that isn’t on Bulan’s list take this position." };
      return { lines: [["Contract", who(at(0))], ["Up to", n(1) === maxUint256 ? "No limit" : exact(n(1), mine)]], warn: n(1) === maxUint256 ? "There’s no limit on this one. Bulan always asks for an exact amount." : !book.has(low(at(0))) ? "This would let a contract that isn’t on Bulan’s list take your coins." : pulls(book.get(low(at(0)))) ? undefined : "This contract never needs your coins. Decline it." };
    case "transfer": return { lines: [["Amount", exact(n(1), mine)]], goes: at(0) };
    case "allocateTo": return { lines: [["Amount", exact(n(1), mine)]], goes: at(0) };
    case "subscribe": return { lines: [["You pay", exact(n(0), usdt)], ["You get at least", exact(n(1), units)]] };
    case "put": case "shift": {
      const from = fn === "shift", fund = deployment.funds.find((f) => low(f.router) === low(at(from ? 1 : 2))), sides = from || n(3) > 0n, shares: Coin = { sym: "vault shares", decimals: SHARE_DECIMALS };
      return {
        action: from ? undefined : n(3) === 0n ? "Put money in the vault" : n(0) === 0n ? "Buy fund units" : undefined,
        lines: [
          ...(from ? [["You give back", exact(n(0), shares)] as [string, string]] : n(0) > 0n ? [["Into the vault", exact(n(0), usdt)] as [string, string]] : []),
          ...(sides ? [[from ? "It buys" : `Into the ${fund?.name ?? "fund"}`, from ? (fund?.name ?? who(at(1))) : exact(n(3), usdt)] as [string, string]] : []),
          ["You get at least", [!from && n(0) > 0n && exact(n(1), shares), sides && exact(n(from ? 2 : 4), units)].filter(Boolean).join(" and ")],
        ],
        warn: sides && !fund ? "This fund isn’t on Bulan’s list." : undefined,
      };
    }
    case "requestRedeem": return { lines: [["You give back", exact(n(0), units)]] };
    // Wrapped BNB has a deposit and a withdraw of its own. They only change BNB from one form to the other, in your own wallet.
    case "deposit": return low(to) === low(WBNB) ? { action: "Wrap BNB", lines: [["You wrap", exact(value, bnb)], ["You get", "As much wrapped BNB, in your wallet"]] } : { lines: [["You put in", exact(n(0), kept)]], goes: at(1) };
    case "withdraw": return low(to) === low(WBNB) ? { action: "Unwrap BNB", lines: [["You unwrap", exact(n(0), bnb)], ["You get", "As much plain BNB, in your wallet"]] } : { lines: [["You take out", exact(n(0), kept)]], goes: at(1) };
    case "faucet": return a.length ? { action: "Get free test coins", lines: [["Amount", exact(n(0), mine)]] } : { lines: [] };
    case "redeem": return under ? { lines: [["You give back", `${exact(n(0), mine)} savings`]] } : { lines: [["You give back", exact(n(0), mine)]], goes: at(1) };
    case "mint": if (!under) return { lines: [], warn: ODD }; return { lines: [["You save", exact(n(0), save)]] };
    case "redeemUnderlying": return { lines: [["You take out", exact(n(0), save)]] };
    case "borrow": return { lines: [["You borrow", exact(n(0), save)]] };
    case "repayBorrow": return { lines: [["You pay back", n(0) === maxUint256 ? "All of it" : exact(n(0), save)]] };
    case "swapExactTokensForTokens": case "swapExactTokensForETH": { const [x, y] = path(2); return { lines: [["You give", exact(n(0), x)], ["You get at least", exact(n(1), y)]], goes: at(3), warn: listed(x, y) }; }
    case "swapExactETHForTokens": { const [, y] = path(1); return { lines: [["You give", exact(value, bnb)], ["You get at least", exact(n(0), y)]], goes: at(2), warn: listed(y) }; }
    case "addLiquidity": return { lines: [["You put in up to", `${exact(n(2), coinAt(at(0)))} and ${exact(n(3), coinAt(at(1)))}`]], goes: at(6), warn: listed(coinAt(at(0)), coinAt(at(1))) };
    case "addLiquidityETH": return { lines: [["You put in up to", `${exact(n(1), coinAt(at(0)))} and ${exact(value, bnb)}`]], goes: at(4), warn: listed(coinAt(at(0))) };
    case "removeLiquidity": return { lines: [["You get at least", `${exact(n(3), coinAt(at(0)))} and ${exact(n(4), coinAt(at(1)))}`]], goes: at(5), warn: listed(coinAt(at(0)), coinAt(at(1))) };
    case "removeLiquidityETH": return { lines: [["You get at least", `${exact(n(2), coinAt(at(0)))} and ${exact(n(3), bnb)}`]], goes: at(4), warn: listed(coinAt(at(0))) };
    case "multicall": return low(to) === low(ACL) ? shares(a[0] as readonly Hex[], value) : low(to) === low(ROUTER3) ? routerBundle(a[0] as readonly Hex[]) : bundle(a[0] as readonly Hex[], value);
    case "setApprovalForAll": {
      const ours = nameOf(at(0)) === "Range helper";
      return { action: a[1] ? undefined : "Take back a permission", lines: [["Contract", who(at(0))], ["It may", a[1] ? "Move the positions you put under its watch" : "Do nothing with your positions any more"]], warn: a[1] && !ours ? "This would let a contract that isn’t on Bulan’s list take all your pool positions." : undefined };
    }
    case "watch": case "stop": case "move": case "moveMine": case "moveTo": return isLoopHelper(to) ? loopHelperSays(fn, a) : helperSays(fn, a);
    case "exactInputSingle": { const t = a[0] as Trade; return traded(t, t.recipient); }
    case "updateDelegate": return { action: a[1] ? undefined : "Take back a permission", lines: [["Contract", who(at(0))], ["It may", !a[1] ? "Do nothing for you any more" : isLoopHelper(at(0)) ? "Take out what you saved, only to pay back your loan" : "Borrow, repay and take out for you on Venus"]], warn: a[1] && low(at(0)) !== low(ONE_CLICK) && !isLoopHelper(at(0)) ? "This would let a contract that isn’t on Bulan’s list borrow in your name." : undefined };
    case "enterLeverageFromBorrow": { const c = loopSide(at(0)), l = loopSide(at(1)); return { action: n(2) === 0n ? "Make your loop bigger" : undefined, lines: [...(n(2) > 0n ? [["You put in", exact(n(2), l)] as [string, string]] : []), ["Venus lends you", exact(n(3), l)], ["It buys and saves at least", exact(n(4), c)]], warn: listed(c, l) }; }
    case "enterSingleAssetLeverage": { const c = loopSide(at(0)); return { action: n(1) === 0n ? "Make your loop bigger" : undefined, lines: [...(n(1) > 0n ? [["You put in", exact(n(1), c)] as [string, string]] : []), ["Venus lends you", exact(n(2), c)], ["It saves", exact(n(1) + n(2), c)]], warn: listed(c) }; }
    case "exitLeverage": { const c = loopSide(at(0)), l = loopSide(at(2)); return { lines: [["It sells", exact(n(1), c)], ["For at least", exact(n(4), l)], ["It repays up to", exact(n(3), l)], ["What’s left", "Comes to your wallet"]], warn: listed(c, l) }; }
    case "exitSingleAssetLeverage": { const c = loopSide(at(0)); return { lines: [["It repays up to", exact(n(1), c)], ["Paid from", "Your own savings on Venus"]], warn: listed(c) }; }
    case "submit": { const u = a[0] as Update; return { lines: [["One unit costs", exact(u.nav, usdt)], ["Dated", day(u.asOf)]] }; }
    case "settleRedemption": return { lines: [["You pay", "Today’s price for the units they gave back"], ["Never more than", "The amount you allowed before this"]] };
    case "accrue": return { lines: [["You pay in", exact(n(0), usdt)], ["The rate it notes", `${Number(n(1)) / 100}% a year`], ["From", source(String(a[2]))]] };
    case "aggregate3": return batchBundle(a[0] as Carried, value) ?? moonBundle(a[0] as Carried, value) ?? priceBundle(a[0] as Carried, value);
    case "wrap": return { lines: [["You seal", exact(n(1), { sym: mine?.sym ?? "", decimals: mine?.plain ?? 18 })]], goes: at(0) };
    case "unwrap": return { lines: [["Amount", SEALED]], goes: at(1) };
    case "finalizeUnwrap": return { lines: [["Amount", exact(n(1), mine)]] };
    case "confidentialTransferAndCall": if (nameOf(at(0)) === MOON_SAVINGS) { let w: Say = { lines: [] }; try { if (a[3] !== "0x") { const [goes, wallet] = decodeAbiParameters([{ type: "uint8" }, { type: "address" }], a[3] as Hex); w = placeWords(goes, wallet); } } catch { return { lines: [["To", MOON_SAVINGS]], warn: ODD }; } return { ...w, action: "Move sealed shares into your full-moon savings", lines: [["Amount", SEALED], ...w.lines] }; }
    // falls through
    case "confidentialTransfer": return { lines: [["To", who(at(0))], ["Amount", SEALED]], warn: fn === "confidentialTransferAndCall" && !book.has(low(at(0))) ? "This sends a sealed amount to a contract that isn’t on Bulan’s list." : undefined };
    case "issueCertificate": return { lines: [["Who may read the answer", who(at(0))], ["The figure", SEALED]] };
    case "delegateForUserDecryption": return shares([encodeFunctionData({ abi: aclAbi, functionName: fn, args: [at(0), at(1), n(2)] })], value);
    case "revokeDelegationForUserDecryption": return { lines: [["Who stops reading", shortAddr(at(0))], ["What", nameOf(at(1))]] };
    case "claim": case "giveBack": return { lines: [["For", shortAddr(at(1))]] };
    case "dispatchBatchCallback": return { lines: [["Batch", String(n(0))], ["What opened", `${exact(n(1), { sym: /withdrawals/.test(nameOf(to)) ? "units" : "USDT", decimals: SEALED_DECIMALS })} in all`]] };
    // What the vault's desk opens: how much more went in than out, or the other way round.
    case "finish": return { lines: [["Batch", String(n(0))], ["What opened", n(1) > 0n ? `${exact(n(1), { sym: /^USDC/.test(nameOf(to)) ? "USDC" : "USDT", decimals: SEALED_DECIMALS })} more going in` : n(3) > 0n ? `${exact(n(3), { sym: "vault shares", decimals: SEALED_DECIMALS })} more coming out` : "Nothing. Everyone takes their own back"]] };
    // Everything this app does has words of its own. Whatever else a contract can do, we don’t ask for, so say so.
    default: return { lines: [], warn: WORDS[fn] ? undefined : ODD };
  }
}

export function plainCall(tx: { from: Address; to?: Address | null; data?: Hex; value?: bigint }, mine: ReadonlySet<string> = new Set()): Plain {
  const value = tx.value ?? 0n, data = tx.data ?? "0x", bnb = exact(value, { sym: "test BNB", decimals: 18 });
  if (!tx.to) return { action: "Publish a contract", place: "BNB testnet", lines: [["Size", `${Math.round((data.length - 2) / 2048)} KB of code`], ...(value > 0n ? [["Also sends", bnb] as [string, string]] : [])] };
  const known = book.get(low(tx.to)), sends: [string, string][] = value > 0n ? [["Also sends", bnb]] : [];
  if (!known && mine.has(low(tx.to))) {
    const own = (a: string) => (mine.has(low(a)) ? `Your contract, ${shortAddr(a)}` : nameOf(a));
    try {
      const desk = (decodeFunctionData({ abi: setupAbi, data }).args as readonly [Address])[0];
      return { action: "Join two of your contracts", place: own(tx.to), lines: [["Joined to", own(desk)], ...sends], warn: mine.has(low(desk)) ? undefined : "The second contract isn’t one you published." };
    } catch { /* something else: it's read like any other request */ }
  }
  if (data === "0x") return { action: "Send test BNB", place: nameOf(tx.to), lines: [["Amount", bnb], ["To", tx.to]] };
  let read: { functionName: string; args?: readonly unknown[] } | undefined;
  try { read = decodeFunctionData({ abi: known?.abi ?? tokenAbi, data }); } catch { /* not something we know */ }
  const stranger = known ? undefined : "This contract isn’t on Bulan’s list. Decline unless you know exactly what it is.";
  if (!read) return { action: "Something we can’t read", place: nameOf(tx.to), lines: [["Contract", tx.to], ...sends], warn: stranger ?? "We can’t tell what this does. Decline unless you’re sure." };
  const f = figures(read.functionName, read.args ?? [], tx.to, value), away = f.goes && low(f.goes) !== low(tx.from);
  const inside = /^(swapExactETH|addLiquidityETH)/.test(read.functionName) || (!!f.action && !f.warn);
  return {
    action: f.action ?? WORDS[read.functionName] ?? read.functionName,
    place: nameOf(tx.to),
    lines: [...(known ? [] : [["Contract", tx.to] as [string, string]]), ...(away ? f.lines.map(([k, v]): [string, string] => [k, v === PAID_OUT ? "Goes to another wallet, as sealed USDT" : v]) : f.lines), ...(away ? [["Goes to", f.goes!] as [string, string]] : []), ...(inside ? [] : sends)],
    warn: stranger ?? (away ? "This goes to another wallet, not to yours." : undefined) ?? f.warn ?? (coin3At(tx.to)?.known === false ? ODD_COIN : undefined),
  };
}

/** What one step will do, for the window you check before any wallet opens. `known` means the contract is one Bulan ships with. */
export type Does = Plain & { known: boolean };
type Made = { address: Address; abi: Abi; functionName: string; args?: readonly unknown[]; value?: bigint } | { abi: Abi; bytecode: Hex; args: readonly unknown[] } | { to: Address; value: bigint };
/**
 * Turns the call back into the raw request a wallet would get, then reads that. Undefined when it can't be read, so nothing is ever guessed.
 * `sent` is how many transactions this wallet has made, which tells us the contracts it published itself.
 */
export function doesWhat(from: Address, made: unknown, sent = 0): Does | undefined {
  const call = made as Made;
  try {
    if ("bytecode" in call) return { ...plainCall({ from, data: encodeDeployData(call) }), known: false };
    if (!("functionName" in call)) return { ...plainCall({ from, to: call.to, value: call.value }), known: false };
    const known = isKnown(call.address);
    return { ...plainCall({ from, to: call.address, data: encodeFunctionData(call), value: call.value }, known ? undefined : madeBy(from, sent)), known };
  } catch { return undefined; }
}

/** The two kinds of message this wallet signs: Zama's permission to read your own sealed amounts, and a fund's unit price from its manager. Null for anything else, which is refused. */
export function plainTyped(d: Typed): Plain | null {
  if (d.domain && PRICE_NAMES.includes(d.domain.name ?? "") && d.primaryType === "NavUpdate") {
    const fund = deployment.funds.find((f) => low(f.oracle) === low(d.domain?.verifyingContract ?? "")), m = d.message as { nav: string | bigint; asOf: string | bigint };
    return fund && Number(d.domain.chainId) === deployment.chainId ? { action: "Sign a fund’s unit price", place: fund.name, lines: [["One unit costs", exact(BigInt(m.nav), { sym: "USDT", decimals: 18 })], ["Dated", day(BigInt(m.asOf))]] } : null;
  }
  if (d.domain?.name !== "Decryption" || !/^(Delegated)?UserDecryptRequestVerification$/.test(d.primaryType)) return null;
  const m = d.message as { contractAddresses?: string[]; durationDays?: string | number | bigint; delegatorAddress?: string }, list = m.contractAddresses ?? [];
  const names = [...new Set(list.map(nameOf))], days = Number(m.durationDays ?? 0);
  return {
    action: m.delegatorAddress ? "Read amounts someone shared with you" : "Read your own sealed amounts",
    place: "Zama",
    lines: [["What", names.length > 3 ? `Balances and orders in ${names.length} sealed contracts` : names.join(", ")], ...(m.delegatorAddress ? [["Shared by", shortAddr(m.delegatorAddress)] as [string, string]] : []), ["For", `${days} ${days === 1 ? "day" : "days"}, in this browser only`]],
    warn: list.some((a) => !book.has(low(a))) ? "Some of these contracts aren’t on Bulan’s list." : undefined,
  };
}
