import { describe, expect, it, vi } from "vitest";
import { auditorEvents, cleanSeen, deskNews, doneByHand, eventNews, familyEvents, justByHand, type Kin, moonEvents, loanNews, type LoopNow, loopNews, NOTHING_SEEN, orderNews, type OrderNow, priceNews, QUIET, type RangeNow, rangeNews, rateNews, type Seen } from "./watch";

const T = 1_800_000_000_000, r = (spot: RangeNow["spot"], more: Partial<RangeNow> = {}): RangeNow => ({ id: "7", pair: "BNB/USDT", spot, away: 1.234, helped: false, ...more });
/** Looks at the same wallet again and again, a minute apart, and collects everything that was said. */
const watch = (looks: RangeNow[][], gap = 60_000, seen: Seen = NOTHING_SEEN) => { const said: string[] = []; looks.forEach((l, i) => { const x = rangeNews(seen, l, T + i * gap); seen = x.seen; said.push(...x.news.map((n) => n.text)); }); return said; };

describe("watching private orders", () => {
  const o = (state: OrderNow["state"], more: Partial<OrderNow> = {}): OrderNow => ({ id: "money-market-buy-1", fund: "money-market", name: "Money Market Fund", way: "buy", state, ...more });
  const said = (looks: OrderNow[][]) => { let seen: Seen = NOTHING_SEEN; return looks.flatMap((l) => { const x = orderNews(seen, l); seen = cleanSeen(JSON.parse(JSON.stringify(x.seen))); return x.news; }); };
  it("speaks once at each moment, and links straight to the batch", () => {
    const news = said([[], [o("close")], [o("close")], [o("collect")], [o("collect")], []]);
    expect(news.map((n) => n.text)).toEqual(["Enough wallets are in. Your private Money Market Fund order can be closed now.", "Your batch is finished. Your Money Market Fund units are ready to collect."]);
    expect(news.every((n) => n.href === "/app/funds/money-market?private" && n.kind === "good")).toBe(true);
  });
  it("knows a withdrawal from an order, and warns when one was called off", () => {
    expect(said([[o("collect", { way: "out", id: "money-market-out-1" })]])[0]).toMatchObject({ text: "Your batch is finished. Your USDT is ready to collect.", href: "/app/funds/money-market?private&do=out" });
    expect(said([[o("back")]])[0]).toMatchObject({ kind: "warn", go: "Take it back" });
  });
  it("forgets a finished batch, and speaks again about the next one", () => expect(said([[o("collect")], [], [o("collect", { id: "money-market-buy-2" })]])).toHaveLength(2));
  it("tells you when somebody else handed it out, and stays quiet when you collected it yourself", () => {
    expect(said([[o("in")], [o("paid")], [o("paid")]]).map((n) => n.text)).toEqual(["Your private Money Market Fund order is finished. What it brought is in your sealed balance."]);
    expect(said([[o("in")], [o("collect")], [o("paid")]])).toHaveLength(2);
    // An old batch they were never in, and one they emptied with their own hands a moment ago.
    expect(said([[o("paid")]])).toEqual([]);
    expect(orderNews(orderNews(NOTHING_SEEN, [o("in")]).seen, [o("paid")], true)).toMatchObject({ news: [], seen: { orders: {} } });
  });
  it("starts again from nothing after a broken save", () => expect(cleanSeen({ orders: { a: "nonsense", b: "close" } }).orders).toEqual({ b: "close" }));
});

