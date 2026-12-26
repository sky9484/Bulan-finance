import type { Spot } from "./ranges";
import { privateLink } from "./sealed";

/**
 * What Bulan speaks up about while it's open, in any tab. Each thing is said once when it changes, and not again for half an hour,
 * so a price that dances around a line doesn't fill the screen. Nothing here can move money: a note only says where to look.
 */
/** What can be said about one question from an auditor, in the order it can happen. */
const TOLD = ["asked", "last day", "opened"] as const;
export type News = { key: string; kind: "warn" | "good"; text: string; go: string; href: string; /** Another page that already shows it. */ page?: string };
export type Seen = {
  ranges: Record<string, { pair: string; spot: Spot; told: number; /** The helper can't move it within the limit, and they know. */ stuck?: true }>;
  loan: { high: boolean; told: number } | null;
  /** The loop the helper looks after, and what it owed when the coin came close. */
  loop: { coin: string; owed: number; at: LoopSpot } | null;
  rate: number | null;
  prices: Record<string, string>;
  orders: Record<string, OrderNow["state"]>;
  /** Auditors who asked this wallet to share, and what we said about it. */
  audits: Record<string, (typeof TOLD)[number]>;
  /** Payday, family and new auditors: the last thing we said about each. */
  told: Record<string, string>;
  /** Only for a wallet that signs the funds' prices. */
  desk: { state: "soon" | "out"; told: number } | null;
};
export const NOTHING_SEEN: Seen = { ranges: {}, loan: null, loop: null, rate: null, prices: {}, orders: {}, audits: {}, told: {}, desk: null };
export const QUIET = 30 * 60_000;
/** Venus can sell at 100%, so 70% leaves time to act. The same line the loan page draws. */
export const LOAN_LINE = 70;
export const RATE_STEP = 0.5;

export type RangeNow = { id: string; pair: string; spot: Spot; /** How far from the nearest end, in percent. */ away: number; /** The helper has a rule for it. */ helped: boolean; /** A move would cost more than they allow. */ stuck?: boolean };
const near = (n: number) => `${n < 1 ? n.toFixed(2) : n.toFixed(1)}%`;

/** Does something they asked for by hand. Until it's done and read again, Bulan doesn't take the credit for what changed. */
let byHandUntil = 0;
export const doneByHand = async <R>(work: () => Promise<R>): Promise<R> => { byHandUntil = Infinity; try { return await work(); } finally { byHandUntil = Date.now() + 5_000; } };
export const justByHand = () => Date.now() < byHandUntil;

export function rangeNews(seen: Seen, now: readonly RangeNow[], at: number, byHand = false): { news: News[]; seen: Seen } {
  const news: News[] = [], ranges: Seen["ranges"] = {}, gone = Object.entries(seen.ranges).filter(([id]) => !now.some((r) => r.id === id)).map(([, r]) => r);
  for (const r of now) {
    const was = seen.ranges[r.id], tell = (kind: News["kind"], text: string, go: string) => news.push({ key: `range-${r.id}`, kind, text, go, href: "/app/pools", page: `/app/pools/${r.pair.toLowerCase().replace("/", "-")}` });
    let told = was?.told ?? 0;
    if (!was && !byHand && r.helped && r.spot === "in" && gone.some((g) => g.pair === r.pair)) tell("good", `Bulan moved your ${r.pair} range. It’s around today’s price again.`, "Look");
    else if (was?.spot === "out" && r.spot !== "out") { if (!byHand) tell("good", `${r.pair} is back in your range, and earning.`, "Look"); told = 0; }
    else if (r.spot !== "in" && r.spot !== was?.spot && (r.spot === "out" || at - told > QUIET)) {
      if (r.spot === "out") tell("warn", r.helped ? `${r.pair} left your range. Bulan moves it back when it can.` : `${r.pair} left your range, so it isn’t earning.`, r.helped ? "Look" : "Move it");
      else if (!r.helped) tell("warn", `${r.pair} is nearly out of your range. The price is ${near(r.away)} from the end.`, "Look");
      told = at;
    }
    else if (r.stuck && !was?.stuck) tell("warn", `Moving your ${r.pair} range would cost more than your limit, so Bulan is waiting.`, "Look");
    ranges[r.id] = { pair: r.pair, spot: r.spot, told, ...(r.stuck && was && { stuck: true }) };
  }
  return { news, seen: { ...seen, ranges } };
}

