import { describe, expect, it } from "vitest";
import { finishJump, settleTo } from "./settle";

const page = [{ top: 0, height: 900 }, { top: 900, height: 900 }, { top: 1800, height: 1500 }, { top: 3300, height: 900 }];
const go = (y: number, down: boolean) => settleTo(y, 900, page, down);

describe("the scroll rule", () => {
  it("finishes one notch of the wheel at the next section", () => {
    expect(go(120, true)).toBe(900);
    expect(go(780, false)).toBe(0);
  });
  it("undoes a small nudge", () => {
    expect(go(40, true)).toBe(0);
    expect(go(870, false)).toBe(900);
  });
  it("stays put when a section already fills the window", () => {
    expect(go(0, true)).toBeNull();
    expect(go(900, false)).toBeNull();
    expect(go(1799, true)).toBeNull();
  });
  it("lets people read a section taller than the window", () => {
    expect(go(2100, true)).toBeNull();
    expect(go(2400, false)).toBeNull();
    expect(go(2600, true)).toBe(3300);
    expect(go(3100, false)).toBe(2400);
  });
  it("leaves the last section alone", () => {
    expect(go(3500, true)).toBeNull();
    expect(settleTo(10, 900, [], true)).toBeNull();
  });
});

describe("a clicked link", () => {
  it("carries on to its section when it was stopped on the way", () => {
    expect(finishJump(903, 1800, 5000)).toBe(1800);
    expect(finishJump(1700, 900, 5000)).toBe(900);
  });
  it("is done once the section is at the top", () => {
    expect(finishJump(1800, 1800, 5000)).toBeNull();
    expect(finishJump(1799, 1800.4, 5000)).toBeNull();
  });
  it("accepts the end of the page when the section can't reach the top", () => {
    expect(finishJump(4000, 5600, 5000)).toBe(5000);
    expect(finishJump(5000, 5600, 5000)).toBeNull();
  });
});
