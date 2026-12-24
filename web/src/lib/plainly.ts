import { type Abi, type Address, decodeFunctionData, formatUnits, getContractAddress, type Hex, maxUint256, parseAbi, zeroAddress } from "viem";
import { erc20Abi, mockUsdtAbi, registryAbi, routerAbi, SHARE_DECIMALS, vaultAbi } from "./abi";
import { deployment } from "./deployment";
import { shortAddr } from "./format";
import { ACL, aclAbi, deskAbi, memoryAbi, type PrivateSide, PUBLISHED, SEALED_DECIMALS, sealedAbi } from "./sealed";
import { COINS, routerAbi as pancakeAbi, ROUTER } from "./swap";
import { COMPTROLLER, comptrollerAbi, testTokenAbi, VENUS, VENUS_ASSETS, VENUS_DECIMALS, vTokenAbi } from "./venus";

/**
 * Turns a raw request into words, for the window where you approve it with the wallet inside Bulan.
 * It reads only the request itself, never what a page says about it, so a page can't dress one thing up as another.
 */
export type Plain = { action: string; place: string; lines: [string, string][]; warn?: string };
export type Typed = { domain?: { name?: string; chainId?: number | string | bigint; verifyingContract?: Address }; primaryType: string; message: Record<string, unknown>; types: Record<string, { name: string; type: string }[]> };

type Coin = { sym: string; decimals: number };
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
put(ROUTER, "PancakeSwap", pancakeAbi);
put(COINS.tBNB.address, "Wrapped test BNB", tokenAbi, { sym: "tBNB", decimals: 18 });
put(COINS.BUSD.address, "Test BUSD", tokenAbi, { sym: "BUSD", decimals: 18 });
put(deployment.stable, "Test USDT", [...tokenAbi, ...mockUsdtAbi], { sym: "USDT", decimals: 18 });
put(deployment.registry, "Investor list", registryAbi);
put(deployment.vault, "Stablecoin Vault", [...tokenAbi, ...vaultAbi], { sym: "vault shares", decimals: SHARE_DECIMALS });
deployment.funds.forEach((f) => {
  put(f.router, f.name, routerAbi);
  put(f.share, `${f.name} units`, tokenAbi, { sym: "units", decimals: 18 });
});
export function knowSide(side: PrivateSide | null) {
  if (!side) return;
  put(side.money, "Sealed USDT", sealedAbi, { sym: "USDT", decimals: SEALED_DECIMALS });
  if (side.memory) put(side.memory, "Your assistant’s private copy", memoryAbi);
  for (const [k, f] of Object.entries(side.funds)) {
    const name = deployment.funds.find((x) => x.key === k)?.name ?? "Fund";
    put(f.units, `Sealed ${name} units`, sealedAbi, { sym: "units", decimals: SEALED_DECIMALS });
    put(f.buy, `${name} private orders`, deskAbi);
    put(f.exit, `${name} private withdrawals`, deskAbi);
  }
  put(ACL, "Zama’s access list", aclAbi);
}
knowSide(PUBLISHED);
/** PancakeSwap makes a new contract for each pool, so the pool screen tells us which ones it found. */
export const knowPool = (a: Address, name: string) => put(a, name, tokenAbi, { sym: "pool shares", decimals: 18 });

