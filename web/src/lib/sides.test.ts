import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Art } from "./art";
import { know } from "./know";
import { ACTIVITY, ALL, LEADS, lineOf, NAV, SCREENS, SIDE_HOME, tabAt, TABS, TOOLS, upFrom } from "./nav";
import { SIDES } from "./products";

describe("two sides of the moon", () => {
  it("puts every product on one side only, named the same everywhere", () => {
    const sides = NAV.filter((g) => g.side);
    expect(sides.map((g) => g.title)).toEqual([SIDES.defi.name, SIDES.tradfi.name]);
    const all = SCREENS.map((n) => n.href);
    expect(new Set(all).size).toBe(all.length);
    expect(ALL.find((g) => g.title === "DeFi")!.items.map((n) => n.href)).toEqual(["/app/vault", "/app/yield", "/app/lend", "/app/pools", "/app/loop"]);
    expect(sides[1].items.map((n) => n.href)).toEqual(["/app/markets", "/app/stocks"]);
  });
  it("keeps the menu to eleven lines, and every screen that isn't at the foot or behind More has one", () => {
    expect(NAV.flatMap((g) => g.items)).toHaveLength(11);
    expect(lineOf("/app/loop")!.label).toBe("Pools and Multiply");
    expect(lineOf("/app/certificates")!.label).toBe("Private and proof");
    expect(SCREENS.filter((s) => !lineOf(s.href)).map((s) => s.href)).toEqual([ACTIVITY.href, TOOLS.href, "/app/swap", "/app/profile", "/app/settings", "/app/manager", SIDE_HOME.defi.href, SIDE_HOME.tradfi.href]);
    expect(NAV.map((g) => g.title)).toEqual(["Your wallet", "Earn", "DeFi", "TradFi", "Yours only"]);
    expect(NAV.filter((g) => g.full).map((g) => g.items.map((n) => n.label))).toEqual([["Savings and payday", "Both Sides"]]);
    expect(TABS.map((t) => t.label)).toEqual(["Home", "DeFi", "Both Sides", "TradFi", "More"]);
  });
  it("puts no more than two choices at the top of a page. The rest are rows that lead there, with a way back", () => {
    for (const n of NAV.flatMap((g) => g.items)) if (n.tabs && n.tabs.length > 2) {
      expect(LEADS[n.href].map(([h]) => h), n.label).toEqual(n.tabs.slice(1).map((t) => t.href));
      for (const t of n.tabs.slice(1)) expect(upFrom(t.href)).toBe(n.tabs[0]);
      expect(upFrom(n.href)).toBeUndefined();
    }
    expect(upFrom("/app/yield")).toBeUndefined();
    for (const g of ALL) if ("side" in g && g.side) expect(LEADS[SIDE_HOME[g.side].href].map(([h]) => h)).toEqual(g.items.map((n) => n.href));
    for (const [href, does, says] of Object.values(LEADS).flat()) { expect(SCREENS.some((x) => x.href === href), href).toBe(true); expect(does.length).toBeLessThan(22); expect(says.length, says).toBeLessThan(44); }
  });
  it("lights the right tab on a phone", () => {
    expect(["/app", "/app/lend", "/app/pools/bnb-usdt", "/app/defi", "/app/both/fit", "/app/funds/money-market", "/app/tradfi", "/app/sealed", "/app/earn", "/app/settings"].map(tabAt))
      .toEqual(["/app", "/app/defi", "/app/defi", "/app/defi", "/app/both", "/app/tradfi", "/app/tradfi", "/app/more", "/app/more", "/app/more"]);
  });
  it("explains TradFi in plain words", () => expect(JSON.stringify(know("what is tradfi"))).toMatch(/funds, bonds and banks/));
});

describe("the logo", () => {
  const path = (s: string) => s.match(/ d="(M-49[^"]+)"/)?.[1];
  it("is the same shape in the tab, in the brand file and in every drawing", () => {
    const shape = path(Art.moon());
    expect(shape).toBeTruthy();
    expect(path(readFileSync("src/app/icon.svg", "utf8"))).toBe(shape);
    expect(path(readFileSync("public/brand/bulan.svg", "utf8"))).toBe(shape);
  });
});
