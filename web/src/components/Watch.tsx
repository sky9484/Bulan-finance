"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { Address } from "viem";
import { useAccount, useReadContracts } from "wagmi";
import { oracleAbi } from "@/lib/abi";
import { SHORT } from "@/lib/brand";
import { deployment, isDeployed } from "@/lib/deployment";
import { say } from "@/lib/flow";
import { fmtAmount } from "@/lib/format";
import { useVenusRates } from "@/lib/live";
import { pairName, shownPrice } from "@/lib/pool3";
import { getPrefs, usePrefs } from "@/lib/prefs";
import { MANAGER_ROLE } from "@/lib/prices";
import { usePrivate } from "@/lib/private";
import { type PrivateAt, privateVaults } from "@/lib/sealed";
import { spotOf, toEdge } from "@/lib/ranges";
import { countryName } from "@/lib/audit";
import { collected, MOST, saidYes, stand } from "@/lib/family";
import { useAudit } from "@/lib/useAudit";
import { useFamily } from "@/lib/useFamily";
import { useMoon } from "@/lib/useMoon";
import { holds, useDesk } from "@/lib/useDesk";
import { useFunds } from "@/lib/useFunds";
import { useLoop } from "@/lib/useLoop";
import { useLoopAuto } from "@/lib/useOneClick";
import { useVaultDesk } from "@/lib/useVaultDesk";
import { useMyRanges } from "@/lib/usePool3";
import { useVenus } from "@/lib/useVenus";
import { limitUsed } from "@/lib/venus";
import { auditNews, auditorEvents, cleanSeen, deskNews, eventNews, familyEvents, justByHand, type Kin, loanNews, loopNews, moonEvents, type News, orderNews, type OrderNow, priceNews, rangeNews, rateNews, type Seen } from "@/lib/watch";

const SLOT = "bulan.watch.v1";
const all = (): Record<string, unknown> => { try { const x: unknown = JSON.parse(localStorage.getItem(SLOT) ?? "{}"); return x && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, unknown>) : {}; } catch { return {}; } };

/** Shows a note outside the page. Only when they said yes, and only when they're looking at something else. */
function outside(n: News, open: () => void) {
  if (!getPrefs().browserNotes || !document.hidden || typeof Notification === "undefined" || Notification.permission !== "granted") return;
  try {
    const note = new Notification(SHORT, { body: n.text, tag: `bulan-${n.key}`, icon: "/brand/bulan.svg" });
    note.onclick = () => { focus(); open(); note.close(); };
  } catch { /* phones only allow notes from an installed app */ }
}
/** Compares with what was already said for this wallet, says what's new, and remembers it. Every tab shares one memory, so two tabs don't both speak. */
function useTell(me: Address) {
  const router = useRouter();
  return useCallback((look: (seen: Seen) => { news: News[]; seen: Seen }) => {
    const { news, seen } = look(cleanSeen(all()[me]));
    try { localStorage.setItem(SLOT, JSON.stringify({ ...all(), [me]: seen })); } catch { /* private window: it may repeat itself after a reload */ }
    // Two ranges of one pair often say the same thing. Once is enough.
    // On the page that shows it already, a short line is enough: a button there would lead nowhere.
    const at = location.pathname.replace(/\/$/, "");
    for (const n of news.filter((x, i) => news.findIndex((y) => y.text === x.text) === i)) { say(n.text, n.kind, at === n.href.split("?")[0] || at === n.page ? undefined : { name: n.go, href: n.href, key: n.key }); outside(n, () => router.push(n.href)); }
  }, [me, router]);
}

