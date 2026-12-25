import { describe, expect, it } from "vitest";
import { landsOn } from "./swipe";

describe("where a swipe ends", () => {
  it("goes past the middle or springs back", () => {
    expect(landsOn(false, 120, 200, 900)).toBe(true);
    expect(landsOn(false, 80, 200, 900)).toBe(false);
    expect(landsOn(true, -120, 200, 900)).toBe(false);
    expect(landsOn(true, -80, 200, 900)).toBe(true);
  });
  it("follows a quick flick, even a short one", () => {
    expect(landsOn(false, 30, 300, 120)).toBe(true);
    expect(landsOn(true, -30, 300, 120)).toBe(false);
    expect(landsOn(false, 30, 300, 900)).toBe(false);
  });
  it("doesn't take a wobble for a flick, or go the wrong way", () => {
    expect(landsOn(true, 10, 300, 90)).toBe(true);
    expect(landsOn(false, -40, 300, 90)).toBe(false);
    expect(landsOn(true, 40, 300, 90)).toBe(true);
  });
});
