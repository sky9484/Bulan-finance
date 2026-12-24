"use client";
import { useMemo, useRef, useState } from "react";
import { openAsk } from "@/lib/ask";
import { ago, fmtPct, fmtUsdCompact } from "@/lib/format";
import { usePoolDepth, usePools, useVenusRates } from "@/lib/live";
import { POOL_THIN, RANGES, SHAPE_NAME, type Pool } from "@/lib/pools";
import { around, fmtPrice, position, yearly, type Range } from "@/lib/range";
import { Icon } from "./icons";
import { Iso } from "./Marks";
import { Flash } from "./motion";
import { RangePicker } from "./RangePicker";
import { MyPositions, TestPool } from "./TestPool";
import { Kv, Msg, Skel, StatusTag } from "./ui";

const SHOW = [["all", "All"], ["same", "Same value"], ["moves", "Coins that move"], ["bins", "Price bins"]] as const;
type Show = (typeof SHOW)[number][0];
const FEW = 8, PUT = 1000, MINE = "testnet";
const money = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = (n: number, d = 1) => `${n < 0 ? "−" : n > 0 ? "+" : ""}${Math.abs(n).toFixed(d)}%`;

function TryIt({ p, saving }: { p: Pool; saving?: number }) {
  const kind = p.same ? "same" : "moves", ranged = p.shape !== "stable" && p.price !== null, now = p.price ?? 1;
  const [picked, setRange] = useState<Range | null>(null), [move, setMove] = useState(0);
  const depth = usePoolDepth(ranged && p.map ? p.id : null), steps = depth.data?.steps;
  const range = picked ?? around(now, RANGES[kind][1]), limit = p.same ? 5 : 60, later = now * (1 + move / 100);
  const r = position(PUT, range, now, later), away = now < range.lo || now > range.hi;
  // With the price steps known, this is your own share of today's fees. Without them, it's the pool's average.
  const own = ranged && steps?.length && p.usd !== null ? yearly({ fees: p.fees, money: p.money, price: now, usd: p.usd }, steps, PUT, range) : null;
  const rate = own ?? (ranged && away ? 0 : p.fees), fees = (PUT * rate) / 100, gap = r.worth - r.held;
  const days = gap < -0.005 && fees > 0 ? (-gap / fees) * 365 : null;
  const pays = p.same && saving !== undefined && saving > rate;
  return (
    <section className="panel gap s pick" aria-label={p.name}>
      <div className="pickhead"><div><h2>{p.a}/<wbr />{p.b}</h2><p>{SHAPE_NAME[p.shape]}, on PancakeSwap</p></div><span className="d num rateb"><Flash value={rate}>{fmtPct(rate)}</Flash><small>{own !== null ? "in fees a year in this range, at today’s pace" : "in fees a year, at today’s pace"}</small></span></div>
      {ranged && (
        <>
          <RangePicker a={p.a} b={p.b} now={now} value={range} onChange={setRange} same={p.same} steps={steps} />
          {!!steps?.length && <p className="note">The bars show where everyone’s money sits right now.</p>}
          {away && <Msg kind="warn" icon={<Icon name="Clock" />}>Today’s price is outside this range. Your money would wait, and earn nothing until the price gets there.</Msg>}
          <div className="field">
            <label htmlFor="move">{move === 0 ? `If ${p.a} moves` : <>If {p.a} goes to {fmtPrice(later)} {p.b} <span className="note">({pct(move, p.same ? 1 : 0)})</span></>}</label>
            <input id="move" type="range" min={-limit} max={limit} step={p.same ? 0.1 : 1} value={move} onChange={(e) => setMove(Number(e.target.value))} aria-valuetext={`${fmtPrice(later)} ${p.b}, ${pct(move)}`} />
          </div>
          <div className="getback" aria-live="polite">
            <span>${money(PUT)} in the pool would be worth, before fees</span>
            <b className="d num">${money(r.worth)}</b>
            <span className={gap < -0.005 ? "down" : ""}>{gap < -0.005 ? `$${money(-gap)} less than just keeping both coins` : "The same as just keeping both coins"}</span>
          </div>
          <p className={r.inRange ? "" : "down"}><b>{r.inRange ? "Still earning fees." : "Earning nothing there."}</b> {r.inRange ? "That price is inside your range." : `That price is outside your range, and you’d hold only ${r.left === "a" ? p.a : p.b}.`}{days !== null && r.inRange ? ` At today’s pace, fees need ${days > 3650 ? "over 10 years" : days < 1.5 ? "about a day" : `about ${Math.ceil(days)} days`} to make up the gap.` : ""}</p>
        </>
      )}
      {(pays || p.money < POOL_THIN) && (
        <Msg kind="warn" icon={<Icon name="Warning" />}>
          {pays && <p><b>Plain saving pays more today.</b> Lending USDT on Venus pays {fmtPct(saving)} a year.</p>}
          {p.money < POOL_THIN && <p><b>Little money in it.</b> With {fmtUsdCompact(p.money)} here, one big trade moves the price.</p>}
        </Msg>
      )}
      <Kv rows={[
        [`Fees on $${money(PUT)}, a year`, `$${money(fees)}`],
        own !== null && ["The pool’s average", `${fmtPct(p.fees)} a year`],
        ["Fee on each trade", p.tier === null ? "Changes" : `${p.tier}%`],
        ["Traded in the last day", fmtUsdCompact(p.volume)],
        ["Money in the pool", fmtUsdCompact(p.money)],
      ]} />
      <button className="btn full" disabled>Adding money opens on mainnet</button>
      <div className="twobtn"><a className="btn line sm" href={p.url} target="_blank" rel="noreferrer">PancakeSwap<Icon name="Out" /></a><button type="button" className="btn line sm" onClick={() => openAsk({ q: `How would I earn in the ${p.name} pool, and what could go wrong?` })}><Icon name="Ask" />Ask about it</button></div>
      <p className="note">{p.shape === "stable" ? "This pool spreads the money for you, so there’s no range to pick." : "An example, not a quote. It holds only while the price stays in your range and people trade as much as today."}</p>
    </section>
  );
}

