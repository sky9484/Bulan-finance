import { describe, expect, it } from "vitest";
import { atRate, deepest, highestFixed, justListed, parseFixed, parseFixedQuote, parseSize, toNumber, yearly } from "./fixed";
import { parseFloating } from "./floating";
import { limiter, visitor } from "./server/limit";

const NOW = Date.parse("2026-12-24T00:00:00Z");
const A = (n: number) => `0x${n.toString(16).padStart(40, "0")}`;
const row = (over: Record<string, unknown> = {}, details: Record<string, unknown> = {}) => ({
  name: "sUSDe", protocol: "Ethena", chainId: 1, address: A(1), pt: `1-${A(2)}`, expiry: "2027-12-24T00:00:00.000Z", timestamp: "2026-12-10T00:00:00.000Z", categoryIds: ["stables", "rwa"],
  details: { liquidity: 3.8e6, impliedApy: 0.1, underlyingApy: 0.05, aggregatedApy: 0.051, maxBoostedApy: 0.053, swapFeeApy: 0.0001, pendleApy: 0.001, ytFloatingApy: -0.35, ...details }, ...over,
});

describe("fixed-rate markets", () => {
  it("turns a yearly rate into an amount on the end date", () => {
    expect(atRate(1000, 10, 365)).toBeCloseTo(1100);
    // Yield only, sUSDe on Monad on 24 Dec 2026: $1 controls $231 for 35 days, the rate is 5.23%, and Pendle keeps 5% of the yield.
    const byHand = 1000 * 231 * (1.0523 ** (35 / 365) - 1) * 0.95;
    expect(Math.abs(atRate(1000, 112, 35)! - byHand)).toBeLessThan(5);
    expect(atRate(1000, -34, 14)!).toBeLessThan(1000);
    expect(atRate(1000, null, 14)).toBeNull();
  });
  it("reads one market, with rates in percent and the days left", () => {
    const [m] = parseFixed({ markets: [row()] }, NOW);
    expect(m).toMatchObject({ id: `1-${A(1)}`, chain: "Ethereum", name: "sUSDe", by: "Ethena", ends: "2027-12-24", days: 365, kinds: ["stable", "rwa"], liquidity: 3.8e6 });
    expect(m.fixed).toBeCloseTo(10);
    expect(m.yieldOnly).toBeCloseTo(-35);
  });
  it("works out what a dollar of yield controls", () => {
    // A year at 10%: the full token costs 1/1.1 today, so the yield costs 0.0909 and a dollar buys eleven.
    expect(parseFixed({ markets: [row()] }, NOW)[0].times).toBeCloseTo(11);
  });
  it("drops markets that have ended, are on a chain we don't list, or are broken", () => {
    const bad = [row({ expiry: "2026-12-24T00:00:00.000Z" }), row({ chainId: 12345 }), row({ address: "javascript:alert(1)" }), row({ pt: "1-nope" }), row({ name: "" }), row({}, { impliedApy: null }), row({}, { impliedApy: NaN }), row({}, { liquidity: undefined }), null, 4];
    expect(parseFixed({ markets: bad }, NOW)).toEqual([]);
    expect(parseFixed(null)).toEqual([]);
    expect(parseFixed({ markets: "down" })).toEqual([]);
  });
  it("shows a missing side rate as missing, not as zero", () => {
    expect(parseFixed({ markets: [row({}, { underlyingApy: undefined })] }, NOW)[0].floating).toBeNull();
  });
  it("never puts a thin market among the highest rates", () => {
    const m = parseFixed({ markets: [row(), row({ address: A(3), name: "thin" }, { liquidity: 20_000, impliedApy: 0.4 }), row({ address: A(4), name: "deep" }, { liquidity: 9e6, impliedApy: 0.04 })] }, NOW);
    expect(highestFixed(m).map((x) => x.name)).toEqual(["sUSDe", "deep"]);
    expect(deepest(m)[0].name).toBe("deep");
  });
  it("lists only markets from the last 45 days as new", () => {
    const m = parseFixed({ markets: [row(), row({ address: A(5), name: "old", timestamp: "2026-08-01T00:00:00Z" })] }, NOW);
    expect(justListed(m, 3, NOW).map((x) => x.name)).toEqual(["sUSDe"]);
  });
});

