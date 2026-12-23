import { describe, expect, it } from "vitest";
import { isPruned, scan } from "./history";

const events = [5n, 40n, 95n];
const inside = (a: bigint, b: bigint) => events.filter((e) => e >= a && e <= b);
const pruned = () => Object.assign(new Error("Missing or invalid parameters."), { details: "pruned history unavailable" });
/** Keeps events from `keeps` on. Before that it can still tell when a range is empty, but `lookalikes` fool it. */
const server = (keeps: bigint, lookalikes: bigint[] = []) => async (a: bigint, b: bigint) => {
  if ([...events, ...lookalikes].some((e) => e >= a && e <= b && e < keeps)) throw pruned();
  return inside(a, b);
};
const full = async (a: bigint, b: bigint) => inside(a, b);
const small = { chunk: 10n, small: 3n, parallel: 3 };
const sorted = (x: bigint[]) => [...x].sort((a, b) => Number(a - b));

describe("reading events from a server that deletes old ones", () => {
  it("reads every block exactly once", async () => {
    const spans: [bigint, bigint][] = [];
    const r = await scan(1n, 100n, async (a, b) => { spans.push([a, b]); return inside(a, b); }, full, small);
    expect(sorted(r.items)).toEqual(events);
    expect(spans.reduce((n, [a, b]) => n + Number(b - a) + 1, 0)).toBe(100);
  });
  it("gets deleted events from the full server, asking only about small spots", async () => {
    const asked: bigint[] = [];
    const r = await scan(1n, 100n, server(90n), async (a, b) => { asked.push(b - a + 1n); return inside(a, b); }, small);
    expect(sorted(r.items)).toEqual(events);
    expect(r.unsure).toEqual([]);
    expect(asked).toHaveLength(2);
    expect(asked.every((n) => n <= 3n)).toBe(true);
  });
  it("finds nothing in a spot that only looked busy", async () => {
    const r = await scan(50n, 80n, server(90n, [66n]), full, small);
    expect(r).toEqual({ items: [], unsure: [] });
  });
  it("reports the spot when nobody can check it, and keeps the rest", async () => {
    const r = await scan(1n, 100n, server(90n), async () => { throw new Error("Too Many Requests"); }, small);
    expect(r.items).toEqual([95n]);
    expect(r.unsure).toHaveLength(2);
    expect(r.unsure.some(([a, b]) => a <= 40n && 40n <= b)).toBe(true);
  });
  it("fails loudly on any other error, so a gap never looks like nothing happened", async () => {
    await expect(scan(1n, 100n, async (a, b) => { if (a <= 55n && 55n <= b) throw new Error("timeout"); return []; }, full, small)).rejects.toThrow("timeout");
  });
  it("knows a deleted-history message from other errors", () => {
    expect(isPruned(pruned())).toBe(true);
    expect(isPruned(new Error("rate limited"))).toBe(false);
  });
});
