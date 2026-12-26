import { type Address, encodeFunctionData, maxUint256 } from "viem";
import { describe, expect, it } from "vitest";
import { erc20Abi, routerAbi, vaultAbi } from "./abi";
import { bothAbi } from "./both";
import { deployment } from "./deployment";
import { ONE_CLICK, oneClickAbi } from "./leverage";
import { WORDS } from "./plainly";
import { addMore, COINS3, FIRST, knowRanges, learnCoin, MANAGER, managerAbi, pairOf, putIn, ROUTER3, router3Abi, startAt, takeFees, takeOut, ticksOf, trade } from "./pool3";
import { around } from "./range";
import { transferAbi } from "./sendOut";
import { dollarsOut, needsPrices, pricedAs } from "./spend";
import { COINS, routerAbi as pancakeAbi, ROUTER } from "./swap";
import { submitCall, together } from "./prices";
import { LOOP_COINS, VENUS, vTokenAbi } from "./venus";

const ME = "0x1111111111111111111111111111111111111111" as Address, YOU = "0x2222222222222222222222222222222222222222" as Address, E18 = 10n ** 18n, soon = 2_000_000_000n;
const price = (s: string) => ({ BNB: 450, BTC: 98_000, SOL: 180 })[s], out = (call: unknown) => dollarsOut(ME, call, price);
const call = (address: Address, abi: readonly unknown[], functionName: string, args: readonly unknown[], value?: bigint) => ({ address, abi, functionName, args, value });
const usdt = deployment.stable;

