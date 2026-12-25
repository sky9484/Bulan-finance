import { beforeEach, describe, expect, it, vi } from "vitest";
import { nextAfter, SCREENS } from "./nav";
import { forgetPages, recentPages, visited } from "./recent";
import { tally } from "./ranges";
import { coinFor } from "./swapStore";
import { NOTHING_SEEN, rangeNews } from "./watch";

const kept = new Map<string, string>();
beforeEach(() => { kept.clear(); vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) }); });

describe("the pages opened last", () => {
  it("keeps six, the newest first, each once", () => {
    ["/app", "/app/vault", "/app/pools/bnb-usdt", "/app/vault/", "/app/lend", "/app/loop", "/app/swap", "/app/stocks"].forEach(visited);
    expect(recentPages()).toEqual(["/app/stocks", "/app/swap", "/app/loop", "/app/lend", "/app/vault", "/app/pools/bnb-usdt"]);
    forgetPages(); expect(recentPages()).toEqual([]);
  });
  it("keeps pages only: no search text, no address, nothing from outside the app", () => {
    ["/app/vault?amount=5", "/questions", "https://evil.example/app", "/app/pools/0x000000000000000000000000000000000000dEaD", "/app/a/b/c"].forEach(visited);
    expect(recentPages()).toEqual([]);
    for (const bad of ["{", "3", '"x"', '[1,"javascript:alert(1)","/app/vault"]']) { kept.set("bulan.recent.v1", bad); expect(recentPages()).toEqual(bad.startsWith("[") ? ["/app/vault"] : []); }
  });
  it("still works where nothing can be saved", () => {
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); }, removeItem: () => { throw new Error("blocked"); } });
    visited("/app/vault"); forgetPages(); expect(recentPages()).toEqual([]);
  });
});

describe("your ranges in one pool", () => {
  it("says how they're doing, the worst first", () => {
    expect([["in"], ["edge"], ["out"], ["in", "in"], ["in", "in", "in"], ["in", "edge", "out"], ["out", "out"], ["edge", "edge", "in"]].map((x) => tally(x as never))).toEqual([
      "It’s earning.", "It’s earning, but nearly out.", "It isn’t earning now.", "Both are earning.", "All of them are earning.", "1 isn’t earning, 1 is nearly out.", "2 aren’t earning.", "2 are nearly out.",
    ]);
  });
  it("news about a range knows the page that shows it, and which one it is", () => {
    const now = { id: "7", pair: "BNB/USDT", spot: "out", away: 3, helped: false } as const, { news } = rangeNews({ ...NOTHING_SEEN, ranges: { 7: { pair: "BNB/USDT", spot: "in", told: 0 } } }, [now], 1e12, false);
    expect(news).toHaveLength(1); expect(news[0]).toMatchObject({ key: "range-7", href: "/app/pools", page: "/app/pools/bnb-usdt" });
    expect(SCREENS.some((s) => s.href === news[0].href)).toBe(true);
  });
});

describe("the quick ways", () => {
  it("opens the swap window on the coin the page works with", () => {
    expect(["/app/loop", "/app/lend", "/app/vault", "/app/funds/money-market", "/app/pools/bnb-usdt", "/app", "/app/stocks"].map(coinFor)).toEqual(["USDC", "USDC", "tUSDT", "tUSDT", "tUSDT", "BUSD", "BUSD"]);
  });
  it("offers a next step after anything that moves money, and only to pages that exist", () => {
    const real = new Set(SCREENS.map((s) => s.href));
    for (const s of SCREENS) { const n = nextAfter(s.href); if (n) { expect(real.has(n.href), n.href).toBe(true); expect(n.href).not.toBe(s.href); expect(n.name.length).toBeLessThan(20); } }
    expect(nextAfter("/app/money")!.href).toBe("/app/vault"); expect(nextAfter("/app/money/send")!.href).toBe("/app"); expect(nextAfter("/app/funds/money-market")!.href).toBe("/app");
    expect(["/app", "/app/settings", "/app/manager", "/app/setup", "/app/profile"].map(nextAfter)).toEqual([null, null, null, null, null]);
  });
});
