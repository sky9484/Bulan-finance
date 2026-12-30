import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { back, BASICS, begin, type Box, cleanTour, DOOR, follow, LESSONS, lessonBy, lit, next, placeCard, scrollFor, type Tour } from "./guide";
import { SCREENS } from "./nav";

const yes = () => true, no = () => false;
/** Walks a tour the way someone who only presses Next would, opening each page when asked. */
const walk = (ids: string[], there: (at: string) => boolean) => {
  let here = "/app", t: Tour | null = begin(ids, here);
  const seen: string[] = [];
  for (let i = 0; t && i < 200; i++) {
    if (t.to) { here = t.to; t = follow(t, here); }
    if (t.stop < 0) { here = lessonBy(t.ids[t.at])!.href!; t = follow(t, here); continue; }
    seen.push(`${t.ids[t.at]}:${t.stop}`);
    t = next(t, here, there);
  }
  return seen;
};

describe("the guide's lessons", () => {
  it("starts with what a new person needs: what they own, money in and out, activity, tools, the vault and pools", () => {
    expect(BASICS).toEqual(["portfolio", "money", "activity", "tools", "vault", "pools"]);
  });
  it("covers every screen but the fund manager's", () => {
    const taught = new Set(LESSONS.flatMap((l) => [l.href, ...l.stops.map((x) => x.page)]));
    expect(SCREENS.filter((s) => !taught.has(s.href)).map((s) => s.href)).toEqual(["/app/manager"]);
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length);
  });
  it("keeps every card short", () => {
    for (const s of [...LESSONS, DOOR].flatMap((l) => l.stops)) { expect(s.title.length, s.title).toBeLessThan(34); expect(s.text.length, s.text).toBeLessThan(125); expect(s.text, s.text).not.toMatch(/[—;]/); }
  });
  it("points only at markers that are really in the app's code", () => {
    const code = (dir: string): string[] => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? code(p) : p.endsWith(".tsx") ? [readFileSync(p, "utf8")] : []; });
    const all = [...code("src/components"), ...code("src/app")].join("\n");
    const wanted = [...LESSONS, DOOR].flatMap((l) => l.stops).flatMap((s) => [...s.at.matchAll(/data-guide="([^"]+)"|#([a-z-]+)/g)].map((m) => m[1] ?? m[2]));
    expect(wanted.length).toBeGreaterThan(30);
    expect(wanted.filter((w) => !new RegExp(`guide="${w}"|id="${w}"|data-guide=\\{[^}]*"${w}"`).test(all))).toEqual([]);
  });
});

describe("walking through it", () => {
  it("visits every stop of the tour in order, and skips what isn't on the page", () => {
    const all = walk(BASICS, yes), few = walk(BASICS, no);
    expect(all.length).toBe(BASICS.reduce((n, id) => n + lessonBy(id)!.stops.length, 0));
    expect(few.length).toBe(BASICS.reduce((n, id) => n + lessonBy(id)!.stops.filter((s) => !s.maybe).length, 0));
    expect(all[0]).toBe("portfolio:0");
    expect(all.at(-1)).toBe("pools:6");
    expect(few.at(-1)).toBe("pools:5");
  });
  it("sends people to a screen first, unless they're on it", () => {
    expect(begin(["money"], "/app/money").stop).toBe(0);
    expect(begin(["money"], "/app").stop).toBe(-1);
    expect(begin(["ask"], "/app/pools").stop).toBe(0);
  });
  it("follows them when they press the real thing, or wander off", () => {
    const t = begin(["money"], "/app");
    expect(follow(t, "/app/more")).toBe(t);
    expect(follow(t, "/app/money").stop).toBe(0);
    expect(follow({ ...t, stop: 2 }, "/app/swap").stop).toBe(-1);
    expect(follow({ ...t, stop: 2 }, "/app/money").stop).toBe(2);
    expect(begin(["money"], "/app/money/send").stop).toBe(3);
  });
  it("carries one lesson over two pages, and back", () => {
    const list = "/app/pools", pair = "/app/pools/bnb-usdt", t: Tour = begin(["pools"], list);
    expect(t.stop).toBe(0);
    expect(next(t, list, no)).toEqual({ ids: ["pools"], at: 0, stop: 1, to: pair });
    // They press the row themselves instead of Next.
    expect(follow(t, pair)).toEqual({ ids: ["pools"], at: 0, stop: 1 });
    expect(follow({ ...t, stop: 3 }, pair).stop).toBe(3);
    // Another pair has nothing to show, so the guide waits where it was.
    expect(follow(t, "/app/pools/eth-bnb")).toBe(t);
    expect(back({ ...t, stop: 1 }, pair, no)).toEqual({ ids: ["pools"], at: 0, stop: 0, to: list });
    // Someone who asks for the guide on the pair's own page starts there.
    expect(begin(["pools"], pair).stop).toBe(1);
  });
  it("goes on to a page under another line of the menu, and stays there", () => {
    const sealed = "/app/sealed", fund = "/app/funds/money-market", t: Tour = begin(["sealed"], sealed), on = next(t, sealed, no)!;
    expect(on).toEqual({ ids: ["sealed"], at: 0, stop: 1, to: fund });
    expect(follow(on, sealed)).toBe(on);
    const there = follow(on, fund);
    expect(there).toEqual({ ids: ["sealed"], at: 0, stop: 1 });
    expect(follow(there, fund)).toBe(there);
    // Pressing the button on the card gets them to the same place. Any other page doesn't.
    expect(follow(t, fund)).toEqual({ ids: ["sealed"], at: 0, stop: 1 });
    expect(follow(there, "/app/vault").stop).toBe(-1);
    expect(back(there, fund, no)).toEqual({ ids: ["sealed"], at: 0, stop: 0, to: sealed });
  });
  it("goes back across screens without getting lost on the way", () => {
    const t: Tour = { ids: BASICS, at: 1, stop: 0 };
    const b = back(t, "/app/money", no)!;
    expect(b).toEqual({ ids: BASICS, at: 0, stop: 3, to: "/app" });
    expect(follow(b, "/app/money")).toBe(b);
    expect(follow(b, "/app")).toEqual({ ids: BASICS, at: 0, stop: 3 });
    expect(back({ ids: BASICS, at: 0, stop: 0 }, "/app", no)).toBeNull();
    expect(back({ ids: BASICS, at: 0, stop: 1 }, "/app", no)!.stop).toBe(0);
  });
  it("only picks up a saved tour that still makes sense", () => {
    expect(cleanTour({ ids: ["money"], at: 0, stop: 1 })).toEqual({ ids: ["money"], at: 0, stop: 1 });
    for (const bad of [null, {}, { ids: [] }, { ids: ["gone"], at: 0, stop: 0 }, { ids: ["money"], at: 3, stop: 0 }, { ids: ["money"], at: 0, stop: 99 }, { ids: ["money"], at: 0, stop: "1" }, "x"]) expect(cleanTour(bad)).toBeNull();
  });
});

