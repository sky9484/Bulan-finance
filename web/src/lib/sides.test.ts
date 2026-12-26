import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Art } from "./art";
import { know } from "./know";
import { ACTIVITY, ALL, lineOf, NAV, SCREENS, TAB_SAYS, TABS, TOOLS } from "./nav";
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
  it("keeps the menu to eleven lines, and every screen that isn't in the top bar or at the foot has one", () => {
    expect(NAV.flatMap((g) => g.items)).toHaveLength(11);
    expect(lineOf("/app/loop")!.label).toBe("Strategies");
    expect(lineOf("/app/certificates")!.label).toBe("Private");
    expect(SCREENS.filter((s) => !lineOf(s.href)).map((s) => s.href)).toEqual([ACTIVITY.href, TOOLS.href, "/app/swap", "/app/profile", "/app/settings", "/app/manager"]);
    // What is Bulan's own has a group of its own, with a whole moon and no side.
    const own = NAV.filter((g) => g.full);
    expect(own.map((g) => [g.title, g.side])).toEqual([["Bulan", undefined]]);
    expect(own[0].items.map((n) => n.label)).toEqual(["Both Sides", "Payday"]);
    // Each tab says what it's for, in a few words.
    const tabs = NAV.flatMap((g) => g.items).flatMap((n) => n.tabs ?? []);
    expect(Object.keys(TAB_SAYS).sort()).toEqual(tabs.map((t) => t.href).sort());
    for (const t of tabs) expect(TAB_SAYS[t.href].length, t.href).toBeLessThan(26);
    // On a phone, DeFi is left of the moon and TradFi is right of it.
    expect(TABS.map((t) => t.label)).toEqual(["Home", "Vaults", "Both Sides", "Funds and bonds", "More"]);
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
