import { describe, expect, it } from "vitest";
import { average, isInterval, pairOf, parseCandles, STEP, type Candle } from "./candles";
import { chartNotes, cleanMarks, measure, quickMarks, quickRead } from "./chartread";
import { bracketFrom, bracketSays, cleanShapes, handles, moved, toIndex, toTime, touches, type Shape } from "./draw";
import { STOCKS } from "./stocks";

const T0 = 1_797_000_000;
/** A wave between 90 and 110 that turns at the same prices again and again. */
const wave: Candle[] = Array.from({ length: 200 }, (_, i) => {
  const at = (k: number) => 100 + 10 * Math.sin((k * Math.PI) / 20), o = at(i), c = at(i + 1);
  return { t: T0 + i * 3600, o, c, h: Math.max(o, c) + 0.1, l: Math.min(o, c) - 0.1, v: 1000 };
});

describe("candles", () => {
  it("reads Binance rows and drops the ones that make no sense", () => {
    const row = (t: number, o: string, h: string, l: string, c: string) => [t * 1000, o, h, l, c, "3", 0, "1000"];
    const c = parseCandles([row(T0, "10", "12", "9", "11"), row(T0, "10", "12", "9", "11"), row(T0 + 60, "10", "9", "8", "10"), row(T0 + 120, "x", "1", "1", "1"), "no", row(T0 + 180, "11", "13", "10", "12")]);
    expect(c).toEqual([{ t: T0, o: 10, h: 12, l: 9, c: 11, v: 1000 }, { t: T0 + 180, o: 11, h: 13, l: 10, c: 12, v: 1000 }]);
    expect(parseCandles({ code: -1121 })).toEqual([]);
  });
  it("names a pair for every share, and knows its intervals", () => {
    expect(pairOf("AAPL")).toBe("AAPLBUSDT");
    expect(STOCKS.every((s) => /^[A-Z]+BUSDT$/.test(pairOf(s.ticker)))).toBe(true);
    expect(isInterval("1h")).toBe(true);
    expect(["2h", "toString", null].some(isInterval)).toBe(false);
  });
  it("averages only where there are enough bars", () => {
    const c = [1, 2, 3, 4].map((x, i) => ({ t: i, o: x, h: x, l: x, c: x, v: 0 }));
    expect(average(c, 2).map((x) => x.v)).toEqual([1.5, 2.5, 3.5]);
    expect(average(c, 5)).toEqual([]);
  });
});

describe("drawings", () => {
  const times = [100, 200, 300, 500], line: Shape = { id: "a", kind: "line", color: 0, pts: [{ t: 100, p: 10 }, { t: 300, p: 20 }] };
  it("turns a time into a place on the chart and back, past both ends too", () => {
    for (const t of [40, 100, 150, 300, 400, 500, 760]) expect(toTime(times, 100, toIndex(times, 100, t))).toBe(t);
    expect(toIndex(times, 100, 400)).toBe(2.5);
    expect(toIndex([], 100, 5)).toBe(0);
  });
  it("moves a whole drawing, one end, or one corner", () => {
    const up = (p: { t: number; p: number }) => ({ t: p.t + 100, p: p.p + 1 });
    expect(moved(line, null, up, { t: 0, p: 0 }).pts).toEqual([{ t: 200, p: 11 }, { t: 400, p: 21 }]);
    expect(moved(line, 1, up, { t: 500, p: 30 }).pts[1]).toEqual({ t: 500, p: 30 });
    expect(moved({ ...line, kind: "box" }, 2, up, { t: 50, p: 5 }).pts).toEqual([{ t: 50, p: 10 }, { t: 300, p: 5 }]);
    expect(moved({ ...line, kind: "box" }, 3, up, { t: 50, p: 5 }).pts).toEqual([{ t: 100, p: 5 }, { t: 50, p: 20 }]);
    // Nothing can be dragged to a price of zero or less.
    expect(moved(line, null, (p) => ({ t: p.t, p: p.p - 15 }), { t: 0, p: 0 })).toBe(line);
  });
  it("keeps a bracket's target and stop on the same day", () => {
    const b: Shape = { id: "b", kind: "bracket", color: 0, pts: bracketFrom({ t: 100, p: 100 }, { t: 300, p: 110 }) };
    expect(bracketSays(b.pts)).toEqual({ up: 10, down: -5, ratio: 2 });
    const m = moved(b, 2, (p) => p, { t: 400, p: 90 });
    expect(m.pts).toEqual([{ t: 100, p: 100 }, { t: 400, p: 110 }, { t: 400, p: 90 }]);
    expect(bracketSays([{ t: 0, p: 5 }, { t: 0, p: 6 }, { t: 0, p: 5 }]).ratio).toBeNull();
  });
  it("knows what the pointer is on, and lets the chart scroll inside a box", () => {
    const box = [{ x: 10, y: 10 }, { x: 110, y: 60 }];
    expect(touches("box", box, { x: 60, y: 35 }, false, 6)).toBeNull();
    expect(touches("box", box, { x: 60, y: 35 }, true, 6)).toBe("body");
    expect(touches("box", box, { x: 60, y: 12 }, false, 6)).toBe("body");
    expect(touches("box", box, { x: 10, y: 60 }, true, 6)).toBe(2);
    expect(touches("line", box, { x: 60, y: 35 }, false, 6)).toBe("body");
    expect(touches("line", box, { x: 60, y: 60 }, false, 6)).toBeNull();
    expect(touches("level", [{ x: 0, y: 40 }], { x: 900, y: 43 }, false, 6)).toBe("body");
    expect(touches("text", [{ x: 10, y: 40 }], { x: 60, y: 44 }, false, 6, 80)).toBe("body");
    expect(handles("level", [{ x: 0, y: 0 }])).toEqual([]);
  });
  it("throws away a broken save", () => {
    expect(cleanShapes([line, { kind: "line", pts: [{ t: 1, p: 1 }] }, { kind: "circle", pts: [] }, { kind: "text", pts: [{ t: 1, p: 1 }] }, { kind: "level", pts: [{ t: 1, p: -4 }] }, null, { kind: "toString", pts: [] }])).toHaveLength(1);
    expect(cleanShapes("x")).toEqual([]);
    expect(cleanShapes([{ ...line, color: 99, text: "x".repeat(200) }])[0]).toMatchObject({ color: 0, text: "x".repeat(60) });
  });
});