/** Looks after what you have while Bulan is open, in this tab or behind others. It only speaks. It can't move anything. */
export function Watch() {
  const { address } = useAccount(), p = usePrefs();
  if (!address) return null;
  return <><Audits key={`a${address}`} me={address} /><Payday key={`m${address}`} me={address} speak={p.orderAlerts} />{p.orderAlerts && <Orders key={`o${address}`} me={address} />}{p.rangeAlerts && <Ranges key={`r${address}`} me={address} />}{p.loanAlerts && <><Loan key={`l${address}`} me={address} /><Loop key={`x${address}`} me={address} /></>}{p.rateAlerts && <Rate me={address} />}{p.priceAlerts && <Prices key={`p${address}`} me={address} />}<Signer key={`s${address}`} me={address} /></>;
}
/** Is that batch on screen already? A fund shows one way at a time. A vault's batch is the same one, whichever way you're looking. */
const onScreen = ({ href }: News) => {
  const to = new URL(href, location.origin), here = new URLSearchParams(location.search);
  return href === location.pathname + location.search || (to.pathname === "/app/vault" && location.pathname === "/app/vault" && to.searchParams.has("private") && here.has("private") && to.searchParams.get("v") === here.get("v"));
};
/** An auditor asked to see something. There's no switch for this one: you should always hear about it. */
function Audits({ me }: { me: Address }) {
  const { asked, name, ready, keeper, toDecide, toRemark } = useAudit(60_000, true), tell = useTell(me), key = JSON.stringify(asked.map((a) => [String(a.id), a.state, a.openedAt, name(a.auditor)]));
  useEffect(() => { if (ready) tell((seen) => auditNews(seen, asked.map((a) => ({ id: String(a.id), who: name(a.auditor), waiting: a.state === "waiting", opened: a.state === "sharing" && a.openedAt > 0, answerBy: a.answerBy * 1000 })), Date.now())); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [ready, key, tell]);
  const waits = JSON.stringify((keeper ? toDecide : toRemark).map((a) => ({ id: String(a.id), country: countryName(a.country), decide: keeper })));
  useEffect(() => { if (ready) tell((seen) => eventNews(seen, "auditor", auditorEvents(JSON.parse(waits)), justByHand())); }, [ready, waits, tell]);
  return null;
}
/** Payday and family need a contract of ours. Until that's there, nothing is read. */
function Payday({ me, speak }: { me: Address; speak: boolean }) {
  const side = usePrivate();
  return side?.moon ? <>{speak && <Moon me={me} />}{side.family && <Family me={me} />}</> : null;
}
function Moon({ me }: { me: Address }) {
  const m = useMoon(60_000), tell = useTell(me), rows = m.member ? [m.next, ...m.past].flatMap((p) => (p ? [{ id: p.id, due: p.at * 1000 <= Date.now(), done: p.state === "done" && !p.mine, mine: !!p.mine }] : [])) : [], key = JSON.stringify(rows);
  useEffect(() => { if (m.member !== undefined && !m.loading) tell((seen) => eventNews(seen, "moon", moonEvents(JSON.parse(key), seen), justByHand())); }, [m.member, m.loading, key, tell]);
  return null;
}
/** Being named, being asked and being able to collect. There's no switch for this one either. */
function Family({ me }: { me: Address }) {
  const f = useFamily(60_000, true), tell = useTell(me), now = Date.now() / 1000, asked = stand(f.plan, now, f.times).at === "asked";
  const kin = f.naming.map(({ owner, plan, place }): Kin => { const at = stand(plan, now, f.times).at; return { owner, at: place === MOST || collected(plan, place) ? "quiet" : at === "open" ? "collect" : at === "ready" ? "ask" : saidYes(plan, place) ? "quiet" : "named" }; }), key = JSON.stringify(kin);
  useEffect(() => { if (f.ready) tell((seen) => eventNews(seen, "family", familyEvents(asked, JSON.parse(key)), justByHand())); }, [f.ready, asked, key, tell]);
  return null;
}
/** Each private desk is read on its own, and the notes are told together. Where the batch is already on screen, it speaks for itself. */
function Orders({ me }: { me: Address }) {
  const side = usePrivate(), tell = useTell(me), [found, set] = useState<Record<string, OrderNow[]>>({});
  const desks = Object.entries(side?.funds ?? {}).flatMap(([fund, f]) => (["buy", "out"] as const).map((way) => ({ id: `${fund}-${way}`, fund, way, desk: way === "buy" ? f.buy : f.exit })));
  const vaults = privateVaults(side), ids = [...desks.map((d) => d.id), ...vaults.map((v) => v.to)], ready = ids.length > 0 && ids.every((id) => found[id]);
  const report = useCallback((id: string, list: OrderNow[]) => set((x) => (JSON.stringify(x[id]) === JSON.stringify(list) ? x : { ...x, [id]: list })), []);
  useEffect(() => { if (ready) tell((seen) => { const x = orderNews(seen, Object.values(found).flat(), justByHand()); return { seen: x.seen, news: x.news.filter((n) => !onScreen(n)) }; }); }, [ready, found, tell]);
  return <>{desks.map((d) => <DeskWatch key={d.id} {...d} report={report} />)}{vaults.map((v) => <VaultWatch key={v.to} v={v} report={report} />)}</>;
}
/** Nothing changes on the chain when the waiting time ends, so we look again at that moment. */
function useWake(closes: number) {
  const [, wake] = useState(0);
  useEffect(() => {
    const left = closes * 1000 - Date.now();
    if (left <= 0 || left > 864e5) return;
    // A computer that slept is late with its timers, so coming back to this tab counts too.
    const look = () => wake((x) => x + 1), t = setTimeout(look, left + 500);
    document.addEventListener("visibilitychange", look);
    return () => { clearTimeout(t); document.removeEventListener("visibilitychange", look); };
  }, [closes]);
}
/** A vault's desk takes orders both ways in one batch, so one look covers it. */
function VaultWatch({ v, report }: { v: PrivateAt; report: (id: string, list: OrderNow[]) => void }) {
  const [mine, setMine] = useState(false), d = useVaultDesk(v.desk, mine ? 15_000 : 60_000, mine), b = d.now;
  useWake(b?.isIn ? b.closesAt : 0);
  useEffect(() => {
    if (!b) return;
    setMine(b.isIn || d.past.some((x) => x.isIn));
    const one = (x: typeof b, state: OrderNow["state"]): OrderNow => ({ id: `${v.to}-${x.id}`, fund: "vault", name: v.name, ...(v.id === "USDC" && { coin: v.id }), way: x.mine.money ? "buy" : "out", state, ...(x.mine.money && x.mine.shares && { both: true }) }), late = b.closesAt > 0 && Date.now() / 1000 >= b.closesAt;
    report(v.to, [...(b.isIn ? [one(b, late && b.wallets >= (d.minOrders ?? 3) ? "close" : "in")] : []), ...d.past.flatMap((x) => (x.state === "closing" ? (x.isIn ? [one(x, "in")] : []) : x.isIn ? [one(x, x.state === "done" ? "collect" : "back")] : [one(x, "paid")]))]);
  });
  return null;
}
function DeskWatch({ id, fund, way, desk, report }: { id: string; fund: string; way: "buy" | "out"; desk: Address; report: (id: string, list: OrderNow[]) => void }) {
  // With nothing in it, a look a minute is plenty. With an order in it, we also look while Bulan is behind another tab.
  const [mine, setMine] = useState(false), d = useDesk(desk, mine ? 15_000 : 60_000, mine), b = d.now, name = deployment.funds.find((f) => f.key === fund)?.name ?? "fund";
  useWake(b?.isIn ? b.closesAt : 0);
  useEffect(() => {
    if (!b) return;
    setMine(holds(d));
    const one = (n: bigint, state: OrderNow["state"]): OrderNow => ({ id: `${id}-${n}`, fund, name, way, state }), late = b.closesAt > 0 && Date.now() / 1000 >= b.closesAt;
    report(id, [...(b.isIn ? [one(b.id, late && b.wallets >= (d.minOrders ?? 3) ? "close" : "in")] : []), ...d.past.flatMap((x) => (x.state === "closing" ? (x.isIn ? [one(x.id, "in")] : []) : x.isIn ? [one(x.id, x.state === "done" ? "collect" : "back")] : [one(x.id, "paid")]))]);
  });
  return null;
}
function Ranges({ me }: { me: Address }) {
  const { data, dataUpdatedAt } = useMyRanges(), tell = useTell(me);
  useEffect(() => {
    if (data) tell((seen) => rangeNews(seen, data.all.map((h) => ({ id: String(h.id), pair: pairName(h.pair), spot: spotOf(h), away: toEdge(h, shownPrice(h.pair, h.now)), helped: !!h.rule && data.allowed, stuck: h.waits?.cost !== undefined })), Date.now(), justByHand()));
  }, [data, dataUpdatedAt, tell]);
  return null;
}
function Loan({ me }: { me: Address }) {
  const v = useVenus(true), { live, ready } = useLoopAuto(true), tell = useTell(me), used = v.ready && v.debtUsd > 0n ? limitUsed(v.debtUsd, v.limitUsd + v.idleUsd) : null;
  useEffect(() => { if (v.ready && ready) tell((seen) => loanNews(seen, used, Date.now(), live)); }, [v.ready, ready, used, live, tell]);
  return null;
}
function Loop({ me }: { me: Address }) {
  const { v, open, worth, usdc } = useLoop(true), auto = useLoopAuto(true), tell = useTell(me), ready = v.ready && auto.ready && !!auto.helper;
  const coin = open && open !== "USDC" ? open : null, mine = !!coin && auto.live && auto.rule!.coin === coin, has = coin ? Number(worth(coin)) / 1e18 : 0, owed = Math.round((Number(usdc.debt) * Number(usdc.price)) / 1e34) / 100, at = auto.look?.why === "Ready" ? "close" : auto.look?.why === "TooLate" ? "late" : "far";
  useEffect(() => { if (ready) tell((seen) => loopNews(seen, mine ? { coin: coin!, times: has > owed ? has / (has - owed) : 0, owed, at } : null, justByHand())); }, [ready, mine, coin, has, owed, at, tell]);
  return null;
}
function Rate({ me }: { me: Address }) {
  const { data } = useVenusRates(), tell = useTell(me), rate = data?.USDT.supply;
  useEffect(() => { if (rate !== undefined) tell((seen) => rateNews(seen, rate)); }, [rate, tell]);
  return null;
}
/** Buying a fund needs a price that isn't old. Whoever signs those prices hears about it in time. */
function Signer({ me }: { me: Address }) {
  const q = useReadContracts({ contracts: deployment.funds.map((f) => ({ address: f.oracle, abi: oracleAbi, functionName: "hasRole", args: [MANAGER_ROLE, me] }) as const), query: { enabled: isDeployed, staleTime: Infinity } });
  return q.data?.some((r) => r.result === true) ? <OldPrices me={me} /> : null;
}
function OldPrices({ me }: { me: Address }) {
  const { funds } = useFunds(), tell = useTell(me), ends = funds.map((f) => (f.asOf === undefined || f.maxAge === undefined ? null : f.asOf + f.maxAge)), first = ends.some((e) => e === null) ? null : Math.min(...(ends as number[]));
  useEffect(() => { if (first !== null) tell((seen) => deskNews(seen, first - Date.now() / 1000, Date.now())); }, [first, tell]);
  return null;
}
function Prices({ me }: { me: Address }) {
  const { funds } = useFunds(), tell = useTell(me);
  const lines = funds.filter((f) => f.nav !== undefined && (f.units ?? 0n) > 0n).map((f) => `${f.key}|${fmtAmount(f.nav!, 18, 4)}`).join(), ready = funds.every((f) => f.nav !== undefined && f.units !== undefined);
  useEffect(() => {
    if (ready) tell((seen) => priceNews(seen, lines ? lines.split(",").map((l) => { const [key, price] = l.split("|"); return { key, price, name: deployment.funds.find((f) => f.key === key)!.name }; }) : []));
  }, [ready, lines, tell]);
  return null;
}
