import { describe, expect, it } from "vitest";
import { rail } from "./rail";

const points = (d: string) => [...d.matchAll(/-?\d+(\.\d+)?/g)].map((m) => Number(m[0]));
describe("the line between a card and the picture", () => {
  it("leaves the card level and arrives level", () => {
    expect(rail(0, 10, 40, 100, 90)).toBe("M0 10H24Q40 10 40 26V74Q40 90 56 90H100");
  });
  it("works upwards and from right to left too", () => {
    expect(rail(100, 90, 60, 0, 10)).toBe("M100 90H76Q60 90 60 74V26Q60 10 44 10H0");
  });
  it("is one straight line when both ends are at the same height", () => {
    expect(rail(0, 10, 40, 100, 10.4)).toBe("M0 10L100 10.4");
  });
  it("shrinks its corners instead of overshooting", () => {
    const d = rail(0, 0, 40, 100, 10);
    expect(d).toBe("M0 0H35Q40 0 40 5V5Q40 10 45 10H100");
    expect(points(rail(0, 0, 6, 100, 60)).every((v) => v >= 0)).toBe(true);
  });
});
