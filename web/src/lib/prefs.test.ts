import { describe, expect, it } from "vitest";
import { cleanPrefs, DEFAULTS } from "./prefs";

describe("saved settings", () => {
  it("falls back to the defaults for anything it doesn't know", () => {
    expect(cleanPrefs(null)).toEqual(DEFAULTS);
    expect(cleanPrefs("dark")).toEqual(DEFAULTS);
    expect(cleanPrefs({ theme: "neon", slip: 9000, review: "no", menu: 1 })).toEqual(DEFAULTS);
  });
  it("keeps every valid choice", () => {
    const mine = { theme: "dark", menu: "small", review: false, hide: true, slip: 300, side: "shariah", calm: true, readChart: false, seeWallet: true, keepChat: false };
    expect(cleanPrefs({ ...mine, extra: "x" })).toEqual(mine);
  });
  it("never lets a swap limit be opened by hand", () => expect(cleanPrefs({ slip: 10_000 }).slip).toBe(DEFAULTS.slip));
});
