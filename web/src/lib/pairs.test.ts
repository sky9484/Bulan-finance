import { describe, expect, it } from "vitest";
import { pairName } from "./pool3";
import { pairsOf, slugOf, sortPairs, twinOf } from "./pairs";
import type { Pool } from "./pools";

const pool = (name: string, fees: number, money: number, volume = 1): Pool => { const [a, b] = name.split("/"); return { id: `${name}${fees}`, name, a, b, shape: "range", same: false, tier: 0.05, fees, volume, money, url: "", price: 1, usd: 1, map: null }; };
const M = 1e6;

describe("one line per pair", () => {
  const rows = pairsOf([pool("BNB/USDT", 10, 8 * M, 40), pool("BNB/USDT", 21, 7 * M, 32), pool("BNB/USDT", 900, 0.3 * M, 1), pool("SOL/BNB", 60, 0.9 * M, 5), pool("USDT/USDC", 0.6, 36 * M, 9), pool("USDT/USDC", 0.2, 32 * M, 2)]);
  const by = (n: string) => rows.find((r) => r.name === n)!;
  it("adds up its pools and calls the best one the highest fees with real money in it", () => {
    expect(by("BNB/USDT")).toMatchObject({ slug: "bnb-usdt", fees: 21, volume: 73, money: 15.3 * M });
    expect(by("BNB/USDT").pools.map((p) => p.fees)).toEqual([21, 10, 900]);
    // With nothing bigger, the small one has to do.
    expect(by("SOL/BNB").fees).toBe(60);
  });
  it("puts the best first, and thin pairs last however much they promise", () => {
    expect(sortPairs(rows, "best").map((r) => r.name)).toEqual(["BNB/USDT", "USDT/USDC", "SOL/BNB"]);
    expect(sortPairs(rows, "popular").map((r) => r.name)).toEqual(["BNB/USDT", "USDT/USDC", "SOL/BNB"]);
    expect(sortPairs(rows, "money").map((r) => r.name)).toEqual(["USDT/USDC", "BNB/USDT", "SOL/BNB"]);
  });
  it("finds the test coins for a mainnet pair, and says so when there are none", () => {
    expect(pairName(twinOf("BNB", "USDT")!)).toBe("BNB/USDT");
    expect([twinOf("BNB", "USDT")!.fee, twinOf("USDT", "USDC")!.fee, twinOf("BTCB", "BNB")!.fee]).toEqual([2500, 100, 500]);
    expect([twinOf("ETH", "BNB"), twinOf("BNB", "USD1")]).toEqual([null, null]);
    expect(slugOf("slisBNB", "BNB")).toBe("slisbnb-bnb");
  });
});
