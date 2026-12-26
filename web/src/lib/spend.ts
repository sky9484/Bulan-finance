import { type Abi, type Address, decodeFunctionData, type Hex, maxUint256 } from "viem";
import { SHARE_DECIMALS } from "./abi";
import { deployment } from "./deployment";
import { coin3At, isBnb, MANAGER, managerAbi, myRange, ROUTER3, router3Abi, unpack } from "./pool3";
import { ACL, isBook, isDesk } from "./sealed";
import { COINS, WBNB } from "./swap";
import { vaultAt } from "./vaults";
import { LOOP_COINS, LOOP_IDS, VENUS, VENUS_ASSETS, VENUS_DECIMALS } from "./venus";

/**
 * How much a request takes out of the wallet, in dollars. It reads the request itself, so it can't be told a smaller figure.
 * Permissions, withdrawals and paying back a loan count as nothing. Null means nobody can say, such as a sealed amount.
 */
type Coin = { sym: string; decimals: number };
type Out = [coin: Coin | null, amount: bigint];
const low = (a: string) => a.toLowerCase(), USDT: Coin = { sym: "usd", decimals: 18 }, BNB: Coin = { sym: "BNB", decimals: 18 };
/** What a coin is priced as. Null for one we have no price for. */
export function pricedAs(a: string): Coin | null {
  const x = low(a);
  if (x === low(deployment.stable) || x === low(COINS.BUSD.address)) return USDT;
  if (VENUS_ASSETS.some((v) => low(VENUS[v].underlying) === x)) return { sym: "usd", decimals: VENUS_DECIMALS };
  const loop = LOOP_IDS.find((c) => low(LOOP_COINS[c].underlying) === x), c = coin3At(a);
  if (loop) return { sym: loop, decimals: 18 };
  return c?.known ? { sym: c.like === "usd" ? "usd" : isBnb(c) ? "BNB" : c.sym, decimals: c.decimals } : null;
}
const market = (a: string): Coin | null => { const x = low(a), usd = VENUS_ASSETS.find((v) => low(VENUS[v].vToken) === x), c = LOOP_IDS.find((v) => low(LOOP_COINS[v].vToken) === x); return usd ? { sym: "usd", decimals: VENUS_DECIMALS } : c ? { sym: c, decimals: 18 } : null; };

const FREE = /^(approve|faucet|allocateTo|selfCertify|requestRedeem|cancelRedemption|redeem|redeemUnderlying|withdraw|borrow|repayBorrow|enterMarkets|removeLiquidity|removeLiquidityETH|updateDelegate|exitLeverage|exitSingleAssetLeverage|unwrap|finalizeUnwrap|issueCertificate|setApprovalForAll|watch|stop|move|moveMine|moveTo|delegateForUserDecryption|revokeDelegationForUserDecryption|dispatchBatch|dispatchBatchCallback|claim|giveBack|quit|close|finish|takeBack|save|forget|setExitDesk|submit|drop|ask|refuse|open)$/;
type Made = { address: Address; abi: Abi; functionName: string; args?: readonly unknown[]; value?: bigint } | { bytecode: Hex } | { to: Address; value: bigint };

