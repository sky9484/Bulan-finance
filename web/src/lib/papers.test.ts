import { describe, expect, it } from "vitest";
import { answers, fromDays, fromWord, MADE_UP, numberToCode, paperState, said, toDays, toWord } from "./papers";

const none = { putAt: 0, lookedAt: 0, checkedUntil: 0, checker: "0x0000000000000000000000000000000000000000", seal: "0x00" } as const;
describe("papers that stay yours", () => {
  it("turns answers into numbers and back without losing anything", () => {
    for (const m of MADE_UP) { const [n, b, c, x] = answers(m).map((v) => v.value); expect([said("name", n), said("country", c), said("number", x), fromDays(Number(b))]).toEqual([m.name, m.country, m.number, m.born]); }
    expect(toDays("1900-01-01")).toBe(0); expect(toDays("1970-01-01")).toBe(25_567); expect(numberToCode(0x4d59)).toBe("MY"); expect(said("born", BigInt(toDays("1992-04-17")))).toBe("17 April 1992"); expect([said("adult", true), said("adult", 0n), said("adult", 1n)]).toEqual(["Yes", "No", "Yes"]);
  });
  it("cuts a long name at a whole letter", () => { const long = "Å".repeat(20); expect(fromWord(toWord(long))).toBe("Å".repeat(16)); expect(fromWord(toWord(`${"a".repeat(31)}Å`))).toBe("a".repeat(31)); });
  it("only offers people who clearly don't exist", () => { for (const m of MADE_UP) expect(m.number).toMatch(/^SAMPLE-/); expect(MADE_UP.some((m) => toDays(m.born) > toDays("2009-01-01")), "one of them is a child, so the yes-or-no can be a no").toBe(true); });
  it("says where the papers stand", () => {
    expect(paperState(undefined, 0, 5)).toBe("empty"); expect(paperState(none, 0, 5)).toBe("empty"); expect(paperState({ ...none, putAt: 1 }, 0, 5)).toBe("waiting"); expect(paperState({ ...none, putAt: 1, lookedAt: 2 }, 0, 5)).toBe("looked");
    expect(paperState({ ...none, putAt: 1, lookedAt: 2, checkedUntil: 9 }, 9, 5)).toBe("checked"); expect(paperState({ ...none, putAt: 1, lookedAt: 2, checkedUntil: 4 }, 0, 5)).toBe("over");
  });
});