export const isKnown = (a: string) => book.has(low(a));
export const nameOf = (a: string) => book.get(low(a))?.name ?? shortAddr(a);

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
const listed = (...coins: (Coin | undefined)[]) => (coins.every(Boolean) ? undefined : "One of these coins isn’t on Bulan’s list.");
const day = (s: bigint) => new Date(Number(s) * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export const WORDS: Record<string, string> = {
  approve: "Let a contract take coins", transfer: "Send coins", faucet: "Get free test USDT", allocateTo: "Get free test coins", selfCertify: "Confirm you may invest",
  subscribe: "Buy fund units", requestRedeem: "Ask to withdraw", cancelRedemption: "Cancel a withdrawal", deposit: "Put money in", redeem: "Take money out", withdraw: "Take money out",
  mint: "Save", redeemUnderlying: "Take savings out", borrow: "Borrow", repayBorrow: "Pay back a loan", enterMarkets: "Let savings back a loan",
  swapExactTokensForTokens: "Swap", swapExactETHForTokens: "Swap", swapExactTokensForETH: "Swap", addLiquidity: "Add to a pool", addLiquidityETH: "Add to a pool", removeLiquidity: "Take out of a pool", removeLiquidityETH: "Take out of a pool",
  wrap: "Seal money", unwrap: "Unseal money", finalizeUnwrap: "Finish unsealing", confidentialTransfer: "Send a sealed amount", confidentialTransferAndCall: "Send a sealed order", issueCertificate: "Make a certificate",
  delegateForUserDecryption: "Let someone read amounts", revokeDelegationForUserDecryption: "Stop someone reading amounts", dispatchBatch: "Close the batch", dispatchBatchCallback: "Open the total", claim: "Collect units", quit: "Take an order back", save: "Save a private copy", forget: "Delete the private copy",
};
const SEALED = "Sealed. Nobody can read it, not even this window";
type Say = { lines: [string, string][]; goes?: Address; warn?: string };
/** What each action's own figures mean. `goes` is where the money or units end up, when the request can choose. */
function figures(fn: string, a: readonly unknown[], to: Address, value: bigint): Say {
  const n = (i: number) => a[i] as bigint, at = (i: number) => a[i] as Address, usdt: Coin = { sym: "USDT", decimals: 18 }, units: Coin = { sym: "units", decimals: 18 }, bnb: Coin = { sym: "test BNB", decimals: 18 };
  const mine = coinAt(to), under = VENUS_ASSETS.find((x) => low(VENUS[x].vToken) === low(to)), save: Coin = { sym: under ?? "", decimals: VENUS_DECIMALS };
  const path = (i: number) => { const p = a[i] as Address[]; return [coinAt(p[0]), coinAt(p[p.length - 1])] as const; };
  switch (fn) {
    case "approve": return { lines: [["Contract", who(at(0))], ["Up to", n(1) === maxUint256 ? "No limit" : exact(n(1), mine)]], warn: n(1) === maxUint256 ? "There’s no limit on this one. Bulan always asks for an exact amount." : book.has(low(at(0))) ? undefined : "This would let a contract that isn’t on Bulan’s list take your coins." };
    case "transfer": return { lines: [["Amount", exact(n(1), mine)]], goes: at(0) };
    case "allocateTo": return { lines: [["Amount", exact(n(1), mine)]], goes: at(0) };
    case "subscribe": return { lines: [["You pay", exact(n(0), usdt)], ["You get at least", exact(n(1), units)]] };
    case "requestRedeem": return { lines: [["You give back", exact(n(0), units)]] };
    case "deposit": return { lines: [["You put in", exact(n(0), usdt)]], goes: at(1) };
    case "withdraw": return { lines: [["You take out", exact(n(0), usdt)]], goes: at(1) };
    case "redeem": return under ? { lines: [["You give back", `${exact(n(0), mine)} savings`]] } : { lines: [["You give back", exact(n(0), mine)]], goes: at(1) };
    case "mint": return { lines: [["You save", exact(n(0), save)]] };
    case "redeemUnderlying": return { lines: [["You take out", exact(n(0), save)]] };
    case "borrow": return { lines: [["You borrow", exact(n(0), save)]] };
    case "repayBorrow": return { lines: [["You pay back", n(0) === maxUint256 ? "All of it" : exact(n(0), save)]] };
    case "swapExactTokensForTokens": case "swapExactTokensForETH": { const [x, y] = path(2); return { lines: [["You give", exact(n(0), x)], ["You get at least", exact(n(1), y)]], goes: at(3), warn: listed(x, y) }; }
    case "swapExactETHForTokens": { const [, y] = path(1); return { lines: [["You give", exact(value, bnb)], ["You get at least", exact(n(0), y)]], goes: at(2), warn: listed(y) }; }
    case "addLiquidity": return { lines: [["You put in up to", `${exact(n(2), coinAt(at(0)))} and ${exact(n(3), coinAt(at(1)))}`]], goes: at(6), warn: listed(coinAt(at(0)), coinAt(at(1))) };
    case "addLiquidityETH": return { lines: [["You put in up to", `${exact(n(1), coinAt(at(0)))} and ${exact(value, bnb)}`]], goes: at(4), warn: listed(coinAt(at(0))) };
    case "removeLiquidity": return { lines: [["You get at least", `${exact(n(3), coinAt(at(0)))} and ${exact(n(4), coinAt(at(1)))}`]], goes: at(5), warn: listed(coinAt(at(0)), coinAt(at(1))) };
    case "removeLiquidityETH": return { lines: [["You get at least", `${exact(n(2), coinAt(at(0)))} and ${exact(n(3), bnb)}`]], goes: at(4), warn: listed(coinAt(at(0))) };
    case "wrap": return { lines: [["You seal", exact(n(1), { sym: mine?.sym ?? "", decimals: 18 })]], goes: at(0) };
    case "unwrap": return { lines: [["Amount", SEALED]], goes: at(1) };
    case "finalizeUnwrap": return { lines: [["Amount", exact(n(1), mine)]] };
    case "confidentialTransfer": case "confidentialTransferAndCall": return { lines: [["To", who(at(0))], ["Amount", SEALED]], warn: fn === "confidentialTransferAndCall" && !book.has(low(at(0))) ? "This sends a sealed amount to a contract that isn’t on Bulan’s list." : undefined };
    case "issueCertificate": return { lines: [["Who may read the answer", who(at(0))], ["The figure", SEALED]] };
    case "delegateForUserDecryption": return { lines: [["Who may read", who(at(0))], ["What", nameOf(at(1))], ["Until", day(n(2))]] };
    case "revokeDelegationForUserDecryption": return { lines: [["Who stops reading", shortAddr(at(0))], ["What", nameOf(at(1))]] };
    case "claim": return { lines: [["For", shortAddr(at(1))]] };
    default: return { lines: [] };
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
  const inside = /^(swapExactETH|addLiquidityETH)/.test(read.functionName);
  return {
    action: WORDS[read.functionName] ?? read.functionName,
    place: nameOf(tx.to),
    lines: [...(known ? [] : [["Contract", tx.to] as [string, string]]), ...f.lines, ...(away ? [["Goes to", f.goes!] as [string, string]] : []), ...(inside ? [] : sends)],
    warn: stranger ?? (away ? "This goes to another wallet, not to yours." : undefined) ?? f.warn,
  };
}

/** The only kind of message this wallet signs: Zama's permission to read your own sealed amounts. Null for anything else, which is refused. */
export function plainTyped(d: Typed): Plain | null {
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
