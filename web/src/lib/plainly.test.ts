import { describe, expect, it } from "vitest";
import { deployment } from "./deployment";
import { isDust } from "./plainly";
import { VENUS } from "./venus";

describe("a permission too small to use", () => {
  const usdt = deployment.stable, usdc = VENUS.USDC.underlying;
  it("leaves out the hair a pool didn’t take", () => {
    expect(isDust(usdt, 0n)).toBe(true);
    expect(isDust(usdt, 2n)).toBe(true);
    expect(isDust(usdt, 10n ** 12n - 1n)).toBe(true);
  });
  it("still lists anything from a millionth of a coin", () => {
    expect(isDust(usdt, 10n ** 12n)).toBe(false);
    expect(isDust(usdt, 2n ** 256n - 1n)).toBe(false);
  });
  it("counts in the coin’s own decimals", () => {
    expect(isDust(usdc, 0n)).toBe(true);
    expect(isDust(usdc, 1n)).toBe(false);
  });
  it("treats a coin it doesn’t know like most coins", () => {
    expect(isDust("0x000000000000000000000000000000000000dEaD", 2n)).toBe(true);
    expect(isDust("0x000000000000000000000000000000000000dEaD", 10n ** 18n)).toBe(false);
  });
});
