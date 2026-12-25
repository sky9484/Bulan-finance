import type { Spot } from "./ranges";

/**
 * What Bulan speaks up about while it's open, in any tab. Each thing is said once when it changes, and not again for half an hour,
 * so a price that dances around a line doesn't fill the screen. Nothing here can move money: a note only says where to look.
 */
export type News = { key: string; kind: "warn" | "good"; text: string; go: string; href: string };
export type Seen = {
  ranges: Record<string, { pair: string; spot: Spot; told: number; /** The helper can't move it within the limit, and they know. */ stuck?: true }>;
  loan: { high: boolean; told: number } | null;
  rate: number | null;
  prices: Record<string, string>;
  orders: Record<string, OrderNow["state"]>;
};
export const NOTHING_SEEN: Seen = { ranges: {}, loan: null, rate: null, prices: {}, orders: {} };
export const QUIET = 30 * 60_000;
/** Venus can sell at 100%, so 70% leaves time to act. The same line the loan page draws. */
export const LOAN_LINE = 70;
export const RATE_STEP = 0.5;

export type RangeNow = { id: string; pair: string; spot: Spot; /** How far from the nearest end, in percent. */ away: number; /** The helper has a rule for it. */ helped: boolean; /** A move would cost more than they allow. */ stuck?: boolean };
const near = (n: number) => `${n < 1 ? n.toFixed(2) : n.toFixed(1)}%`;

export function rangeNews(seen: Seen, now: readonly RangeNow[], at: number): { news: News[]; seen: Seen } {
  const news: News[] = [], ranges: Seen["ranges"] = {}, gone = Object.entries(seen.ranges).filter(([id]) => !now.some((r) => r.id === id)).map(([, r]) => r);
  for (const r of now) {
    const was = seen.ranges[r.id], tell = (kind: News["kind"], text: string, go: string) => news.push({ key: `range-${r.id}`, kind, text, go, href: "/app/pools" });
    let told = was?.told ?? 0;
    if (!was && r.helped && r.spot === "in" && gone.some((g) => g.pair === r.pair)) tell("good", `Bulan moved your ${r.pair} range. It’s around today’s price again.`, "Look");
    else if (was?.spot === "out" && r.spot !== "out") { tell("good", `${r.pair} is back in your range, and earning.`, "Look"); told = 0; }
    else if (r.spot !== "in" && r.spot !== was?.spot && (r.spot === "out" || at - told > QUIET)) {
      if (r.spot === "out") tell("warn", r.helped ? `${r.pair} left your range. Bulan’s helper moves it when it can.` : `${r.pair} left your range, so it isn’t earning.`, r.helped ? "Look" : "Move it");
      else if (!r.helped) tell("warn", `${r.pair} is nearly out of your range. The price is ${near(r.away)} from the end.`, "Look");
      told = at;
    }
    else if (r.stuck && !was?.stuck) tell("warn", `Moving your ${r.pair} range would cost more than your limit, so the helper is waiting.`, "Look");
    ranges[r.id] = { pair: r.pair, spot: r.spot, told, ...(r.stuck && was && { stuck: true }) };
  }
  return { news, seen: { ...seen, ranges } };
}