export function PoolsScreen() {
  const { data, isError } = usePools();
  const venus = useVenusRates();
  const [show, setShow] = useState<Show>("all");
  const [sort, setSort] = useState<"money" | "fees">("money");
  const [all, setAll] = useState(false);
  // The pool that works today comes first. The others show real figures from mainnet.
  const [id, setId] = useState<string>(MINE);
  const stay = useRef<HTMLDivElement>(null);
  const pick = (x: string) => { setId(x); if (matchMedia("(max-width:1080px)").matches) requestAnimationFrame(() => stay.current?.scrollIntoView({ block: "start" })); };
  const rows = useMemo(() => {
    const m = (data?.pools ?? []).filter((p) => show === "all" || (show === "bins" ? p.shape === "bins" : p.same === (show === "same")));
    return sort === "fees" ? [...m].sort((a, b) => b.fees - a.fees) : m;
  }, [data, show, sort]);
  const picked = id === MINE ? null : data?.pools.find((p) => p.id === id) ?? null;

  return (
    <div className="gap">
      <div className="g2 yieldgrid">
        <div className="gap">
        <button type="button" className="tryrow" aria-pressed={!picked} data-guide="pool-try" onClick={() => pick(MINE)}><Iso name="pools" size={52} /><span><b>BNB/USDT, for real</b><small>Works now, with free test coins</small></span><StatusTag s="Testnet" /></button>
        <MyPositions />
        <section className="panel" data-guide="pool-list">
          <div className="sh"><h2>Pools on mainnet</h2><StatusTag s="Live rates" /></div>
          {isError && !data && <Msg kind="err">PancakeSwap isn’t answering, so its pools are missing. We’ll keep trying.</Msg>}
          <div className="filters">
            <div className="chips" role="group" aria-label="Kind">{SHOW.map(([k, t]) => <button key={k} type="button" aria-pressed={show === k} onClick={() => { setShow(k); setAll(false); }}>{t}</button>)}</div>
            <div className="two"><label><span>Sort by</span><select value={sort} onChange={(e) => setSort(e.target.value as "money" | "fees")}><option value="money">Most money in it</option><option value="fees">Highest fees</option></select></label></div>
          </div>
          <table className="stack markets">
            <thead><tr><th>Pool</th><th>Fees, a year</th><th>Kind</th><th>Traded in a day</th><th>Money in it</th></tr></thead>
            <tbody>
              {(all ? rows : rows.slice(0, FEW)).map((p) => (
                <tr key={p.id} className={picked?.id === p.id ? "picked" : ""} onClick={() => pick(p.id)}>
                  <th scope="row"><button type="button" className="rowpick" aria-pressed={picked?.id === p.id}>{p.name}<small>{p.tier === null ? "Fee changes" : `${p.tier}% a trade`}</small></button></th>
                  <td data-l="Fees, a year" className="num"><b><Flash value={p.fees}>{fmtPct(p.fees)}</Flash></b></td>
                  <td data-l="Kind">{SHAPE_NAME[p.shape]}</td>
                  <td data-l="Traded in a day" className="num">{fmtUsdCompact(p.volume)}</td>
                  <td data-l="Money in it" className="num">{fmtUsdCompact(p.money)}{p.money < POOL_THIN && <small className="thin">Thin</small>}</td>
                </tr>
              ))}
              {!data && !isError && [0, 1, 2, 3, 4].map((i) => <tr key={i}><th scope="row"><Skel w={130} /></th><td colSpan={4} /></tr>)}
            </tbody>
          </table>
          {data && !rows.length && <p>No pool matches right now.</p>}
          {rows.length > FEW && <button type="button" className="btn line sm showall" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${rows.length}`}</button>}
          <p className="note">From PancakeSwap’s public list on BNB{data ? `, read ${ago(Date.parse(data.fetchedAt) / 1000)}` : ""}. Only coins we know by contract address, because anyone can copy a coin’s name.</p>
        </section>
        </div>
        <div className="stay" ref={stay}>{picked ? <TryIt key={picked.id} p={picked} saving={venus.data?.USDT.supply} /> : <TestPool />}</div>
      </div>
      <section className="panel gap s">
        <h2>Three kinds of pool</h2>
        <ol className="does three">
          <li><b>Price bins, or DLMM</b><p>Prices are cut into small steps. You pick which steps hold your money, and only the step in use earns.</p></li>
          <li><b>Price range</b><p>You pick a lowest and a highest price. Your money earns while the price is between them.</p></li>
          <li><b>Stable pool</b><p>For coins that should share a value. The pool spreads your money for you.</p></li>
        </ol>
        <Msg icon={<Icon name="Info" />}>Pool fees come from trades, not loans. No Shariah adviser has reviewed these pools, so none carries a Shariah label.</Msg>
      </section>
    </div>
  );
}