describe("a fixed-rate quote", () => {
  it("gives a yearly rate that always agrees with the gain or loss", () => {
    expect(yearly(1000, 1100, 365)).toBeCloseTo(10);
    expect(yearly(1000, 991.13, 35)!).toBeLessThan(0);
    expect(yearly(1000, 1002.47, 14)!).toBeCloseTo(6.64, 1);
    expect(yearly(1000, 1000, 14)).toBeCloseTo(0);
    for (const bad of [yearly(1000, null, 14), yearly(1000, 1001, 0), yearly(0, 1, 14)]) expect(bad).toBeNull();
  });
  const market = { pt: { address: A(2), decimals: 18 }, accountingAsset: { symbol: "USDe", price: { usd: 0.999 } } };
  const body = (amount: string, token = A(2)) => ({ routes: [{ outputs: [{ token, amount }], data: { effectiveApy: 0.045 } }] });
  it("says what comes back and what it's worth today", () => {
    const q = parseFixedQuote("1", 1000, "USDC", market, body("1007710000000000000000"), "t");
    expect(q).toMatchObject({ status: "live", get: 1007.71, asset: "USDe", token: "USDC" });
    expect(q.status === "live" && q.worth).toBeCloseTo(1006.7, 1);
  });
  it("gives no number when the answer is empty, broken or for another token", () => {
    for (const b of [null, {}, { routes: [] }, body("oops"), body("1007710000000000000000", A(9))]) expect(parseFixedQuote("1", 1000, "USDC", market, b, "t").status).toBe("unavailable");
    expect(parseFixedQuote("1", 1000, "USDC", null, body("1"), "t").status).toBe("unavailable");
  });
  it("reads token amounts exactly", () => {
    expect(toNumber("1007950127", 6)).toBe(1007.950127);
    expect(toNumber("5", 6)).toBe(0.000005);
    expect(toNumber("12", 0)).toBe(12);
    expect(toNumber("-5", 6)).toBeNull();
  });
  it("only accepts the three sizes we offer", () => {
    expect(parseSize("1000")).toBe(1000);
    for (const x of ["1001", "", null, "1e9", "-100"]) expect(parseSize(x)).toBeNull();
  });
});

describe("floating rates", () => {
  const pool = (over: Record<string, unknown> = {}) => ({ pool: "9f3a6015-5045-4471-ba65-ad3dc7c38269", chain: "BSC", project: "venus-core-pool", symbol: "USDT", stablecoin: true, exposure: "single", apy: 2.27, apyMean30d: 2.4, apyReward: null, tvlUsd: 5.6e7, ...over });
  it("keeps single stablecoin markets on chains we list", () => {
    expect(parseFloating({ data: [pool()] })).toMatchObject([{ where: "Venus", chain: "BNB", symbol: "USDT", rate: 2.27, month: 2.4, rewards: 0 }]);
  });
  it("drops pairs, other chains, tiny markets and broken rows", () => {
    expect(parseFloating({ data: [pool({ exposure: "multi" }), pool({ stablecoin: false }), pool({ chain: "Nowhere" }), pool({ tvlUsd: 100 }), pool({ apy: null }), pool({ pool: "../../x" }), null] })).toEqual([]);
    expect(parseFloating(undefined)).toEqual([]);
  });
});

describe("limiter", () => {
  it("stops after the most calls, per person, until the window passes", () => {
    let t = 0;
    const ok = limiter(2, 100, () => t);
    expect([ok("a"), ok("a"), ok("a"), ok("b")]).toEqual([true, true, false, true]);
    t = 100;
    expect(ok("a")).toBe(true);
  });
  it("tells visitors apart by what the server in front of us says", () => {
    const from = (headers: Record<string, string>) => visitor(new Request("http://x", { headers }));
    expect(from({ "x-forwarded-for": "10.0.0.1, 10.0.0.2" })).toBe("10.0.0.1");
    expect(from({ "x-forwarded-for": "1.1.1.1", "x-real-ip": "2.2.2.2", "do-connecting-ip": "3.3.3.3" })).toBe("3.3.3.3");
    expect(from({})).toBe("unknown");
    expect(from({ "x-real-ip": "9".repeat(500) })).toHaveLength(64);
  });
});
