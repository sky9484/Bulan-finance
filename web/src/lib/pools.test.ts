import { describe, expect, it } from "vitest";
import { parsePools, position } from "./pools";

const USDT = "0x55d398326f99059fF775485246999027B3197955", USDC = "0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d", WBNB = "0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c", SLIS = "0xB0b84D294e0C75A6abe60171b70edEb2EFd14A1B", LIS = "0x0782b6d8c4551B9760e74c0545a9bCD90bdc41E5";
const id = (n: number) => `0x${String(n).padStart(40, "0")}`;
const row = (n: number, x: string, y: string, o: object = {}) => ({ id: id(n), protocol: "v3", tvlUSD: "35607035.6", volumeUSD24h: "702230", apr24h: "0.0023754", feeTier: 500, token0: { id: x, symbol: "?" }, token1: { id: y, symbol: "?" }, ...o });

describe("PancakeSwap pools", () => {
  it("reads a pool and turns its fee and rate into percent", () => {
    const [p] = parsePools([{ rows: [row(1, USDT, USDC)] }]);
    expect(p.fees).toBeCloseTo(0.23754, 10);
    expect({ ...p, fees: 0 }).toEqual({ id: id(1), name: "USDT/USDC", a: "USDT", b: "USDC", shape: "range", same: true, tier: 0.05, fees: 0, volume: 702230, money: 35607035.6, url: `https://pancakeswap.finance/liquidity/pool/bsc/${id(1)}` });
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

describe("a position in a pool", () => {
  it("starts worth what you put in", () => {
    for (const r of [0.1, 5, 50]) {
      const p = position(1000, r, 0);
      expect(p.worth).toBeCloseTo(1000, 8);
      expect(p.held).toBeCloseTo(1000, 8);
      expect(p.inRange).toBe(true);
    }
  });
  it("never beats holding the two coins, before fees", () => {
    for (const r of [5, 20, 50]) for (const m of [-60, -20, -5, 5, 20, 60]) expect(position(1000, r, m).worth).toBeLessThan(position(1000, r, m).held);
  });
  it("matches the known result for a very wide range", () => {
    // Full range: 2√p / (1 + p). For a price that doubles, that's 5.72% behind holding.
    const p = position(1000, 1e14, 100);
    expect(p.worth / p.held).toBeCloseTo((2 * Math.SQRT2) / 3, 4);
  });
  it("ends up all in the weaker coin outside the range", () => {
    const down = position(1000, 5, -20), up = position(1000, 5, 20);
    expect([down.inRange, down.left, up.inRange, up.left]).toEqual([false, "a", false, "b"]);
    expect(position(1000, 5, 60).worth).toBeCloseTo(up.worth, 8); // all dollars now, so a higher price adds nothing
    expect(position(1000, 5, -60).worth).toBeCloseTo(down.worth / 2, 6); // all the falling coin, so it halves with it
  });
  it("loses more in a tighter range", () => {
    expect(position(1000, 5, -20).worth).toBeLessThan(position(1000, 20, -20).worth);
  });
});
