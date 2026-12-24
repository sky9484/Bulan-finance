import { describe, expect, it } from "vitest";
import { parseDepth, parsePools, type Pool } from "./pools";
import { liquidityAt, moneyBetween, priceAt } from "./range";

const USDT = "0x55d398326f99059fF775485246999027B3197955", USDC = "0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d", WBNB = "0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c", SLIS = "0xB0b84D294e0C75A6abe60171b70edEb2EFd14A1B", LIS = "0x0782b6d8c4551B9760e74c0545a9bCD90bdc41E5";
const id = (n: number) => `0x${String(n).padStart(40, "0")}`;
const row = (n: number, x: string, y: string, o: object = {}) => ({ id: id(n), protocol: "v3", tvlUSD: "35607035.6", volumeUSD24h: "702230", apr24h: "0.0023754", feeTier: 500, token0: { id: x, symbol: "?" }, token1: { id: y, symbol: "?" }, ...o });

describe("PancakeSwap pools", () => {
  it("reads a pool and turns its fee and rate into percent", () => {
    const [p] = parsePools([{ rows: [row(1, USDT, USDC)] }]);
    expect(p.fees).toBeCloseTo(0.23754, 10);
    expect({ ...p, fees: 0 }).toEqual({ id: id(1), name: "USDT/USDC", a: "USDT", b: "USDC", shape: "range", same: true, tier: 0.05, fees: 0, volume: 702230, money: 35607035.6, url: `https://pancakeswap.finance/liquidity/pool/bsc/${id(1)}`, price: null, usd: 1, map: null });
  });
  it("names the coin that moves first, and knows which pairs share a value", () => {
    const p = parsePools([{ rows: [row(1, USDT, WBNB), row(2, WBNB, SLIS), row(3, SLIS, USDT)] }]);
    expect(p.map((x) => [x.name, x.same])).toEqual([["BNB/USDT", false], ["slisBNB/BNB", true], ["slisBNB/USDT", false]]);
  });
  it("ignores tokens it doesn't know by address, whatever they call themselves", () => {
    expect(parsePools([{ rows: [row(1, USDT, id(9), { tvlUSD: "419000000", token1: { id: id(9), symbol: "USDC" } })] }])).toEqual([]);
  });
  it("drops broken, empty and impossible rows", () => {
    const bad = [null, {}, row(1, USDT, USDC, { tvlUSD: "x" }), row(2, USDT, USDC, { apr24h: "-1" }), row(3, USDT, USDC, { apr24h: "9" }), row(4, USDT, USDC, { id: "javascript:alert(1)" }), row(5, USDT, USDC, { protocol: "new" }), row(6, USDT, USDC, { tvlUSD: "" }), row(7, USDT, USDC, { tvlUSD: "1000" }), row(8, USDT, USDT)];
    expect(parsePools([{ rows: bad }, null, {}, { rows: 5 }])).toEqual([]);
  });
  it("shows smaller pools only when they use price bins, and lists each pool once", () => {
    const p = parsePools([{ rows: [row(1, LIS, USDT, { tvlUSD: "60000" }), row(2, LIS, USDT, { tvlUSD: "60000", protocol: "infinityBin", feeTier: 67 })] }, { rows: [row(2, LIS, USDT, { tvlUSD: "60000", protocol: "infinityBin", feeTier: 67 })] }]);
    expect(p).toHaveLength(1);
    expect(p[0]).toMatchObject({ shape: "bins", tier: 0.0067 });
    expect(parsePools([{ rows: [row(3, USDT, USDC, { isDynamicFee: true })] }])[0].tier).toBeNull();
  });
});