describe("watching payday, family and new auditors", () => {
  const keep = (s: Seen): Seen => cleanSeen(JSON.parse(JSON.stringify(s)));
  it("says it's payday once, and that it's done only to somebody who was waiting for it", () => {
    let seen: Seen = NOTHING_SEEN; const said: string[] = [], look = (due: boolean, done = false, hand = false) => { const x = eventNews(seen, "moon", moonEvents([{ id: 3, due, done, mine: false }], seen), hand); seen = keep(x.seen); said.push(...x.news.map((n) => n.text)); };
    look(false); look(true); look(true); look(true, true); look(true, true);
    expect(said).toEqual(["It’s payday. When somebody presses the button, everybody gets paid. It can be you.", "Payday is done. Your interest went where you said it should go."]);
    seen = NOTHING_SEEN; said.length = 0; look(true, true); expect(said).toEqual([]);
    seen = NOTHING_SEEN; look(true); said.length = 0; look(true, true, true); look(true, true); expect(said).toEqual([]);
  });
  it("tells an owner that somebody asked, and tells each named person their three moments", () => {
    const O = `0x${"Ab".repeat(20)}`; let seen: Seen = NOTHING_SEEN; const said: string[] = [], look = (asked: boolean, at: Kin["at"]) => { const x = eventNews(seen, "family", familyEvents(asked, [{ owner: O, at }])); seen = keep(x.seen); said.push(...x.news.map((n) => n.go)); };
    look(false, "named"); look(false, "named"); look(false, "quiet"); look(false, "ask"); look(true, "ask"); look(true, "collect"); look(false, "quiet"); look(true, "quiet");
    expect(said).toEqual(["Look", "Look", "I’m here", "Collect", "I’m here"]);
  });
  it("tells us and a country's auditors about somebody new, and keeps the groups apart", () => {
    const rows = [{ id: "4", country: "Malaysia", decide: false }], a = eventNews({ ...NOTHING_SEEN, told: { "moon-3": "due" } }, "auditor", auditorEvents(rows));
    expect(a.news[0]).toMatchObject({ text: "Somebody applied to become an auditor for Malaysia. You can say what you think.", href: "/app/access" });
    expect(a.seen.told).toEqual({ "moon-3": "due", "auditor-4": "open" }); expect(eventNews(keep(a.seen), "auditor", auditorEvents(rows)).news).toEqual([]);
    expect(cleanSeen({ told: { "moon-1": "due", "evil key": "x", "family-0xab": 7 } }).told).toEqual({ "moon-1": "due" });
  });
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
      "BNB/USDT left your range. Bulan moves it back when it can.",
      "Bulan moved your BNB/USDT range. It’s around today’s price again.",
    ]);
    // Moving it yourself isn't Bulan's doing.
    const { seen } = rangeNews(NOTHING_SEEN, [r("in", { helped: true })], T);
    expect(rangeNews(seen, [r("in", { id: "8", helped: true })], T + 60_000, true).news).toEqual([]);
    // A second range in the same pair isn't a move.
    expect(watch([[r("in")], [r("in"), r("in", { id: "8", helped: true })]])).toEqual([]);
  });
  it("says once that the helper is waiting, because a move would cost too much", () => {
    const h = (spot: RangeNow["spot"], stuck = false) => [r(spot, { helped: true, stuck })];
    expect(watch([h("in"), h("out"), h("out", true), h("out", true), h("out"), h("out", true), h("in"), h("out", true)])).toEqual([
      "BNB/USDT left your range. Bulan moves it back when it can.",
      "Moving your BNB/USDT range would cost more than your limit, so Bulan is waiting.",
      "Moving your BNB/USDT range would cost more than your limit, so Bulan is waiting.",
      "BNB/USDT is back in your range, and earning.",
      "BNB/USDT left your range. Bulan moves it back when it can.",
    ]);
  });
  it("keeps each range's own story", () => expect(watch([[r("in"), r("in", { id: "9", pair: "BTC/BNB" })], [r("in"), r("out", { id: "9", pair: "BTC/BNB" })]])).toEqual(["BTC/BNB left your range, so it isn’t earning."]));
});

