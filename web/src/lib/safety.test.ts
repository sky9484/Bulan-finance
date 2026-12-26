import { beforeEach, describe, expect, it, vi } from "vitest";
import { CANT_CHECK, cleanSafety, cleanWord, getSafety, movedToday, NO_RULES, noteMoved, overLimit, type Safety, setSafety, STRONG, weaker } from "./safety";

const ME = "0x1111111111111111111111111111111111111111", YOU = "0x2222222222222222222222222222222222222222", T = 1_800_000_000_000, HOUR = 3600_000;
const s = (x: Partial<Safety> = {}): Safety => ({ ...NO_RULES, ...x });
beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal("window", {});
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); }, removeItem: (k: string) => { kept.delete(k); } });
});

describe("rules people set for themselves", () => {
  it("counts a stricter rule as safer, and anything looser as weaker", () => {
    expect(weaker(s(), s({ ...STRONG, word: "Durian" }))).toEqual([]);
    expect(weaker(s({ perMove: 1000 }), s({ perMove: 100 }))).toEqual([]);
    expect(weaker(s({ lock: 60, hold: 24 }), s({ lock: 5, hold: 48 }))).toEqual([]);
    expect(weaker(s({ ...STRONG, word: "Durian" }), s())).toHaveLength(6);
    expect(weaker(s({ perMove: 100 }), s({ perMove: 1000 }))).toEqual(["Raise the limit for one move from $100 to $1,000."]);
    expect(weaker(s({ word: "Durian" }), s({ word: "Mango" }))).toEqual(["Change my safety word."]);
    expect(weaker(s({ lock: 5 }), s({ lock: 15 }))).toEqual(["Lock after 15 minutes, not 5."]);
    expect(weaker(s({ hold: 48 }), s({ hold: 24 }))).toEqual(["Wait 24 hours for a new address, not 48."]);
  });
  it("only keeps values it knows, one set for each wallet", () => {
    setSafety(ME, s({ word: "Durian", perMove: 1000 }));
    expect(getSafety(ME)).toEqual(s({ word: "Durian", perMove: 1000 }));
    expect(getSafety(ME.toUpperCase().replace("0X", "0x") as never)).toEqual(getSafety(ME));
    expect(getSafety(YOU)).toEqual(NO_RULES);
    expect(getSafety(ME)).toBe(getSafety(ME));
    for (const bad of [null, "x", 7, [], { perMove: 5, perDay: "500", onlyBook: 1, hold: -1, lock: 7, word: 3 }]) expect(cleanSafety(bad)).toEqual(NO_RULES);
    localStorage.setItem("bulan.safety.v1", "not json");
    expect(getSafety(YOU)).toEqual(NO_RULES);
  });
  it("keeps a safety word short and plain", () => {
    expect(cleanWord("My  durian <b>\u202e tree")).toBe("My durian b tree");
    expect(cleanWord("x".repeat(60))).toHaveLength(24);
    expect(cleanWord("Bulan’s 月")).toBe("Bulan’s 月");
  });
});

describe("limits", () => {
  it("stops one big move, and many small ones in a day", () => {
    const l = { perMove: 1000, perDay: 5000 };
    expect(overLimit(l, 1000, 0)).toBeNull();
    expect(overLimit(l, 1001, 0)).toMatch(/about \$1,001 .* one move is \$1,000/);
    expect(overLimit(l, 900, 4100)).toBeNull();
    expect(overLimit(l, 900, 4101)).toMatch(/about \$5,001 .* limit is \$5,000/);
    expect(overLimit(l, 0, 9999)).toBeNull();
    expect(overLimit(l, null, 0)).toBe(CANT_CHECK); // a sealed amount can’t be compared, so they decide
    expect(overLimit({ perMove: 0, perDay: 0 }, null, 0)).toBeNull();
    expect(overLimit({ perMove: 0, perDay: 500 }, 501, 0)).toMatch(/one day/);
  });
  it("counts the last 24 hours, for this wallet only", () => {
    noteMoved(ME, 300, T - 25 * HOUR); noteMoved(ME, 200, T - 23 * HOUR); noteMoved(ME, 50.126, T); noteMoved(ME, 0, T); noteMoved(ME, NaN, T); noteMoved(YOU, 999, T);
    expect(movedToday(ME, T)).toBeCloseTo(250.13, 6);
    expect(movedToday(ME, T + 2 * HOUR)).toBeCloseTo(50.13, 6);
    expect(movedToday(YOU, T)).toBe(999);
    localStorage.setItem("bulan.moved.v1", '{"' + ME + '":[["x",1],[1,2,3],5]}');
    expect(movedToday(ME, T)).toBe(0);
  });
});