/** `used` is how much of the borrowing limit is used, in percent. Null when there's no loan. */
export function loanNews(seen: Seen, used: number | null, at: number): { news: News[]; seen: Seen } {
  const high = used !== null && used >= LOAN_LINE, was = seen.loan;
  const speak = high && !was?.high && at - (was?.told ?? 0) > QUIET;
  return { news: speak ? [{ key: "loan", kind: "warn", text: `Your loan uses ${used.toFixed(0)}% of its limit. At 100%, Venus can sell part of what backs it.`, go: "Look", href: "/app/lend?do=repay" }] : [], seen: { ...seen, loan: { high, told: speak ? at : (was?.told ?? 0) } } };
}
/** Compared with the last rate we told them about, not with the last look, so a slow drift counts too. */
export function rateNews(seen: Seen, rate: number): { news: News[]; seen: Seen } {
  if (seen.rate !== null && Math.abs(rate - seen.rate) < RATE_STEP) return { news: [], seen };
  return { news: seen.rate === null ? [] : [{ key: "rate", kind: rate > seen.rate ? "good" : "warn", text: `Saving USDT on Venus now pays ${rate.toFixed(2)}% a year. It was ${seen.rate.toFixed(2)}%.`, go: "Look", href: "/app/lend" }], seen: { ...seen, rate } };
}
/** `prices` holds one line for each fund they own units of. */
export function priceNews(seen: Seen, prices: readonly { key: string; name: string; price: string }[]): { news: News[]; seen: Seen } {
  const news = prices.filter((p) => seen.prices[p.key] !== undefined && seen.prices[p.key] !== p.price).map((p): News => ({ key: `price-${p.key}`, kind: "good", text: `${p.name} posted a new price: $${p.price} a unit.`, go: "Look", href: `/app/funds/${p.key}` }));
  return { news, seen: { ...seen, prices: Object.fromEntries(prices.map((p) => [p.key, p.price])) } };
}

export type OrderNow = { id: string; fund: string; name: string; way: "buy" | "out"; /** The batch can close, your share is ready, or it was called off. */ state: "close" | "collect" | "back" };
/** A private order needs you at three moments. The rest of the time it only waits for other people. */
export function orderNews(seen: Seen, now: readonly OrderNow[]): { news: News[]; seen: Seen } {
  const news = now.filter((o) => seen.orders[o.id] !== o.state).map((o): News => ({
    key: `order-${o.id}`, kind: o.state === "back" ? "warn" : "good", href: `/app/funds/${o.fund}?private${o.way === "out" ? "&do=out" : ""}`,
    ...(o.state === "close" ? { text: `Enough people are in. Your private ${o.name} order can be closed now.`, go: "Close it" }
      : o.state === "collect" ? { text: `The total is open. Your ${o.way === "buy" ? `${o.name} units are` : "USDT is"} ready to collect.`, go: "Collect" }
      : { text: `Your private ${o.name} order didn’t go through. Your money is waiting for you.`, go: "Take it back" }),
  }));
  return { news, seen: { ...seen, orders: Object.fromEntries(now.map((o) => [o.id, o.state])) } };
}

const SPOTS = ["in", "edge", "out"], STATES = ["close", "collect", "back"];
/** An old or edited save starts again from nothing. */
export function cleanSeen(x: unknown): Seen {
  const s = (x ?? {}) as Partial<Seen>, ok = (o: unknown): o is Record<string, unknown> => !!o && typeof o === "object" && !Array.isArray(o);
  const ranges = ok(s.ranges) ? Object.fromEntries(Object.entries(s.ranges).filter(([id, r]) => /^\d{1,30}$/.test(id) && ok(r) && SPOTS.includes(String(r.spot)) && typeof r.told === "number" && typeof r.pair === "string").slice(0, 60).map(([id, r]) => { const x = r as Seen["ranges"][string]; return [id, { pair: x.pair, spot: x.spot, told: x.told, ...(x.stuck === true && { stuck: true }) }]; })) : {};
  return {
    ranges: ranges as Seen["ranges"],
    loan: ok(s.loan) && typeof s.loan.high === "boolean" && typeof s.loan.told === "number" ? { high: s.loan.high, told: s.loan.told } : null,
    rate: typeof s.rate === "number" && Number.isFinite(s.rate) ? s.rate : null,
    prices: ok(s.prices) ? (Object.fromEntries(Object.entries(s.prices).filter(([, v]) => typeof v === "string").slice(0, 20)) as Record<string, string>) : {},
    orders: ok(s.orders) ? (Object.fromEntries(Object.entries(s.orders).filter(([, v]) => STATES.includes(String(v))).slice(0, 40)) as Seen["orders"]) : {},
  };
}
