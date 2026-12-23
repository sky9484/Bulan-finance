import { describe, expect, it } from "vitest";
import { checkUse, COINS, parseCoins, rulingText, statusOf, USES } from "./halal";

const coin = (s: string) => COINS.find((c) => c.sym === s)!;

describe("halal check", () => {
  it("lists exactly the 15 coins the SC's council has ruled on, and the 8 it lists without a status", () => {
    expect(COINS.filter((c) => c.ruling).map((c) => `${c.sym} ${c.ruling!.meeting} ${c.ruling!.date}`)).toEqual([
      "BTC 234 20 Jul 2020", "ETH 234 20 Jul 2020", "XRP 234 20 Jul 2020", "LTC 234 20 Jul 2020", "BCH 247 23 Aug 2021", "SOL 264 12 Jan 2023", "ADA 264 12 Jan 2023",
      "LINK 265 9 Feb 2023", "UNI 265 9 Feb 2023", "POL 271 10 Aug 2023", "AVAX 271 10 Aug 2023", "DOT 279 16 May 2024", "ATOM 279 16 May 2024", "WLD 280 11 Jun 2024", "XLM 286 10 Dec 2024",
    ]);
    expect(COINS.filter((c) => c.listed).map((c) => c.sym)).toEqual(["SNX", "MKR", "CRV", "AAVE", "NEAR", "ALGO", "HBAR", "GRT"]);
    expect(COINS.some((c) => c.ruling && c.listed)).toBe(false);
    expect(new Set(COINS.map((c) => c.cg)).size).toBe(COINS.length);
  });
  it("never gives a status of its own", () => {
    for (const s of ["BNB", "USDT", "USDC", "BTCB", "wBETH", "sUSDe"]) expect(statusOf(coin(s))).toBe("No ruling");
    expect(statusOf(coin("AAVE"))).toBe("Listed, no ruling");
    for (const c of COINS) for (const [u] of USES) expect(checkUse(c, u).title + checkUse(c, u).why.join(" ")).not.toMatch(/haram|not halal|is halal/i);
  });
  it("only calls a coin ruled on when the council has, and never for a loan", () => {
    for (const c of COINS) {
      expect(checkUse(c, "hold").tone).toBe(c.ruling ? "ruled" : "none");
      for (const u of ["lend", "multiply"] as const) expect(checkUse(c, u).tone).toBe("interest");
      expect(checkUse(c, "pool").tone).toBe("none");
    }
  });
  it("says a copy isn't the coin the ruling names", () => {
    expect(coin("BTCB").note).toMatch(/no ruling names the copy/);
    expect(coin("POL").note).toMatch(/names Polygon \(MATIC\)/);
  });
  it("adds the currency rule only when swapping a coin backed by money", () => {
    expect(checkUse(coin("USDT"), "swap").why.join(" ")).toMatch(/currency exchange rules/);
    expect(checkUse(coin("USDT"), "hold").why.join(" ")).not.toMatch(/currency/);
    expect(checkUse(coin("BNB"), "swap").why.join(" ")).not.toMatch(/currency/);
  });
  it("writes the meeting the way people say it", () => {
    expect(rulingText({ meeting: 271, date: "10 Aug 2023" })).toBe("271st meeting, 10 Aug 2023");
    expect(rulingText({ meeting: 212, date: "x" })).toBe("212th meeting, x");
  });
  it("leaves a missing price empty", () => {
    const q = parseCoins({ bitcoin: { usd: 47034, usd_market_cap: 9e11, last_updated_at: 100 } }, 120);
    expect(q[0]).toMatchObject({ ticker: "BTC", price: 47034 });
    expect(q[1].price).toBeNull();
  });
});