describe("where the card goes", () => {
  const card = { width: 396, height: 240 }, desk = { width: 1440, height: 900 }, phone = { width: 390, height: 844 }, sheet = { width: 366, height: 240 };
  const covers = (h: Box, s: { left: number; top: number }, c: typeof card) => s.left < h.left + h.width && s.left + c.width > h.left && s.top < h.top + h.height && s.top + c.height > h.top;
  const inside = (s: { left: number; top: number }, c: typeof card, v: typeof desk) => s.left >= 0 && s.top >= 0 && s.left + c.width <= v.width && s.top + c.height <= v.height;
  it("sits beside a menu item, a form and a narrow panel without covering them", () => {
    for (const h of [{ left: 24, top: 140, width: 230, height: 40 }, { left: 980, top: 200, width: 420, height: 560 }, { left: 306, top: 90, width: 640, height: 300 }]) {
      const s = placeCard(h, card, desk);
      expect(covers(h, s, card)).toBe(false); expect(inside(s, card, desk)).toBe(true); expect(["right", "left"]).toContain(s.side);
    }
  });
  it("goes under something as wide as the page, or in the corner when there's no room", () => {
    expect(placeCard({ left: 306, top: 90, width: 1094, height: 400 }, card, desk).side).toBe("below");
    const s = placeCard({ left: 306, top: 90, width: 1094, height: 800 }, card, desk);
    expect(s.side).toBe("over"); expect(inside(s, card, desk)).toBe(true);
  });
  it("is a sheet on a phone, and gets out of the way of the tab bar", () => {
    const top = placeCard({ left: 12, top: 90, width: 366, height: 300 }, sheet, phone), bar = { left: 85, top: 762, width: 74, height: 60 }, low = placeCard(bar, sheet, phone);
    expect(top).toMatchObject({ side: "below", top: 844 - 240 - 12 });
    expect(low.side).toBe("above"); expect(covers(bar, low, sheet)).toBe(false);
  });
  it("cuts the light at the edges of the screen, and puts it out when the thing is off it", () => {
    expect(lit({ left: 0, top: 850, width: 100, height: 200 }, desk)).toEqual({ left: 5, top: 842, width: 103, height: 53 });
    expect(lit({ left: 0, top: 950, width: 100, height: 200 }, desk)).toBeNull();
  });
  it("keeps clear of the bar along the top, which is two rows high on a phone", () => {
    const tall = { ...phone, head: 132 };
    expect(scrollFor({ left: 12, top: 500, width: 366, height: 70 }, sheet, tall)).toBe(500 - 146);
    expect(lit({ left: 12, top: 100, width: 366, height: 100 }, tall)).toMatchObject({ top: 137, height: 71 });
    expect(lit({ left: 12, top: 40, width: 366, height: 70 }, tall)).toBeNull();
  });
  it("scrolls a wide thing to the top and a narrow one to the middle", () => {
    expect(scrollFor({ left: 306, top: 500, width: 1094, height: 300 }, card, desk)).toBe(500 - 90);
    expect(scrollFor({ left: 980, top: 500, width: 420, height: 100 }, card, desk)).toBeLessThan(500 - 90);
    expect(scrollFor({ left: 12, top: 500, width: 366, height: 300 }, sheet, phone)).toBe(500 - 90);
  });
});