describe("reading a chart", () => {
  const f = measure(wave)!;
  it("finds the prices it keeps turning at", () => {
    expect(f.floors[0].price).toBeCloseTo(89.9, 0);
    expect(f.floors[0].times).toBeGreaterThanOrEqual(4);
    expect(f.ceilings[0].price).toBeCloseTo(110.1, 0);
    expect(f.high).toBeCloseTo(110.1, 1);
    expect(f.place).toBeGreaterThan(40);
    expect(f.busy).toBeCloseTo(1, 5);
  });
  it("needs enough bars, and copes with a flat line", () => {
    expect(measure(wave.slice(0, 19))).toBeNull();
    const flat = Array.from({ length: 60 }, (_, i) => ({ t: T0 + i, o: 5, h: 5, l: 5, c: 5, v: 0 }));
    const m = measure(flat)!;
    expect(m).toMatchObject({ change: 0, place: 50, busy: null });
    expect(Object.values(m).flat().every((x) => x === null || typeof x === "object" || Number.isFinite(x))).toBe(true);
  });
  it("says what happened and never what will", () => {
    const text = quickRead(f, "Apple", "1h").join(" ");
    expect(text).toContain("Apple is at $");
    expect(text).not.toMatch(/\b(buy|sell|will|should|target|expect|likely|support|resistance)\b/i);
    expect(text).not.toMatch(/NaN|undefined|null|Infinity/);
    expect(quickMarks(f).every((m) => m.by === "bulan" && m.kind === "level")).toBe(true);
  });
  it("lets the AI mark only what it was shown", () => {
    const ok = { kind: "level", label: "Turned here often", from_bar: 5, from_price: 100, to_bar: 5, to_price: 100 };
    const got = cleanMarks({ marks: [ok, { ...ok, from_price: 400 }, { ...ok, from_bar: 500 }, { ...ok, from_bar: 1.5 }, { ...ok, kind: "arrow" }, { ...ok, kind: "line" }] }, wave);
    expect(got).toHaveLength(1);
    expect(got[0]).toMatchObject({ kind: "level", text: "Turned here often", by: "bulan", pts: [{ t: wave[85].t, p: 100 }] });
    for (const label of ["Buy here", "Target 120", "Price will rise", "see https://x.co", "<b>x</b>"]) expect(cleanMarks({ marks: [{ ...ok, label }] }, wave)[0].text).toBe("Price line");
    expect(cleanMarks({ marks: Array(20).fill(ok) }, wave)).toHaveLength(6);
    expect(cleanMarks(null, wave)).toEqual([]);
    expect(cleanMarks({ marks: [{ ...ok, kind: "zone", to_bar: 9, to_price: 104 }] }, wave)[0].kind).toBe("box");
  });
  it("writes the notes with bar numbers the marks can use", () => {
    const n = chartNotes(wave, f, "AAPL", "Apple", "1h").split("\n");
    expect(n).toHaveLength(3 + 120);
    expect(n[3].startsWith("0 ")).toBe(true);
    expect(n.at(-1)!.startsWith("119 ")).toBe(true);
    expect(STEP["1h"]).toBe(3600);
  });
});
