import { describe, expect, it } from "vitest";
import { reach } from "./sealed";

const ONE = 1_000_000n, coin = (sealed: bigint | undefined, plain?: bigint) => ({ value: sealed, plainBalance: plain === undefined ? undefined : plain * 10n ** 18n, places: 18 });

describe("sealing on the way to a private order", () => {
  it("seals only what's missing", () => {
    expect(reach(coin(100n * ONE, 50n), 120n * ONE)).toEqual({ sealed: 100n * ONE, plain: 50n * ONE, all: 150n * ONE, short: 20n * ONE });
    expect(reach(coin(0n, 250n), 250n * ONE).short).toBe(250n * ONE);
  });
  it("seals nothing when there's enough already, or no amount yet", () => {
    expect(reach(coin(100n * ONE, 50n), 100n * ONE).short).toBe(0n);
    expect(reach(coin(100n * ONE, 50n), null).short).toBe(0n);
  });
  it("promises nothing while the sealed balance is still closed", () => {
    expect(reach(coin(undefined, 50n), 10n * ONE)).toMatchObject({ all: undefined, short: 0n });
    expect(reach(coin(5n * ONE), 10n * ONE)).toMatchObject({ plain: 0n, all: 5n * ONE });
  });
  it("never counts dust too small to seal", () => {
    expect(reach({ value: 0n, plainBalance: 999_999_999_999n, places: 18 }, ONE).plain).toBe(0n);
  });
});