describe("watching a loop that Bulan looks after", () => {
  const l = (at: LoopNow["at"], owed: number, times = 2): LoopNow => ({ coin: "BTC", times, owed, at });
  const said = (looks: (LoopNow | null)[], byHand = false) => { let seen: Seen = NOTHING_SEEN; return looks.flatMap((x) => { const n = loopNews(seen, x, byHand); seen = cleanSeen(JSON.parse(JSON.stringify(n.seen))); return n.news.map((m) => m.text); }); };
  const close = "BTC fell close to the price where Venus sells. Bulan makes your loop smaller when it can.";
  it("says when it steps in, and when it has made the loop smaller, in one round or in several", () => {
    expect(said([l("far", 50), l("close", 50, 2.7), l("close", 44, 2.3), l("close", 38, 2.1), l("far", 35, 2)])).toEqual([close, "Bulan made your BTC loop smaller. It’s 2.0× now."]);
  });
  it("doesn't take the credit when the price came back, or when they did it by hand", () => {
    expect(said([l("close", 50, 2.7), l("far", 50.1)])).toEqual([close, "BTC is further from the price where Venus sells again."]);
    expect(said([l("close", 50, 2.7), l("far", 35)], true)).toEqual([close]);
  });
  it("says nothing while all is well, or when there's nothing to look after", () => expect(said([l("far", 50), l("far", 20), null, l("far", 60)])).toEqual([]));
  it("says when it can't help any more, once, and what to do then", () => {
    expect(said([l("close", 50, 3), l("late", 50, 3.4), l("late", 50, 3.5), l("close", 50, 3), l("far", 50)])).toEqual([close, "Your BTC loop is too close to a sale for Bulan to help. Make it smaller yourself, or close it.", "BTC is further from the price where Venus sells again."]);
    expect(said([l("late", 50, 3.4)])).toHaveLength(1);
  });
  it("leaves the plain loan note out, so one fall isn't told twice", () => {
    expect(loanNews(NOTHING_SEEN, 85, T, true).news).toEqual([]);
    expect(loanNews(NOTHING_SEEN, 85, T).news).toHaveLength(1);
  });
  it("knows what was done by hand until it has been read again, and a moment longer", async () => {
    expect(justByHand()).toBe(false);
    await doneByHand(async () => expect(justByHand()).toBe(true));
    expect(justByHand()).toBe(true);
    await expect(doneByHand(async () => { throw new Error("no"); })).rejects.toThrow("no");
    vi.useFakeTimers({ now: Date.now() + 6_000 }); expect(justByHand()).toBe(false); vi.useRealTimers();
  });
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
    const s: Seen = { ranges: { "7": { pair: "BNB/USDT", spot: "out", told: T } }, loan: { high: true, told: T }, loop: { coin: "BTC", owed: 41.5, at: "close" }, rate: 2.5, prices: { x: "1.02" }, orders: { "money-market-buy-1": "collect" }, audits: { "4": "asked", "3": "opened" }, told: { "moon-3": "due" }, desk: { state: "soon", told: T } };
    expect(cleanSeen(JSON.parse(JSON.stringify(s)))).toEqual(s);
    for (const bad of [null, "x", 3, [], { ranges: [1], loan: "x", rate: "2", prices: null }, { ranges: { evil: { spot: "in", told: 1, pair: "a" }, "7": { spot: "moon", told: 1, pair: "a" } } }]) expect(cleanSeen(bad)).toEqual(NOTHING_SEEN);
  });
});

describe("prices that run out", () => {
  const day = 86_400, said = (looks: [left: number, at: number][]) => { let seen: Seen = NOTHING_SEEN; return looks.flatMap(([left, at]) => { const x = deskNews(seen, left, T + at * 3_600_000); seen = cleanSeen(JSON.parse(JSON.stringify(x.seen))); return x.news.map((n) => n.text); }); };
  it("says nothing while there is time, or after new prices are signed", () => {
    expect(said([[5 * day, 0], [2 * day, 1], [7 * day, 2]])).toEqual([]);
  });
  it("speaks two days before, then twice a day, then when it's over", () => {
    const all = said([[1.9 * day, 0], [1.8 * day, 2], [1.3 * day, 13], [0.2 * day, 30], [0.01 * day, 31], [-10, 32], [-20, 33]]);
    expect(all).toEqual([
      "Your fund prices run out in about 2 days. Sign new ones so buying stays open.",
      "Your fund prices run out in about a day. Sign new ones so buying stays open.",
      "Your fund prices run out in about 5 hours. Sign new ones so buying stays open.",
      "Your fund prices ran out, so nobody can buy. Sign new ones to open buying again.",
    ]);
  });
  it("starts again after new prices", () => {
    expect(said([[1.9 * day, 0], [7 * day, 1], [1.9 * day, 2]])).toHaveLength(2);
  });
});
