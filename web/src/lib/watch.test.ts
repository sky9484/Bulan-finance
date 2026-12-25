import { describe, expect, it } from "vitest";
import { cleanSeen, loanNews, NOTHING_SEEN, orderNews, type OrderNow, priceNews, QUIET, type RangeNow, rangeNews, rateNews, type Seen } from "./watch";

const T = 1_800_000_000_000, r = (spot: RangeNow["spot"], more: Partial<RangeNow> = {}): RangeNow => ({ id: "7", pair: "BNB/USDT", spot, away: 1.234, helped: false, ...more });
/** Looks at the same wallet again and again, a minute apart, and collects everything that was said. */
const watch = (looks: RangeNow[][], gap = 60_000, seen: Seen = NOTHING_SEEN) => { const said: string[] = []; looks.forEach((l, i) => { const x = rangeNews(seen, l, T + i * gap); seen = x.seen; said.push(...x.news.map((n) => n.text)); }); return said; };

describe("watching private orders", () => {
  const o = (state: OrderNow["state"], more: Partial<OrderNow> = {}): OrderNow => ({ id: "money-market-buy-1", fund: "money-market", name: "Money Market Fund", way: "buy", state, ...more });
  const said = (looks: OrderNow[][]) => { let seen: Seen = NOTHING_SEEN; return looks.flatMap((l) => { const x = orderNews(seen, l); seen = cleanSeen(JSON.parse(JSON.stringify(x.seen))); return x.news; }); };
  it("speaks once at each moment, and links straight to the batch", () => {
    const news = said([[], [o("close")], [o("close")], [o("collect")], [o("collect")], []]);
    expect(news.map((n) => n.text)).toEqual(["Enough people are in. Your private Money Market Fund order can be closed now.", "The total is open. Your Money Market Fund units are ready to collect."]);
    expect(news.every((n) => n.href === "/app/funds/money-market?private" && n.kind === "good")).toBe(true);
  });
  it("knows a withdrawal from an order, and warns when one was called off", () => {
    expect(said([[o("collect", { way: "out", id: "money-market-out-1" })]])[0]).toMatchObject({ text: "The total is open. Your USDT is ready to collect.", href: "/app/funds/money-market?private&do=out" });
    expect(said([[o("back")]])[0]).toMatchObject({ kind: "warn", go: "Take it back" });
  });
  it("forgets a finished batch, and speaks again about the next one", () => expect(said([[o("collect")], [], [o("collect", { id: "money-market-buy-2" })]])).toHaveLength(2));
  it("starts again from nothing after a broken save", () => expect(cleanSeen({ orders: { a: "nonsense", b: "close" } }).orders).toEqual({ b: "close" }));
});

describe("watching price ranges", () => {
  it("says nothing while everything earns", () => expect(watch([[r("in")], [r("in")], []])).toEqual([]));
  it("speaks once when a price is nearly out, once when it's out, and once when it's back", () => {
    expect(watch([[r("in")], [r("edge")], [r("edge")], [r("out")], [r("out")], [r("edge")], [r("in")]])).toEqual([
      "BNB/USDT is nearly out of your range. The price is 1.2% from the end.",
      "BNB/USDT left your range, so it isn’t earning.",
      "BNB/USDT is back in your range, and earning.",
    ]);
  });
  it("tells someone who opens Bulan and finds it out already", () => expect(watch([[r("out")]])).toHaveLength(1));
  it("doesn't nag when the price dances around the line", () => {
    const dance = Array.from({ length: 20 }, (_, i) => [r(i % 2 ? "in" : "edge")]);
    expect(watch(dance)).toHaveLength(1);
    expect(watch(dance, QUIET)).toHaveLength(10);
  });
  it("leaves the small things to the helper, and says when it has moved a range", () => {
    expect(watch([[r("in", { helped: true })], [r("edge", { helped: true })], [r("out", { helped: true })], [r("in", { id: "8", helped: true })]])).toEqual([
      "BNB/USDT left your range. Bulan’s helper moves it when it can.",
      "Bulan moved your BNB/USDT range. It’s around today’s price again.",
    ]);
    // A second range in the same pair isn't a move.
    expect(watch([[r("in")], [r("in"), r("in", { id: "8", helped: true })]])).toEqual([]);
  });
  it("says once that the helper is waiting, because a move would cost too much", () => {
    const h = (spot: RangeNow["spot"], stuck = false) => [r(spot, { helped: true, stuck })];
    expect(watch([h("in"), h("out"), h("out", true), h("out", true), h("out"), h("out", true), h("in"), h("out", true)])).toEqual([
      "BNB/USDT left your range. Bulan’s helper moves it when it can.",
      "Moving your BNB/USDT range would cost more than your limit, so the helper is waiting.",
      "Moving your BNB/USDT range would cost more than your limit, so the helper is waiting.",
      "BNB/USDT is back in your range, and earning.",
      "BNB/USDT left your range. Bulan’s helper moves it when it can.",
    ]);
  });
  it("keeps each range's own story", () => expect(watch([[r("in"), r("in", { id: "9", pair: "BTC/BNB" })], [r("in"), r("out", { id: "9", pair: "BTC/BNB" })]])).toEqual(["BTC/BNB left your range, so it isn’t earning."]));
});

describe("watching loans, rates and prices", () => {
  it("speaks when a loan passes 70% of its limit, not every time after", () => {
    let s = NOTHING_SEEN; const said: number[] = [];
    [null, 40, 69.9, 70, 85, 60, 71].forEach((u, i) => { const x = loanNews(s, u, T + i * 60_000); s = x.seen; said.push(x.news.length); });
    expect(said).toEqual([0, 0, 0, 1, 0, 0, 0]);
    expect(loanNews(s, 50, T + QUIET).seen.loan!.high).toBe(false);
    expect(loanNews({ ...s, loan: { high: false, told: T } }, 90, T + QUIET + 1).news).toHaveLength(1);
  });
  it("counts a slow drift in the savings rate", () => {
    let s = NOTHING_SEEN; const said: string[] = [];
    [2, 2.2, 2.4, 2.49, 2.5, 2.1].forEach((x) => { const n = rateNews(s, x); s = n.seen; said.push(...n.news.map((y) => y.text)); });
    expect(said).toEqual(["Saving USDT on Venus now pays 2.50% a year. It was 2.00%."]);
  });
  it("speaks when a fund they hold has a new price", () => {
    const a = priceNews(NOTHING_SEEN, [{ key: "x", name: "Fund X", price: "1.0250" }]);
    expect(a.news).toEqual([]);
    expect(priceNews(a.seen, [{ key: "x", name: "Fund X", price: "1.0254" }]).news[0].text).toBe("Fund X posted a new price: $1.0254 a unit.");
  });
});

describe("what it remembers", () => {
  it("survives being saved, and ignores anything odd", () => {
    const s: Seen = { ranges: { "7": { pair: "BNB/USDT", spot: "out", told: T } }, loan: { high: true, told: T }, rate: 2.5, prices: { x: "1.02" }, orders: { "money-market-buy-1": "collect" } };
    expect(cleanSeen(JSON.parse(JSON.stringify(s)))).toEqual(s);
    for (const bad of [null, "x", 3, [], { ranges: [1], loan: "x", rate: "2", prices: null }, { ranges: { evil: { spot: "in", told: 1, pair: "a" }, "7": { spot: "moon", told: 1, pair: "a" } } }]) expect(cleanSeen(bad)).toEqual(NOTHING_SEEN);
  });
});