/** Null when the request isn't one we can weigh. */
function leaves(me: Address, made: unknown): Out[] | null {
  const call = made as Made;
  if ("bytecode" in call) return [];
  if (!("functionName" in call)) return low(call.to) === low(me) ? [] : [[BNB, call.value]];
  // Wrapping BNB changes its form and nothing else. It never leaves the wallet.
  if (call.functionName === "deposit" && low(call.address) === low(WBNB)) return [];
  const out = asked(me, call), counted = (out ?? []).reduce((all, [c, n]) => (c?.sym === "BNB" ? all + n : all), 0n);
  // BNB can ride along with a request. If the request doesn't account for all of it, nobody can say where the rest goes.
  return (call.value ?? 0n) > counted ? null : out;
}
function asked(me: Address, call: Extract<Made, { functionName: string }>): Out[] | null {
  const a = call.args ?? [], n = (i: number) => a[i] as bigint, value = call.value ?? 0n, coin = pricedAs(call.address);
  // The auditors' book, the papers and the family book hold no coins. Full-moon savings take plain USDT in, and nothing else of theirs costs anything.
  if (isBook(call.address)) return call.functionName === "putIn" ? [[USDT, n(0)]] : value === 0n ? [] : null;
  switch (call.functionName) {
    case "transfer": return low(a[0] as string) === low(me) ? [] : [[coin, n(1)]];
    case "deposit": { const v = vaultAt(call.address); return [[!v ? null : { sym: v.dollar ? "usd" : v.sym, decimals: v.places }, n(0)]]; }
    case "subscribe": case "accrue": return [[USDT, n(0)]];
    // Both Sides: the vault's part and the fund's part.
    case "put": return [[USDT, n(0) + n(3)]];
    // Vault shares turned into fund units. A share starts at one dollar and grows slowly, so this is a hair under what they're worth.
    case "shift": return [[{ sym: "usd", decimals: SHARE_DECIMALS }, n(0)]];
    case "mint": return [[market(call.address), n(0)]];
    case "wrap": return low(a[0] as string) === low(me) ? [] : [[low(call.address) === low(deployment.stable) ? USDT : null, n(1)]];
    case "swapExactTokensForTokens": case "swapExactTokensForETH": return [[pricedAs((a[2] as Address[])[0]), n(0)]];
    case "swapExactETHForTokens": return [[BNB, value]];
    case "addLiquidity": return [[pricedAs(a[0] as string), n(2)], [pricedAs(a[1] as string), n(3)]];
    case "addLiquidityETH": return [[pricedAs(a[0] as string), n(1)], [BNB, value]];
    case "exactInputSingle": { const t = a[0] as { tokenIn: Address; amountIn: bigint }; return [[pricedAs(t.tokenIn), t.amountIn]]; }
    case "enterLeverageFromBorrow": return [[market(a[1] as string), n(2)]];
    case "enterSingleAssetLeverage": return [[market(a[0] as string), n(1)]];
    // Zama's list only knows who may read what. It never touches a coin.
    case "multicall": return low(call.address) === low(ACL) && value === 0n ? [] : bundled(call.address, a[0] as readonly Hex[]);
    // A bundle of fund prices moves no money, and our private desks only ever pay the wallet that ordered. Any other bundle is something we can't weigh.
    case "aggregate3": return value === 0n && (a[0] as readonly { target: Address }[]).every((c) => isDesk(c.target) || isBook(c.target) || deployment.funds.some((f) => low(f.oracle) === low(c.target))) ? [] : null;
    // Paying a withdrawal: the request names the order, not the amount.
    case "settleRedemption": return null;
    // Anything new has to be added here on purpose. Until then nobody can say what it takes.
    default: return FREE.test(call.functionName) && value === 0n ? [] : null;
  }
}
/** The parts of a PancakeSwap bundle that take nothing out of a wallet: opening a pool, taking coins out, and sending them home. */
const HARMLESS = /^(createAndInitializePoolIfNecessary|decreaseLiquidity|collect|burn|refundETH|unwrapWETH9|sweepToken)$/;
/** PancakeSwap's bundles. Putting coins in and trading take something. One part we don't know, and the whole bundle can't be weighed. */
function bundled(to: Address, datas: readonly Hex[]): Out[] | null {
  const out: Out[] = [];
  try {
    for (const data of datas) {
      const c = low(to) === low(ROUTER3) ? decodeFunctionData({ abi: router3Abi, data }) : low(to) === low(MANAGER) ? decodeFunctionData({ abi: managerAbi, data }) : null;
      if (!c) return null;
      if (HARMLESS.test(c.functionName)) continue;
      if (c.functionName === "exactInputSingle") { const t = c.args[0]; out.push([pricedAs(t.tokenIn), t.amountIn]); continue; }
      if (c.functionName === "mint") { const m = c.args[0]; out.push([pricedAs(m.token0), m.amount0Desired], [pricedAs(m.token1), m.amount1Desired]); continue; }
      // Adding to a position only names its number. We know which coins that means when it's one of theirs.
      const p = c.functionName === "increaseLiquidity" ? myRange(c.args[0].tokenId) : undefined;
      if (c.functionName !== "increaseLiquidity" || !p) return null;
      const put = unpack(p, [c.args[0].amount0Desired, c.args[0].amount1Desired]);
      out.push([pricedAs(p.a.address), put.a], [pricedAs(p.b.address), put.b]);
    }
  } catch { return null; }
  return out;
}
/** `price` gives dollars for one BNB, BTC and so on. Dollars themselves are never asked for. */
export function dollarsOut(me: Address, made: unknown, price: (sym: string) => number | undefined): number | null {
  const out = leaves(me, made);
  let all = 0;
  for (const [coin, amount] of out ?? []) {
    if (amount === 0n) continue;
    const one = coin?.sym === "usd" ? 1 : coin ? price(coin.sym) : undefined;
    if (!coin || !one || amount === maxUint256) return null;
    all += (Number(amount) / 10 ** coin.decimals) * one;
  }
  return out ? all : null;
}
/** Does weighing this need today's prices at all? */
export const needsPrices = (me: Address, made: unknown) => dollarsOut(me, made, () => undefined) === null;
