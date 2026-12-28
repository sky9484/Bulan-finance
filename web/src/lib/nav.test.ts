import { describe, expect, it } from "vitest";
import { ALL, NAV, sideAt } from "./nav";

describe("which side of the moon a page is on", () => {
  it("follows the menu's own groups, for a line and for each of its tabs", () => {
    for (const g of NAV) for (const n of g.items.flatMap((x) => [x, ...(x.tabs ?? [])])) expect(sideAt(n.href), n.href).toBe(g.side);
  });
  it("knows a page that isn't in the menu by the one it belongs to", () => {
    expect(sideAt("/app/pools/bnb-usdt")).toBe("defi");
    expect(sideAt("/app/pools/new")).toBe("defi");
    expect(sideAt("/app/funds/money-market")).toBe("tradfi");
    expect(sideAt("/app/manager")).toBe("tradfi");
    expect(sideAt("/app/vault/")).toBe("defi");
  });
  it("gives no side to what is simply yours", () => {
    for (const p of ["/app", "/app/money/send", "/app/sealed", "/app/settings", "/app/profile", "/app/more", "/app/earn", "/app/moon", "/app/moon/family", "/app/both", "/app/both/fit", "/app/both/floor", "/app/papers", "/app/access/apply", "/app/setup", "/app/nowhere"]) expect(sideAt(p), p).toBeUndefined();
  });
  it("covers every screen, so a new one can't be forgotten", () => {
    expect(ALL.flatMap((g) => g.items).filter((n) => sideAt(n.href)).map((n) => n.href)).toEqual(["/app/vault", "/app/yield", "/app/lend", "/app/pools", "/app/loop", "/app/markets", "/app/stocks", "/app/manager"]);
  });
});