describe("prices and price steps", () => {
  const coin = (x: string) => ({ id: x, symbol: "?", decimals: 18 }), o = { token0: coin(USDT), token1: coin(WBNB), token0Price: "453.88", token1Price: "0.0022032", tvlToken0: "2641203", tvlToken1: "11142.87", tvlUSD: "7698637" };
  const [bnb] = parsePools([{ rows: [row(1, USDT, WBNB, o)] }]);
  it("prices the first coin in the second, whichever way round PancakeSwap keeps them", () => {
    expect(bnb).toMatchObject({ name: "BNB/USDT", price: 453.88, usd: 1, map: { kind: "v3", turned: true, power: 18, shift: 0 } });
    const [slis] = parsePools([{ rows: [row(2, WBNB, SLIS, { token0: coin(WBNB), token1: coin(SLIS), token0Price: "1.05", token1Price: "0.95238", tvlToken0: "1000", tvlToken1: "2000", tvlUSD: "1410000" })] }]);
    expect(slis).toMatchObject({ name: "slisBNB/BNB", price: 1.05 });
    expect(slis.usd).toBeCloseTo(1_410_000 / (1000 + 2000 * 1.05), 6);
  });
  it("says nothing about a price it wasn't given", () => {
    expect(parsePools([{ rows: [row(1, USDT, WBNB, { token0Price: "0" })] }])[0]).toMatchObject({ price: null, map: null });
  });
  it("turns PancakeSwap's steps round, so they rise with the price on screen", () => {
    // One token1 is a BNB, so a higher tick is a lower BNB price.
    const t = Math.round(Math.log(1 / 453.88) / Math.log(1.0001)), body = { rows: [{ tickIdx: t + 1000, liquidityNet: "-4000000000000000000" }, { tickIdx: t - 1000, liquidityNet: "4000000000000000000" }, { tickIdx: t - 3000, liquidityNet: "0" }] };
    const s = parseDepth(body, bnb);
    expect(s.map((x) => x.p)).toEqual([...s.map((x) => x.p)].sort((a, b) => a - b));
    expect(liquidityAt(s, 453.88)).toBe(4);
    expect(s[0].p).toBeCloseTo(1 / priceAt(t + 1000), 4);
    expect(liquidityAt(s, 453.88 * 1.2)).toBe(0);
    expect(moneyBetween(s, 0, 1e9, 453.88)).toBeGreaterThan(0);
  });
  it("keeps a very busy pool small enough for a phone, without moving anyone's money", () => {
    // 24,000 steps, one for every 0.01%, each a little different. The coin that moves is token0 here, so nothing is turned round.
    const pool = { ...bnb, price: 100, map: { kind: "v3", turned: false, power: 18, shift: 0 } } as Pool, mid = Math.round(Math.log(100) / Math.log(1.0001)), size = (i: number) => 1000 + 700 * Math.sin(i / 37) + 200 * ((i * 7919) % 13);
    const net = Array.from({ length: 24_000 }, (_, i) => ({ tickIdx: mid - 17_000 + i, liquidityNet: BigInt(Math.round((size(i) - (i ? size(i - 1) : 0)) * 1e6)) * 10n ** 12n + "" }));
    const s = parseDepth({ rows: net }, pool), all = net.map((_, i) => ({ p: priceAt(mid - 17_000 + i), l: i === net.length - 1 ? 0 : size(i) }));
    expect(s.length).toBeLessThan(6_000);
    expect(liquidityAt(s, 100)).toBeCloseTo(liquidityAt(all, 100), 2);
    for (const p of [92, 97.5, 100, 103, 109]) expect(liquidityAt(s, p) / liquidityAt(all, p)).toBeCloseTo(1, 4);
    for (const [from, to] of [[0, Infinity], [20, 60], [60, 95], [95, 105], [105, 180]]) expect(moneyBetween(s, from, to, 100) / moneyBetween(all, from, to, 100)).toBeCloseTo(1, 3);
  });
  it("gives nothing for a broken or empty list, and for pools without steps", () => {
    for (const bad of [null, {}, { rows: [] }, { rows: [{ tickIdx: 9e9, liquidityNet: "1" }] }, { rows: [{ tickIdx: "x", liquidityNet: "1" }] }]) expect(parseDepth(bad, bnb)).toEqual([]);
    expect(parseDepth({ rows: [{ tickIdx: 0, liquidityNet: "1" }] }, { ...bnb, map: null } as Pool)).toEqual([]);
  });
});
