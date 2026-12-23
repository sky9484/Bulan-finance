import { describe, it, expect } from "vitest";
import { fmtAmount, parseAmount, withSlippage, fmtPct, ago } from "./format";
import { dailyRates, summarizeChart, MARKETS } from "./yields";
import { parseCmc } from "./coinmarketcap";
import { parseTrades } from "./server/prices";
import { parseStocks, parseAssets, STOCKS } from "./stocks";
import { decodeRound, reconcile, ATLAS_FEEDS } from "./atlas";

describe("daily rates for the chart", () => {
  const p = (timestamp: unknown, apy: unknown) => ({ timestamp, apy });
  it("keeps the last reading of each day, oldest first", () => {
    const body = { data: [p("2026-12-22T01:00:00Z", 2.4), p("2026-12-21T01:00:00Z", 2.5), p("2026-12-22T23:00:00Z", 2.27)] };
    expect(dailyRates(body)).toEqual([{ day: "2026-12-21", apy: 2.5 }, { day: "2026-12-22", apy: 2.27 }]);
  });
  it("returns only the days asked for", () => {
    const data = Array.from({ length: 9 }, (_, i) => p(`2026-12-0${i + 1}T00:00:00Z`, i));
    expect(dailyRates({ data }, 3).map((x) => x.day)).toEqual(["2026-12-07", "2026-12-08", "2026-12-09"]);
  });
  it("skips broken readings and never invents one", () => {
    expect(dailyRates({ data: [p("2026-12-22T01:00:00Z", null), p(null, 2), p("2026-12-20T01:00:00Z", Infinity), null] })).toEqual([]);
    expect(dailyRates(null)).toEqual([]);
    expect(dailyRates({ data: "down" })).toEqual([]);
  });
});

describe("format", () => {
  it("formats 18-decimal amounts without rounding up", () => {
    expect(fmtAmount(1234567890000000000000n)).toBe("1,234.56");
    expect(fmtAmount(undefined)).toBe("—");
  });
  it("parses only positive numbers", () => {
    expect(parseAmount("1,000.5")).toBe(1000500000000000000000n);
    expect(parseAmount("0")).toBeNull();
    expect(parseAmount("-1")).toBeNull();
    expect(parseAmount("abc")).toBeNull();
    expect(parseAmount("1.0000000000000000001")).toBeNull();
  });
  it("applies a slippage buffer", () => {
    expect(withSlippage(10_000n)).toBe(9_950n);
  });
  it("handles missing percentages and ages", () => {
    expect(fmtPct(null)).toBe("—");
    expect(ago(100, 160)).toBe("1 min ago");
  });
});

describe("yields", () => {
  const src = MARKETS[0];
  it("summarizes the latest point and a 30-day average", () => {
    const body = { status: "success", data: [
      { timestamp: "2026-11-24T00:00:00Z", apy: 4.0, apyBase: 4.0, tvlUsd: 100 },
      { timestamp: "2026-11-25T00:00:00Z", apy: 5.0, apyBase: 4.5, tvlUsd: 200 },
    ] };
    const y = summarizeChart(src, body);
    expect(y.status).toBe("live");
    expect(y.apy).toBe(5);
    expect(y.apy30d).toBe(4.5);
    expect(y.tvlUsd).toBe(200);
  });
  it("marks a market unavailable instead of inventing a number", () => {
    expect(summarizeChart(src, { data: [] }).status).toBe("unavailable");
    expect(summarizeChart(src, null).apy).toBeNull();
    expect(summarizeChart(src, { data: [{ timestamp: "x", apy: null, tvlUsd: 1 }] }).status).toBe("unavailable");
  });
});

