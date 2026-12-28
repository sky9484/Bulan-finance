import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { picOf } from "./coinPics";
import { lifiCoins, POPULAR } from "./coinsIn";
import { COINS } from "./halal";
import { COINS3 } from "./pool3";
import { COIN_IDS } from "./swap";
import { COIN_HOMES, TREASURIES } from "./treasuries";
import { VAULTS } from "./vaults";

const file = (p: string) => `public${p}`;
describe("coin logos", () => {
  it("has a real picture for every coin the app itself names", () => {
    const pools = [...readFileSync("src/lib/pools.ts", "utf8").matchAll(/^ {2}"0x[0-9a-f]{40}": \{ sym: "(\w+)"/gm)].map((m) => m[1]);
    expect(pools.length).toBeGreaterThan(10);
    const all = [...pools, ...COINS.map((c) => c.sym), ...Object.values(COINS3).map((c) => c.sym), ...COIN_IDS, ...COIN_HOMES.map((h) => h.coin), ...TREASURIES.map((t) => t.symbol), ...VAULTS.map((v) => v.sym), ...POPULAR.map((k) => k.split(":")[1]), ...lifiCoins().map((c) => c.symbol)];
    expect(all.filter((s) => { const p = picOf(s); return !p || !existsSync(file(p)); })).toEqual([]);
  });
  it("points only at files that are there, each a webp, and keeps no file nobody uses", () => {
    const used = new Set([...readFileSync("src/lib/coinPics.ts", "utf8").matchAll(/: "([a-z0-9-]+)"/g)].map((m) => `${m[1]}.webp`)), have = readdirSync("public/coins");
    expect([...used].filter((f) => !have.includes(f))).toEqual([]);
    expect(have.filter((f) => !used.has(f))).toEqual([]);
    for (const f of have) expect(readFileSync(`public/coins/${f}`).subarray(8, 12).toString()).toBe("WEBP");
  });
  it("never lends a real coin's logo to a pasted one with the same name", () => {
    expect(picOf("USDT")).toBe("/coins/tether.webp");
    expect(picOf("USDT", false)).toBeNull();
  });
  it("tells apart names that differ only in capitals, shows test coins as the real one, and leaves the unknown alone", () => {
    expect(picOf("wBTC")).not.toBe(picOf("WBTC"));
    expect([picOf("tUSDT"), picOf("tBNB")]).toEqual([picOf("USDT"), picOf("BNB")]);
    expect([picOf("NOPE"), picOf("constructor"), picOf("")]).toEqual([null, null, null]);
  });
});
