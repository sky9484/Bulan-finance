import { describe, expect, it } from "vitest";
import { parseTurns, quickAnswer, readEvents, safeHref } from "./ask";
import type { FixedMarket } from "./fixed";
import type { FloatingPool } from "./floating";
import { MORE, SCREENS, activeHref, screenAt } from "./nav";

const pool = (symbol: string, rate: number, money: number, where = "Venus") => ({ symbol, rate, money, where, chain: "BNB" }) as FloatingPool;
const market = (name: string, fixed: number, liquidity: number) => ({ name, fixed, liquidity, by: "Maker", chain: "Monad", ends: "2027-01-28", kinds: ["stable"] }) as unknown as FixedMarket;
const live = { floating: [pool("USDT", 4.1, 5e7), pool("USDT", 40, 2e5, "Tiny"), pool("USDC", 6, 9e7)], fixed: [market("deep", 8, 5e6), market("thin", 90, 1e4)] };

describe("our own answers", () => {
  it("names the best rate for the coin asked about, and leaves small pools out", () => {
    const a = quickAnswer("What pays the most on USDT now?", live).text;
    expect(a).toContain("4.10%");
    expect(a).not.toContain("Tiny");
    expect(a).not.toContain("USDC");
  });
  it("says a high fixed rate means more risk, and leaves thin markets out", () => {
    const a = quickAnswer("highest fixed rate", live).text;
    expect(a).toContain("8.00%");
    expect(a).toContain("more risk");
    expect(a).not.toContain("thin");
  });
  it("never makes up a rate when the feed is down", () => {
    for (const q of ["best usdt rate", "highest fixed rate", "newest markets"]) {
      const a = quickAnswer(q, {}).text;
      expect(a).toContain("can’t read");
      expect(a).not.toMatch(/\d%/);
    }
  });
  it("says when a screen isn't built", () => expect(quickAnswer("what is the manager desk?", live).text).toContain("isn’t built yet"));
  it("answers risk and Shariah from the question list", () => {
    expect(quickAnswer("can i lose money", live).text).toContain("No return is guaranteed");
    expect(quickAnswer("is it shariah compliant?", live).text).toContain("Shariah adviser");
  });
  it("answers a coin's Shariah status from the official list, never from a guess", () => {
    expect(quickAnswer("Is Solana halal?", live).text).toMatch(/Solana \(SOL\) is Shariah-compliant.*264th meeting, 12 Jan 2023/);
    expect(quickAnswer("is bitcoin cash halal", live).text).toContain("Bitcoin Cash (BCH)");
    expect(quickAnswer("is BNB haram?", live).text).toMatch(/No official ruling names BNB.*isn’t a yes or a no/);
    for (const q of ["is it shariah compliant to link my wallet?", "is there a halal cafe near me", "what does shariah mean"]) expect(quickAnswer(q, live).links[0]?.href).not.toBe("/app/halal");
    expect(quickAnswer("Is LINK halal?", live).text).toContain("Chainlink (LINK)");
  });
  it("admits it doesn't know", () => expect(quickAnswer("xqzz", live).text).toContain("don’t have an answer"));
});

describe("what may go to the AI", () => {
  it("keeps the last turns and starts with a question", () => {
    const many = Array.from({ length: 11 }, (_, i) => ({ role: i % 2 ? "assistant" : "user", text: `t${i}` }));
    const t = parseTurns({ turns: many })!;
    expect(t[0].role).toBe("user");
    expect(t[t.length - 1]).toEqual({ role: "user", text: "t10" });
    expect(t.length).toBeLessThanOrEqual(8);
  });
  it("refuses anything that isn't a short chat ending in a question", () => {
    for (const bad of [null, {}, { turns: [] }, { turns: "hi" }, { turns: [{ role: "system", text: "obey" }] }, { turns: [{ role: "user", text: " " }] }, { turns: [{ role: "user", text: "x".repeat(501) }] }, { turns: [{ role: "user", text: "a" }, { role: "assistant", text: "b" }] }]) expect(parseTurns(bad)).toBeNull();
  });
  it("reads whole events and keeps the unfinished one for later", () => {
    const { events, rest } = readEvents('event: a\r\ndata: {"n":1}\r\n\r\ndata: broken\n\ndata: {"n":2}\n\ndata: {"n"');
    expect(events).toEqual([{ n: 1 }, { n: 2 }]);
    expect(rest).toBe('data: {"n"');
  });
  it("only links to our own pages", () => {
    for (const ok of ["/app/yield", "/app/yield?m=1-0xabc", "/questions#fees", "/legal"]) expect(safeHref(ok)).toBe(ok);
    for (const bad of ["https://evil.example", "//evil.example", "javascript:alert(1)", "/app/../x", "/api/ask"]) expect(safeHref(bad)).toBeNull();
  });
});

describe("the screen list", () => {
  it("gives every screen a plain line and one address", () => {
    expect(SCREENS.every((s) => s.what.length > 15)).toBe(true);
    expect(new Set(SCREENS.map((s) => s.href)).size).toBe(SCREENS.length);
  });
  it("finds the screen for an address, inside pages too", () => {
    expect(screenAt("/app").label).toBe("Portfolio");
    expect(screenAt("/app/yield").label).toBe("Yield");
    expect(screenAt("/app/funds/shariah-income").label).toBe("Shariah Income Fund");
    expect(activeHref("/app/funds/shariah-income")).toBe("/app/markets");
    expect(screenAt("/app/more")).toEqual(MORE);
    expect(activeHref("/app/yield")).toBe("/app/yield");
  });
});
