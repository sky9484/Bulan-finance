import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Art } from "./art";
import { know } from "./know";
import { NAV } from "./nav";
import { SIDES } from "./products";

describe("two sides of the moon", () => {
  it("puts every product on one side only, named the same everywhere", () => {
    const sides = NAV.filter((g) => g.side);
    expect(sides.map((g) => g.title)).toEqual([SIDES.defi.name, SIDES.tradfi.name]);
    const all = NAV.flatMap((g) => g.items.map((n) => n.href));
    expect(new Set(all).size).toBe(all.length);
    expect(sides[0].items.map((n) => n.href)).toEqual(["/app/vault", "/app/yield", "/app/lend", "/app/loop", "/app/pools", "/app/swap"]);
    expect(sides[1].items.map((n) => n.href)).toEqual(["/app/markets", "/app/stocks"]);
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