describe("stocks and assets", () => {
  it("maps CoinGecko rows to quotes and flags stale or missing ones", () => {
    const now = 1_800_000_000;
    const body = {
      [STOCKS[0].cg]: { usd: 356.07, usd_24h_change: 0.75, usd_market_cap: 13e6, last_updated_at: now - 24 },
      [STOCKS[1].cg]: { usd: 150.5, last_updated_at: now - 7200 },
      [STOCKS[2].cg]: { usd: "oops" },
    };
    const q = parseStocks(body, now);
    expect(q[0]).toMatchObject({ ticker: "AAPL", price: 356.07, change24h: 0.75, stale: false });
    expect(q[1].stale).toBe(true);
    expect(q[2].price).toBeNull();
    expect(q[3].price).toBeNull();
    expect(q).toHaveLength(STOCKS.length);
  });
  it("maps CoinMarketCap rows by id, in either shape it answers with", () => {
    const now = Date.parse("2026-12-24T00:10:00Z") / 1000;
    const usd = (price: unknown, last_updated = "2026-12-24T00:09:00Z") => [{ symbol: "USD", price, percent_change_24h: 1.5, market_cap: 9e6, last_updated }];
    const label = (s: (typeof STOCKS)[number]) => ({ ticker: s.ticker, name: s.name });
    const id = (n: number) => STOCKS[n].cmc;
    const q = parseCmc(STOCKS, { data: [{ id: 16493, symbol: "METAB", quote: usd(9) }, { id: id(0), quote: usd(341.98) }, { id: id(1), quote: usd(139, "2026-12-23T00:00:00Z") }, { id: id(2), quote: usd(null) }] }, now, label);
    expect(q[0]).toMatchObject({ ticker: "AAPL", price: 341.98, change24h: 1.5, stale: false });
    expect(q[1].stale).toBe(true);
    expect(q[2].price).toBeNull();
    // A dead coin shares META's symbol. It must never be used.
    expect(q.find((x) => x.ticker === "META")!.price).toBeNull();
    expect(parseCmc(STOCKS, { data: { [id(0)]: { id: id(0), quote: { USD: usd(5)[0] } } } }, now, label)[0].price).toBe(5);
    expect(parseCmc(STOCKS, { status: { error_code: 1022 } }, now, label).every((x) => x.price === null && x.stale)).toBe(true);
  });
  it("reads the last trade for our shares only", () => {
    const t = parseTrades([{ symbol: "AAPLBUSDT", lastPrice: "342.10", priceChangePercent: "0.5", quoteVolume: "1000", closeTime: 1_798_070_400_000 }, { symbol: "DOGEUSDT", lastPrice: "1", priceChangePercent: "0", quoteVolume: "1", closeTime: 1 }, { symbol: "NVDABUSDT", lastPrice: "0", priceChangePercent: "0", quoteVolume: "0", closeTime: 1 }]);
    expect(Object.keys(t)).toEqual(["AAPL"]);
    expect(t.AAPL.price).toBe(342.1);
    expect(parseTrades({ code: -1 })).toEqual({});
  });
  it("never invents a price when the body is empty", () => {
    expect(parseAssets(null, 1).every((a) => a.price === null && a.stale)).toBe(true);
  });
});

describe("atlas on-chain prices", () => {
  const now = 1_800_000_000;
  const e18 = (n: number) => BigInt(Math.round(n * 1e6)) * 10n ** 12n;
  it("decodes an 18-decimal round and flags staleness", () => {
    const fresh = decodeRound("AAPL", [1n, e18(355.66), 0n, BigInt(now - 600), 1n], now);
    expect(fresh.price).toBeCloseTo(355.66, 6);
    expect(fresh.stale).toBe(false);
    expect(decodeRound("AAPL", [1n, e18(355.66), 0n, BigInt(now - 7 * 3600), 1n], now).stale).toBe(true);
  });
  it("rejects non-positive answers and missing timestamps", () => {
    expect(decodeRound("AAPL", [1n, 0n, 0n, BigInt(now), 1n], now).price).toBeNull();
    expect(decodeRound("AAPL", [1n, -5n, 0n, BigInt(now), 1n], now).price).toBeNull();
    expect(decodeRound("AAPL", [1n, e18(1), 0n, 0n, 1n], now).price).toBeNull();
    expect(decodeRound("AAPL", null, now).price).toBeNull();
  });
  it("uses on-chain as price of record and off-chain as witness", () => {
    const on = decodeRound("AAPL", [1n, e18(100), 0n, BigInt(now - 60), 1n], now);
    expect(reconcile(on, 100.5).status).toBe("verified");
    expect(reconcile(on, 101.5).status).toBe("check");
    expect(reconcile(on, 103).status).toBe("disagree");
    expect(reconcile(on, null).status).toBe("onchain-only");
    expect(reconcile(on, 100.2, 103).status).toBe("disagree");
    expect(reconcile(on, null, 100.2).status).toBe("verified");
    expect(reconcile(undefined, 100).status).toBe("offchain-only");
    expect(reconcile(undefined, null).status).toBe("unavailable");
    const stale = decodeRound("AAPL", [1n, e18(100), 0n, BigInt(now - 7 * 3600), 1n], now);
    expect(reconcile(stale, 100).status).toBe("offchain-only");
  });
  it("covers every listed stock", () => {
    for (const s of STOCKS) expect(ATLAS_FEEDS[s.ticker]).toBeDefined();
  });
});
