import { describe, expect, it } from "vitest";
import { allCoinsIn, askable, coinsIn, findCoins, howLong, isArrive, keyOf, POPULAR, readLifi, readQuoteIn, routeOf, startAmount, whyNot, worth } from "./coinsIn";

const row = (blockchain: string, symbol: string, decimals = 6, price: number | null = 1) => ({ assetId: `nep141:${blockchain}-${symbol}`, blockchain, symbol, decimals, price });
const LIST = [
  row("doge", "DOGE", 8, 0.05), row("sol", "$WIF", 6, 0.4), row("sol", "SOL", 9, 60.25), row("sol", "USDC"), row("near", "wNEAR", 24, 2.19), row("btc", "BTC", 8, 48_500), row("btc", "BTC(OMNI)", 8, 48_500),
  row("eth", "ETH", 18, 1545), row("tron", "USDT"), row("base", "USDC"), row("bsc", "USDT", 18), row("pol", "POL(DEPRECATED)", 18), row("qtc", "QTC", 18), row("sol", "USDC"), row("eth", "NOPRICE", 18, null), row("aptos", "DOGE", 8, 0.05),
];
const coins = coinsIn(LIST), at = (k: string) => coins.find((c) => keyOf(c) === k)!;

describe("any coin in", () => {
  it("keeps real coins on chains it can name, once each", () => {
    expect(coins.map(keyOf)).toEqual(["sol:USDC", "sol:SOL", "sol:WIF", "eth:ETH", "eth:NOPRICE", "btc:BTC", "tron:USDT", "base:USDC", "near:NEAR", "aptos:DOGE", "doge:DOGE"]);
    expect(at("eth:NOPRICE").price).toBeNull();
    for (const k of POPULAR) expect(allCoinsIn(LIST).find((c) => keyOf(c) === k), k).toBeDefined();
  });
  it("brings USDG in from five more chains, through a second service, and each coin only once", () => {
    const all = allCoinsIn(LIST), usdg = all.filter((c) => c.symbol === "USDG"); expect(usdg.map((c) => c.on)).toEqual(["Solana", "Ethereum", "Arbitrum", "X Layer", "Ink"]); expect(usdg.every((c) => routeOf(c) === "LI.FI" && c.decimals === 6)).toBe(true); expect(routeOf(at("sol:USDC"))).toBe("NEAR Intents");
    const twice = allCoinsIn([...LIST, row("arb", "USDG")]); expect(twice.filter((c) => keyOf(c) === "arb:USDG").map(routeOf)).toEqual(["NEAR Intents"]); expect(all.map((c) => c.chain).indexOf("eth")).toBeGreaterThan(all.map((c) => c.chain).lastIndexOf("sol"));
    expect(readLifi({ estimate: { toAmount: "998408906030516400000", toAmountMin: "989688877000000000000", executionDuration: 2 } }, "USDT", 18, "t")).toEqual({ status: "live", out: "998.40", least: "989.68", seconds: 2, fetchedAt: "t" });
    for (const bad of [null, {}, { estimate: {} }, { estimate: { toAmount: "0", executionDuration: 1 } }, { estimate: { toAmount: "1.5", executionDuration: 1 } }, { estimate: { toAmount: "5", executionDuration: "soon" } }]) expect(readLifi(bad, "USDT", 18, "t").status).toBe("unavailable");
  });
  it("never trusts a broken list", () => {
    for (const bad of [null, undefined, {}, "x", [null], [{}], [{ ...row("sol", "SOL"), decimals: "9" }], [{ ...row("sol", "SOL"), assetId: 5 }], [row("constructor", "SOL")], [row("sol", "<b>x</b>")], [row("sol", "SOL", 99)]]) expect(coinsIn(bad)).toEqual([]);
  });
  it("finds a coin by its name, its chain, or both", () => {
    const names = (q: string) => findCoins(coins, q).map(keyOf);
    expect(names("bitcoin")).toEqual(["btc:BTC"]);
    expect(names("usdc sol")).toEqual(["sol:USDC"]);
    expect(names("USDC on Base")).toEqual(["base:USDC"]);
    expect(names("sol")[0]).toBe("sol:SOL");
    expect(names("doge")).toEqual(["doge:DOGE", "aptos:DOGE"]);
    expect(names("nothing like it")).toEqual([]);
    expect(names("  ")).toHaveLength(coins.length);
  });
  it("starts with a round amount worth about $500", () => {
    expect(startAmount(at("sol:USDC"))).toBe("500");
    expect(startAmount(at("btc:BTC"))).toBe("0.01");
    expect(startAmount(at("doge:DOGE"))).toBe("10000");
    expect(startAmount(at("sol:SOL"))).toBe("8.3");
    expect(startAmount(at("eth:NOPRICE"))).toBe("1");
    expect(startAmount({ price: 0.00000043, decimals: 18 })).toBe("1200000000");
  });
  it("turns what they typed into the coin's own units, or says why not", () => {
    expect(askable(at("btc:BTC"), "0.01")).toEqual({ units: 1_000_000n });
    expect(askable(at("sol:USDC"), "1,000.5")).toEqual({ units: 1_000_500_000n });
    for (const bad of ["", "0", "-1", "1e9", "abc", "0.0000001"]) expect(askable(at("sol:USDC"), bad)).toEqual({ why: "Type an amount." });
    expect(askable(at("btc:BTC"), "500")).toEqual({ why: "Up to $1,000,000 at a time." });
    expect(worth(at("btc:BTC"), 1_000_000n)).toBeCloseTo(485);
  });
  it("reads a real-shaped answer, and never guesses at an odd one", () => {
    expect(readQuoteIn({ quote: { amountOutFormatted: "498.579612", minAmountOut: "493593815880000000000", timeEstimate: 808 } }, "USDT", 18, "t")).toEqual({ status: "live", out: "498.57", least: "493.59", seconds: 808, fetchedAt: "t" });
    expect(readQuoteIn({ quote: { amountOutFormatted: "1.0912345678", minAmountOut: "1080322222000000000", timeEstimate: 23 } }, "BNB", 18, "t")).toMatchObject({ out: "1.09123", least: "1.08032" });
    for (const bad of [null, {}, { quote: {} }, { quote: { amountOutFormatted: "NaN", timeEstimate: 1 } }, { quote: { amountOutFormatted: "0", timeEstimate: 1 } }, { quote: { amountOutFormatted: "1", timeEstimate: "soon" } }]) expect(readQuoteIn(bad, "USDT", 18, "t").status).toBe("unavailable");
  });
  it("says a refusal in words someone can act on", () => {
    expect(whyNot("Amount is too low for bridge, try at least 6400", at("btc:BTC"))).toBe("Too little for this one. Send at least 0.000064 BTC.");
    expect(whyNot("Amount is too low for bridge, try at least 0", at("doge:DOGE"))).toBe("Too little for this one. Try a bigger amount.");
    expect(whyNot("No liquidity available", at("btc:BTC"))).toMatch(/another amount/);
    expect(whyNot("Internal error 0x", at("doge:DOGE"))).toBe("No price for DOGE on Dogecoin right now.");
  });
  it("only arrives as a coin on the list", () => { expect(isArrive("BNB")).toBe(true); for (const no of [null, "", "usdt", "ETH"]) expect(isArrive(no)).toBe(false); });
  it("says the time in seconds or minutes", () => { expect(howLong(23)).toBe("23 seconds"); expect(howLong(808)).toBe("13 minutes"); });
});