/** `used` is how much of the borrowing limit is used, in percent. Null when there's no loan. A loop that Bulan looks after has its own notes. */
export function loanNews(seen: Seen, used: number | null, at: number, looked = false): { news: News[]; seen: Seen } {
  const high = used !== null && used >= LOAN_LINE, was = seen.loan;
  const speak = high && !looked && !was?.high && at - (was?.told ?? 0) > QUIET;
  return { news: speak ? [{ key: "loan", kind: "warn", text: `Your loan uses ${used.toFixed(0)}% of its limit. At 100%, Venus can sell part of what backs it.`, go: "Look", href: "/app/lend?do=repay" }] : [], seen: { ...seen, loan: { high, told: speak ? at : (was?.told ?? 0) } } };
}
/** Close is when the helper may make the loop smaller. Late is when Venus lets nothing out any more, so it can't. */
export type LoopSpot = "far" | "close" | "late";
/** `owed` is the loan in dollars. Null when it isn't looking after a loop. */
export type LoopNow = { coin: string; times: number; owed: number; at: LoopSpot };
export function loopNews(seen: Seen, now: LoopNow | null, byHand = false): { news: News[]; seen: Seen } {
  const was = seen.loop, tell = (kind: News["kind"], text: string): News[] => [{ key: "loop", kind, text, go: "Look", href: "/app/loop" }];
  const near = !!was && was.at !== "far", news = !now ? []
    : now.at === "late" ? (was?.at === "late" ? [] : tell("warn", `Your ${now.coin} loop is too close to a sale for Bulan to help. Make it smaller yourself, or close it.`))
    : now.at === "close" ? (near ? [] : tell("warn", `${now.coin} fell close to the price where Venus sells. Bulan makes your loop smaller when it can.`))
    : !near || byHand ? [] : now.owed < was.owed * 0.98 ? tell("good", `Bulan made your ${now.coin} loop smaller. It’s ${now.times.toFixed(1)}× now.`) : tell("good", `${now.coin} is further from the price where Venus sells again.`);
  // What it owed when the coin came close is what tells a smaller loan from a better price.
  return { news, seen: { ...seen, loop: now && { coin: now.coin, owed: near && now.at !== "far" ? was.owed : now.owed, at: now.at } } };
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

/** `left` is how many seconds the oldest signed price still counts. When it runs out nobody can buy, so whoever signs hears it two days before, and twice a day until it's done. */
export function deskNews(seen: Seen, left: number, at: number): { news: News[]; seen: Seen } {
  const state = left <= 0 ? "out" : left < 2 * 86_400 ? "soon" : null, was = seen.desk;
  if (!state) return { news: [], seen: { ...seen, desk: null } };
  if (was?.state === state && at - was.told < 12 * 3_600_000) return { news: [], seen };
  const hours = Math.max(1, Math.round(left / 3_600)), span = hours >= 36 ? "2 days" : hours >= 24 ? "a day" : `${hours} hour${hours === 1 ? "" : "s"}`;
  return { news: [{ key: "desk", kind: "warn", text: state === "out" ? "Your fund prices ran out, so nobody can buy. Sign new ones to open buying again." : `Your fund prices run out in about ${span}. Sign new ones so buying stays open.`, go: "Sign them", href: "/app/manager" }], seen: { ...seen, desk: { state, told: at } } };
}

export type OrderNow = { id: string; /** A fund, or "vault". */ fund: string; name: string; /** The vault's own dollar, when it isn't USDT. */ coin?: "USDC"; way: "buy" | "out"; /** It waits for others, the batch can close, your share is ready, it was called off, or it's all over. */ state: "in" | "close" | "collect" | "back" | "paid"; /** Set when it brings both shares and USDT. */ both?: boolean };
/**
 * A private order needs you at two or three moments. The rest of the time it only waits for other people. `byHand` is true when they
 * just did something themselves, so nobody is told what they already know.
 */
export function orderNews(seen: Seen, now: readonly OrderNow[], byHand = false): { news: News[]; seen: Seen } {
  // Over, and nothing of theirs is left at the desk: somebody handed it to them. We only say so for an order we knew about.
  const paid = now.filter((o) => o.state === "paid" && seen.orders[o.id] && !byHand), live = now.filter((o) => o.state !== "paid");
  const over = paid.map((o): News => ({ key: `order-${o.id}`, kind: "good", text: `Your private ${o.name} order is finished. What it brought is in your sealed balance.`, go: "See it", href: "/app/sealed" }));
  const news = live.filter((o) => o.state !== "in" && seen.orders[o.id] !== o.state).map((o): News => ({
    key: `order-${o.id}`, kind: o.state === "back" ? "warn" : "good", href: o.fund === "vault" ? privateLink(o.coin ?? "USDT", o.way === "out") : `/app/funds/${o.fund}?private${o.way === "out" ? "&do=out" : ""}`,
    ...(o.state === "close" ? { text: `Enough wallets are in. Your private ${o.name} order can be closed now.`, go: "Close it" }
      : o.state === "collect" ? { text: `Your batch is finished. Your ${o.both ? `shares and ${o.coin ?? "USDT"} are` : o.way === "buy" ? `${o.name} ${o.fund === "vault" ? "shares" : "units"} are` : `${o.coin ?? "USDT"} is`} ready to collect.`, go: "Collect" }
      : { text: `Your private ${o.name} order didn’t go through. Your money is waiting for you.`, go: "Take it back" }),
  }));
  return { news: [...over, ...news], seen: { ...seen, orders: Object.fromEntries(live.map((o) => [o.id, o.state])) } };
}

export type AuditNow = { id: string; /** The auditor's name. */ who: string; waiting: boolean; /** They looked, and could still look. */ opened: boolean; /** In milliseconds. */ answerBy: number };
/** An auditor asked. Said once when it comes, once more on the last day, and once when they've looked, because then it can stop. */
export function auditNews(seen: Seen, now: readonly AuditNow[], time: number): { news: News[]; seen: Seen } {
  const say = (a: AuditNow): (typeof TOLD)[number] | null => (a.opened ? "opened" : !a.waiting || a.answerBy <= time ? null : a.answerBy - time < 864e5 ? "last day" : "asked");
  // What was said stays said while the question is on their list. Stopping it brings the question back, but not the note.
  const fresh = now.flatMap((a) => { const s = say(a), had = seen.audits[a.id] as (typeof TOLD)[number] | undefined; return s && TOLD.indexOf(s) > (had ? TOLD.indexOf(had) : -1) ? [{ ...a, say: s, had }] : []; });
  const news = fresh.map((a): News => ({
    key: `audit-${a.id}`, kind: a.say === "opened" ? "good" : "warn", go: a.say === "opened" ? "Stop it" : "Answer", href: "/app/access",
    text: a.say === "opened" ? `${a.who} opened what you shared. If that was all, you can stop it now.` : a.had ? `${a.who} is still waiting for your answer. Today is the last day.` : `${a.who} asks to see some of your sealed amounts. You decide.`,
  }));
  return { news, seen: { ...seen, audits: { ...Object.fromEntries(Object.entries(seen.audits).filter(([id]) => now.some((a) => a.id === id))), ...Object.fromEntries(fresh.map((a) => [a.id, a.say])) } } };
}

/** Something that's in one state now. It's told once, when it gets into a state worth a note. */
export type Event = { id: string; state: string; news?: Omit<News, "key"> };
/** `group` keeps payday, family and auditors apart, so one that isn't read yet can't make the others forget. */
export function eventNews(seen: Seen, group: "moon" | "family" | "auditor", now: readonly Event[], byHand = false): { news: News[]; seen: Seen } {
  const key = (e: Event) => `${group}-${e.id}`, rest = Object.entries(seen.told).filter(([k]) => !k.startsWith(`${group}-`));
  return { news: byHand ? [] : now.flatMap((e) => (e.news && seen.told[key(e)] !== e.state ? [{ ...e.news, key: key(e) }] : [])), seen: { ...seen, told: Object.fromEntries([...rest, ...now.map((e) => [key(e), e.state])]) } };
}
/** Only for somebody with savings in it. `known` are the paydays we were already waiting for, so an old one isn't told as news. */
export const moonEvents = (p: { id: number; due: boolean; done: boolean; mine: boolean }[], seen: Seen): Event[] => p.map((x) => ({
  id: String(x.id), state: x.done ? "done" : x.due ? "due" : "wait",
  ...(x.done ? seen.told[`moon-${x.id}`] && { news: { kind: "good" as const, text: "Payday is done. Your interest went where you said it should go.", go: "See it", href: "/app/moon" } }
    : x.due && { news: { kind: "good" as const, text: "It’s payday. When somebody presses the button, everybody gets paid. It can be you.", go: "Open it", href: "/app/moon" } }),
}));
export type Kin = { owner: string; /** They named you and you haven't answered, you may ask, or you may collect. */ at: "named" | "ask" | "collect" | "quiet" };
export const familyEvents = (asked: boolean, kin: readonly Kin[]): Event[] => [
  { id: "mine", state: asked ? "asked" : "fine", ...(asked && { news: { kind: "warn" as const, text: "Your family asked for your savings. If you’re here, say so and nothing moves.", go: "I’m here", href: "/app/moon/family" } }) },
  ...kin.map((x): Event => ({ id: x.owner.toLowerCase(), state: x.at, ...(x.at !== "quiet" && { news: { kind: "good" as const, href: "/app/moon/family", ...(x.at === "named" ? { text: "Somebody named you as their family. Say yes if you know them.", go: "Look" } : x.at === "ask" ? { text: "Somebody who named you has been quiet for a long time. You can ask for their savings now.", go: "Look" } : { text: "Your part of somebody’s savings is ready for you to collect.", go: "Collect" }) } }) })),
];
/** For us, who decide, and for a country's own auditors, who may say what they think. */
export const auditorEvents = (rows: readonly { id: string; country: string; decide: boolean }[]): Event[] => rows.map((x) => ({ id: x.id, state: "open", news: { kind: "good", text: `Somebody applied to become an auditor for ${x.country}.${x.decide ? "" : " You can say what you think."}`, go: "Look", href: "/app/access" } }));

const SPOTS = ["in", "edge", "out"], STATES = ["in", "close", "collect", "back"];
/** An old or edited save starts again from nothing. */
export function cleanSeen(x: unknown): Seen {
  const s = (x ?? {}) as Partial<Seen>, ok = (o: unknown): o is Record<string, unknown> => !!o && typeof o === "object" && !Array.isArray(o);
  const ranges = ok(s.ranges) ? Object.fromEntries(Object.entries(s.ranges).filter(([id, r]) => /^\d{1,30}$/.test(id) && ok(r) && SPOTS.includes(String(r.spot)) && typeof r.told === "number" && typeof r.pair === "string").slice(0, 60).map(([id, r]) => { const x = r as Seen["ranges"][string]; return [id, { pair: x.pair, spot: x.spot, told: x.told, ...(x.stuck === true && { stuck: true }) }]; })) : {};
  return {
    ranges: ranges as Seen["ranges"],
    loan: ok(s.loan) && typeof s.loan.high === "boolean" && typeof s.loan.told === "number" ? { high: s.loan.high, told: s.loan.told } : null,
    loop: ok(s.loop) && typeof s.loop.coin === "string" && typeof s.loop.owed === "number" && ["far", "close", "late"].includes(String(s.loop.at)) ? { coin: s.loop.coin, owed: s.loop.owed, at: s.loop.at } : null,
    rate: typeof s.rate === "number" && Number.isFinite(s.rate) ? s.rate : null,
    prices: ok(s.prices) ? (Object.fromEntries(Object.entries(s.prices).filter(([, v]) => typeof v === "string").slice(0, 20)) as Record<string, string>) : {},
    orders: ok(s.orders) ? (Object.fromEntries(Object.entries(s.orders).filter(([, v]) => STATES.includes(String(v))).slice(0, 40)) as Seen["orders"]) : {},
    audits: ok(s.audits) ? (Object.fromEntries(Object.entries(s.audits).filter(([id, v]) => /^\d{1,30}$/.test(id) && (TOLD as readonly unknown[]).includes(v)).slice(0, 40)) as Seen["audits"]) : {},
    told: ok(s.told) ? (Object.fromEntries(Object.entries(s.told).filter(([id, v]) => /^(moon|family|auditor)-\w{1,64}$/.test(id) && typeof v === "string" && v.length < 12).slice(0, 60)) as Seen["told"]) : {},
    desk: ok(s.desk) && (s.desk.state === "soon" || s.desk.state === "out") && typeof s.desk.told === "number" ? { state: s.desk.state, told: s.desk.told } : null,
  };
}