describe("what a request takes out of the wallet", () => {
  it("weighs plain sends, in any coin", () => {
    expect(out({ to: YOU, value: 2n * E18 })).toBe(900);
    expect(out(call(usdt, transferAbi, "transfer", [YOU, 120n * E18]))).toBe(120);
    expect(out(call(VENUS.USDC.underlying, transferAbi, "transfer", [YOU, 5_000_000n]))).toBe(5);
    expect(out(call(usdt, transferAbi, "transfer", [ME, 120n * E18]))).toBe(0);
  });
  it("weighs every way to put money to work", () => {
    expect(out(call(deployment.vault, vaultAbi, "deposit", [300n * E18, ME]))).toBe(300);
    expect(out(call(deployment.funds[0].router, routerAbi, "subscribe", [50n * E18, 1n, `0x${"0".repeat(64)}`]))).toBe(50);
    expect(out(call(VENUS.USDT.vToken, vTokenAbi, "mint", [7_500_000n]))).toBe(7.5);
    expect(out(call(ROUTER, pancakeAbi, "swapExactTokensForETH", [10n * E18, 1n, [COINS.BUSD.address, COINS.tBNB.address], ME, soon]))).toBe(10);
    expect(out(call(ROUTER, pancakeAbi, "swapExactETHForTokens", [1n, [COINS.tBNB.address, COINS.BUSD.address], ME, soon], E18))).toBe(450);
    expect(out(call(ROUTER, pancakeAbi, "addLiquidityETH", [usdt, 45n * E18, 1n, 1n, ME, soon], E18 / 10n))).toBe(90);
    expect(out(call(ONE_CLICK, oneClickAbi, "enterSingleAssetLeverage", [LOOP_COINS.BNB.vToken, E18, 2n * E18]))).toBe(450);
    expect(out(call(ONE_CLICK, oneClickAbi, "enterLeverageFromBorrow", [LOOP_COINS.BTC.vToken, VENUS.USDT.vToken, 25_000_000n, 50_000_000n, 1n, "0x"]))).toBe(25);
  });
  it("weighs both halves of Both Sides, and vault shares as dollars", () => {
    const [a, b] = deployment.funds;
    expect(out(call(YOU, bothAbi, "put", [600n * E18, 1n, a.router, 400n * E18, 1n]))).toBe(1000);
    expect(out(call(YOU, bothAbi, "put", [0n, 0n, b.router, 25n * E18, 1n]))).toBe(25);
    expect(out(call(YOU, bothAbi, "shift", [200n * 10n ** 24n, b.router, 1n]))).toBe(200);
  });
  it("reads PancakeSwap's bundles", () => {
    const now = startAt(FIRST, 450), args = [putIn({ me: ME, pair: FIRST, a: E18, b: 450n * E18, now, open: false, range: around(450, 10), slip: 1, until: soon })];
    expect(out(call(MANAGER, managerAbi, "multicall", args, E18))).toBeCloseTo(900, 6);
    expect(out(call(MANAGER, managerAbi, "multicall", [takeFees(ME, { id: 1n, pair: FIRST })]))).toBe(0);
    for (const from of ["a", "b"] as const) expect(out(trade(FIRST, from, ME, E18, 1n, soon))).toBe(from === "a" ? 450 : 1);
    expect(out(call(ROUTER3, router3Abi, "multicall", [["0x12345678"]]))).toBeNull();
    expect(out(call(YOU, managerAbi, "multicall", args))).toBeNull();
  });
  it("weighs what's added to a range, and only for one that's yours", () => {
    const now = startAt(FIRST, 450), [lower, upper] = ticksOf(FIRST, around(450, 10)), h = { id: 7n, pair: FIRST, lower, upper, liquidity: 10n ** 20n };
    const more = call(MANAGER, managerAbi, "multicall", [addMore({ h, a: E18, b: 450n * E18, now, slip: 1, until: soon })], E18);
    knowRanges([]);
    expect(out(more), "a number alone doesn't say which coins").toBeNull();
    knowRanges([h]);
    expect(out(more)).toBeCloseTo(900, 6);
    expect(out(call(MANAGER, managerAbi, "multicall", [takeOut({ me: ME, h, now, slip: 1, until: soon, part: 50 })]))).toBe(0);
    knowRanges([]);
  });
  it("can't be fooled by something hidden in a bundle", () => {
    const fees = takeFees(ME, { id: 1n, pair: FIRST }), sneaky = encodeFunctionData({ abi: managerAbi, functionName: "setApprovalForAll", args: [YOU, true] });
    expect(out(call(MANAGER, managerAbi, "multicall", [[...fees, sneaky]]))).toBeNull();
    expect(out(call(MANAGER, managerAbi, "multicall", [fees], E18)), "BNB that nothing in there uses").toBeNull();
    const usdc = trade(pairOf(COINS3.USDT, COINS3.USDC, 100), "a", ME, E18, 1n, soon);
    expect(out(usdc)).toBe(1); expect(out({ ...usdc, value: 5n * E18 })).toBeNull();
  });
  it("counts permissions and money coming back as nothing", () => {
    for (const [a, abi, fn, args] of [[usdt, erc20Abi, "approve", [YOU, maxUint256]], [deployment.vault, vaultAbi, "withdraw", [E18, ME, ME]], [VENUS.USDT.vToken, vTokenAbi, "repayBorrow", [maxUint256]], [VENUS.USDT.vToken, vTokenAbi, "borrow", [5n]]] as const) expect(out(call(a, abi, fn, args)), fn).toBe(0);
    expect(out({ abi: [], bytecode: "0x60", args: [] })).toBe(0);
  });
  it("counts posting fund prices as nothing, and says nothing about any other bundle", () => {
    const signed = deployment.funds.map((f) => ({ oracle: f.oracle, update: { nav: E18, asOf: 1n, nonce: 0n }, signature: "0x" as const })), all = together(signed), [calls] = all.args;
    expect(out(submitCall(signed[0]))).toBe(0); expect(out(all)).toBe(0); expect(out({ ...all, value: 1n })).toBeNull();
    expect(out({ ...all, args: [[...calls, { ...calls[0], target: usdt }]] })).toBeNull();
  });
  it("weighs what the owner of the funds pays out", () => {
    expect(out(call(deployment.vault, vaultAbi, "accrue", [3n * E18, 312n, "DefiLlama"]))).toBe(3);
    expect(out(call(deployment.funds[0].router, routerAbi, "settleRedemption", ["0x"])), "the request names an order, not an amount").toBeNull();
  });
  it("says it can't tell, and never guesses low", () => {
    const odd = learnCoin({ sym: "ODD", address: "0x3333333333333333333333333333333333333333", decimals: 18 });
    expect(pricedAs(odd.address)).toBeNull();
    expect(out(call(odd.address, transferAbi, "transfer", [YOU, 1n]))).toBeNull();
    expect(out(call(MANAGER, managerAbi, "multicall", [putIn({ me: ME, pair: pairOf(odd, COINS3.USDT, 2500), a: E18, b: E18, now: startAt(pairOf(odd, COINS3.USDT, 2500), 1), open: false, range: around(1, 10), slip: 1, until: soon })]))).toBeNull();
    expect(out(call(usdt, [], "confidentialTransfer", [YOU, "0x", "0x"]))).toBeNull();
    expect(out(call(usdt, [], "somethingNew", []))).toBeNull();
    expect(out(call(usdt, erc20Abi, "approve", [YOU, 1n], 5n))).toBeNull();
    expect(dollarsOut(ME, { to: YOU, value: 1n }, () => undefined)).toBeNull();
  });
  it("knows when prices are needed", () => {
    expect(needsPrices(ME, { to: YOU, value: 1n })).toBe(true);
    expect(needsPrices(ME, call(usdt, transferAbi, "transfer", [YOU, 1n]))).toBe(false);
  });
  it("has an answer for every action the app can put into words", () => {
    // These two are sealed on purpose, and the rest of the list needs real figures, which the tests above give.
    const needs = ["settleRedemption", "accrue", "transfer", "subscribe", "put", "shift", "deposit", "mint", "swapExactTokensForTokens", "swapExactETHForTokens", "swapExactTokensForETH", "addLiquidity", "addLiquidityETH", "enterLeverageFromBorrow", "enterSingleAssetLeverage", "wrap", "confidentialTransfer", "confidentialTransferAndCall", "aggregate3", "multicall"];
    for (const fn of Object.keys(WORDS).filter((x) => !needs.includes(x))) expect(out(call(usdt, [], fn, [])), fn).toBe(0);
  });
  it("encodes what it weighed", () => expect(encodeFunctionData({ abi: transferAbi, functionName: "transfer", args: [YOU, 1n] })).toMatch(/^0xa9059cbb/));
});
