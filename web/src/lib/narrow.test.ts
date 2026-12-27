import { describe, expect, it } from "vitest";
import { around, EVERY } from "./range";
import { tooNarrow } from "./ranges";

describe("ranges too narrow for auto-rebalance", () => {
  it("holds back a range that somebody could push the price out of for less than the limit", () => {
    for (const p of [0.25, 0.5, 1, 1.4]) expect(tooNarrow(around(600, p), 100), `${p}%`).toBe(true);
    for (const p of [1.6, 5, 10, 50]) expect(tooNarrow(around(600, p), 100), `${p}%`).toBe(false);
  });
  it("asks for a wider range when the limit is higher", () => {
    expect(tooNarrow(around(1, 2), 100)).toBe(false); expect(tooNarrow(around(1, 2), 200)).toBe(true);
  });
  it("leaves every price, and a range with no floor, alone", () => {
    expect(tooNarrow(EVERY, 500)).toBe(false); expect(tooNarrow({ lo: 0, hi: 5 }, 500)).toBe(false);
  });
});
