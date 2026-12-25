import { describe, expect, it } from "vitest";
import { amountOut, atLeast, bestRoute, COINS, fairMatch, pairKey, PAIRS, partner, poolPrice, roomFor, TOO_BIG, type CoinId, type Pool } from "./swap";

const E = 10n ** 18n, U = 10n ** 6n;
const pool = (a: CoinId, b: CoinId, ra: bigint, rb: bigint): Pool => ({ a, b, ra, rb, address: "0x0000000000000000000000000000000000000001", supply: 1n, mine: 0n, allowance: 0n });

describe("swap", () => {
  it("does the same sum as PancakeSwap's router", () => {
    // Read from the real testnet router on 24 Dec 2026 for a pool holding these reserves.
    expect(amountOut(E, 100n * E, 100n * E)).toBe((9975n * E * 100n * E) / (100n * E * 10_000n + 9975n * E));
    expect(amountOut(0n, E, E)).toBe(0n);
    expect(amountOut(E, 0n, E)).toBe(0n);
    // You can never take out everything the pool holds.
    expect(amountOut(10n ** 60n, E, 5n * E)).toBeLessThan(5n * E);
  });
  it("picks the path that pays the most, and never doubles back", () => {
    const pools = [pool("tBNB", "BUSD", 10n * E, 5000n * E), pool("tBNB", "tUSDT", 10n * E, 4000n * E), pool("BUSD", "tUSDT", 100_000n * E, 100_000n * E), pool("tUSDT", "USDC", 50_000n * E, 50_000n * U)];
    expect(bestRoute(pools, "tBNB", "tUSDT", E / 100n)!.path).toEqual(["tBNB", "BUSD", "tUSDT"]);
    expect(bestRoute(pools, "tBNB", "USDC", E / 100n)!.path).toEqual(["tBNB", "BUSD", "tUSDT", "USDC"]);
    const back = bestRoute(pools, "USDC", "tUSDT", 100n * U)!;
    expect(back.path).toEqual(["USDC", "tUSDT"]);
    expect(Number(back.out) / 1e18).toBeCloseTo(99.55, 1);
    expect(back.impact).toBeCloseTo(0.45, 1);
  });
  it("knows the most a small pool can take, and never more than you have", () => {
    const small = [pool("tBNB", "tUSDT", E / 50n, 9n * E)], room = roomFor(small, "tBNB", "tUSDT", 5n * E);
    expect(bestRoute(small, "tBNB", "tUSDT", room)!.impact).toBeLessThanOrEqual(TOO_BIG);
    expect(bestRoute(small, "tBNB", "tUSDT", (room * 102n) / 100n)!.impact).toBeGreaterThan(TOO_BIG);
    expect(room.toString()).toMatch(/^\d{1,3}0*$/);
    // Enough room: all of it, to the last digit. Nothing held, or no pool: nothing.
    expect(roomFor(small, "tBNB", "tUSDT", 123_456_789n)).toBe(123_456_789n);
    expect(roomFor(small, "tBNB", "tUSDT", 0n)).toBe(0n);
    expect(roomFor([], "tBNB", "tUSDT", 5n * E)).toBe(0n);
  });
  it("finds nothing when there's no pool, and says when your size is too big", () => {
    expect(bestRoute([], "tBNB", "BUSD", E)).toBeNull();
    expect(bestRoute([pool("tBNB", "BUSD", 0n, 0n)], "tBNB", "BUSD", E)).toBeNull();
    expect(bestRoute([pool("tBNB", "BUSD", E, E)], "tBNB", "tBNB", E)).toBeNull();
    expect(bestRoute([pool("tBNB", "BUSD", 10n * E, 5000n * E)], "tBNB", "BUSD", 10n * E)!.impact).toBeGreaterThan(45);
  });
  it("keeps the floor below the quote", () => {
    expect(atLeast(10_000n, 100)).toBe(9_900n);
    expect(atLeast(1n, 50)).toBe(0n);
  });
  it("matches two coins at real prices when a pool starts", () => {
    expect(fairMatch("tUSDT", "USDC", 100n * E, null)).toBe(100n * U);
    expect(fairMatch("tBNB", "tUSDT", E / 10n, 600.5)).toBe((6005n * E) / 100n);
    expect(fairMatch("tUSDT", "tBNB", 600n * E, 600)).toBe(E);
    expect(fairMatch("tBNB", "tUSDT", E, null)).toBeNull();
    expect(poolPrice(pool("tUSDT", "USDC", 100n * E, 98n * U))).toBeCloseTo(0.98, 6);
    // Adding to an open pool follows that pool's price, not the real one, or the difference would be lost.
    expect(partner("tUSDT", "USDC", 10n * E, null, pool("tUSDT", "USDC", 100n * E, 98n * U))).toBe(9_800_000n);
    expect(partner("tUSDT", "USDC", 10n * E, null)).toBe(10n * U);
  });
  it("lists each pair once, with coins it knows", () => {
    expect(new Set(PAIRS.map(([a, b]) => [a, b].sort().join())).size).toBe(PAIRS.length);
    expect(PAIRS.flat().every((c) => !!COINS[c])).toBe(true);
    expect(pairKey("USDC", "tUSDT")).toBe("tUSDT/USDC");
    expect(pairKey("USDC", "BUSD")).toBeNull();
  });
});
