import { describe, expect, it } from "vitest";
import { cut2, findToken, parseQuote, parseQuoteAmount, routeById, ROUTES } from "./quotes";

describe("any-chain quotes", () => {
  it("accepts whole amounts in range only", () => {
    expect(parseQuoteAmount("500")).toBe(500);
    for (const bad of [null, "", "9", "100001", "5.5", "-5", "1e3", "0x10", "abc"]) expect(parseQuoteAmount(bad)).toBeNull();
  });
  it("knows its routes and nothing else", () => {
    for (const r of ROUTES) expect(routeById(r.id)).toBe(r);
    expect(routeById("doge")).toBeUndefined();
    expect(routeById(null)).toBeUndefined();
  });
  it("cuts amounts and never rounds up", () => {
    expect(cut2("500.396153402311219844")).toBe("500.39");
    expect(cut2("1234567.999")).toBe("1,234,567.99");
    expect(cut2("5")).toBe("5.00");
  });
  it("reads a real-shaped quote", () => {
    const q = parseQuote("sol-usdc", { quote: { amountInFormatted: "500.0", amountOutFormatted: "500.396153402311219844", minAmountOut: "495392191868288107645", timeEstimate: 23 } }, "2026-12-23T00:00:00Z");
    expect(q).toEqual({ status: "live", route: "sol-usdc", amountIn: "500.00", amountOut: "500.39", minOut: "495.39", seconds: 23, fetchedAt: "2026-12-23T00:00:00Z" });
  });
  it("is unavailable rather than wrong when the answer is odd", () => {
    for (const body of [null, {}, { quote: {} }, { quote: { amountInFormatted: "500", amountOutFormatted: "NaN", timeEstimate: 1 } }, { quote: { amountInFormatted: "500", amountOutFormatted: "499", timeEstimate: "soon" } }]) {
      expect(parseQuote("eth-usdc", body, "x").status).toBe("unavailable");
    }
  });
  it("finds a token by chain and symbol, and rejects broken rows", () => {
    const list = [{ blockchain: "sol", symbol: "USDC", assetId: "a", decimals: 6 }, { blockchain: "bsc", symbol: "USDT", assetId: 5, decimals: 18 }];
    expect(findToken(list, "sol", "USDC")?.assetId).toBe("a");
    expect(findToken(list, "bsc", "USDT")).toBeNull();
    expect(findToken({ error: 1 }, "sol", "USDC")).toBeNull();
  });
});
