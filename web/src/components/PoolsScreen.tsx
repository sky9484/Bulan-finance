"use client";
import { useMemo, useState } from "react";
import { openAsk } from "@/lib/ask";
import { ago, fmtPct, fmtUsdCompact } from "@/lib/format";
import { usePools, useVenusRates } from "@/lib/live";
import { MOVES, POOL_THIN, position, RANGES, SHAPE_NAME, type Pool } from "@/lib/pools";
import { Icon } from "./icons";
import { Flash } from "./motion";
import { Choice, Kv, Msg, Skel } from "./ui";

const SHOW = [["all", "All"], ["same", "Same value"], ["moves", "Coins that move"], ["bins", "Price bins"]] as const;
type Show = (typeof SHOW)[number][0];
const FEW = 10, PUT = 1000;
const money = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = (n: number, d = 1) => `${n < 0 ? "−" : n > 0 ? "+" : ""}${Math.abs(n).toFixed(d)}%`;

/** The money you put in, spread across prices. The bright bar is where the price is. */
function Bins({ range, move, even }: { range: number; move: number; even: boolean }) {
  const N = 33, span = range * 2;
  const at = Math.round(((Math.max(-span, Math.min(span, move)) + span) / (2 * span)) * (N - 1));
  const low = (1 / (1 + range / 100) - 1) * 100;
  return (
    <div className="bins" role="img" aria-label={`Your money sits between ${pct(low)} and ${pct(range)}. The price is at ${pct(move)}.`}>
      {Array.from({ length: N }, (_, i) => {
        const m = -span + (2 * span * i) / (N - 1);
        return <i key={i} className={`${m >= low && m <= range ? "in" : ""}${i === at ? " now" : ""}`} style={even ? undefined : { borderRadius: 0, marginInline: -1.5 }} />;
      })}
      <span>{pct(-span, span < 1 ? 2 : 0)}</span><span>Today’s price</span><span>{pct(span, span < 1 ? 2 : 0)}</span>
    </div>
  );
}

function TryIt({ p, saving }: { p: Pool; saving?: number }) {
  const kind = p.same ? "same" : "moves";
  const [pick, setPick] = useState<"0" | "1" | "2">("1");
  const [move, setMove] = useState(0);
  const range = RANGES[kind][Number(pick)], limits = MOVES[kind];
  const r = position(PUT, range, move);
  const gap = r.worth - r.held, fees = (PUT * p.fees) / 100;
  const days = gap < -0.005 && fees > 0 ? (-gap / fees) * 365 : null;
  const pays = p.same && saving !== undefined && saving > p.fees;
  return (
    <section className="panel gap s pick" aria-label={p.name}>
      <div className="pickhead"><div><h2>{p.a}/<wbr />{p.b}</h2><p>{SHAPE_NAME[p.shape]}, on PancakeSwap</p></div><span className="d num rateb"><Flash value={p.fees}>{fmtPct(p.fees)}</Flash><small>in fees a year, at today’s pace</small></span></div>
      {p.shape !== "stable" && (
        <>
          <Choice label="Your range" value={pick} onChange={setPick} options={RANGES[kind].map((x, i) => [String(i) as "0", `±${x}%`] as const)} />
          <Bins range={range} move={move} even={p.shape === "bins"} />
          <div className="field">
            <label htmlFor="move">If {p.a} moves {pct(move, limits.step < 1 ? 1 : 0)} against {p.b}</label>
            <input id="move" type="range" min={-limits.max} max={limits.max} step={limits.step} value={move} onChange={(e) => setMove(Number(e.target.value))} aria-valuetext={pct(move)} />
          </div>
          <div className="getback" aria-live="polite">
            <span>${money(PUT)} in the pool would be worth, before fees</span>
            <b className="d num">${money(r.worth)}</b>
            <span className={gap < -0.005 ? "down" : ""}>{gap < -0.005 ? `$${money(-gap)} less than just keeping both coins` : "The same as just keeping both coins"}</span>
          </div>
          <p className={r.inRange ? "" : "down"}><b>{r.inRange ? "Still earning fees." : "Earning nothing now."}</b> {r.inRange ? "The price is inside your range." : `The price left your range, and you hold only ${r.left === "a" ? p.a : p.b}.`}{days !== null && r.inRange ? ` At today’s pace, fees need ${days > 3650 ? "over 10 years" : days < 1.5 ? "about a day" : `about ${Math.ceil(days)} days`} to make up the gap.` : ""}</p>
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
        ["Fee on each trade", p.tier === null ? "Changes" : `${p.tier}%`],
        ["Traded in the last day", fmtUsdCompact(p.volume)],
        ["Money in the pool", fmtUsdCompact(p.money)],
      ]} />
      <button className="btn full" disabled>Adding money opens on mainnet</button>
      <div className="twobtn"><a className="btn line sm" href={p.url} target="_blank" rel="noreferrer">PancakeSwap<Icon name="Out" /></a><button type="button" className="btn line sm" onClick={() => openAsk({ q: `How would I earn in the ${p.name} pool, and what could go wrong?` })}><Icon name="Ask" />Ask about it</button></div>
      <p className="note">{p.shape === "stable" ? "This pool spreads the money for you, so there’s no range to pick." : "An example, not a quote. A tighter range earns more fees than the average shown, but only while the price stays inside."}</p>
    </section>
  );
}

export function PoolsScreen() {
  const { data, isError } = usePools();
  const venus = useVenusRates();
  const [show, setShow] = useState<Show>("all");
  const [sort, setSort] = useState<"money" | "fees">("money");
  const [all, setAll] = useState(false);
  const [id, setId] = useState<string | null>(null);
  const rows = useMemo(() => {
    const m = (data?.pools ?? []).filter((p) => show === "all" || (show === "bins" ? p.shape === "bins" : p.same === (show === "same")));
    return sort === "fees" ? [...m].sort((a, b) => b.fees - a.fees) : m;
  }, [data, show, sort]);
  const picked = data?.pools.find((p) => p.id === id) ?? rows[0];

  if (isError && !data) return <Msg kind="err">PancakeSwap isn’t answering, so there’s nothing to show. We’ll keep trying.</Msg>;
  return (
    <div className="gap">
      <div className="g2 yieldgrid">
        <section className="panel">
          <div className="filters">
            <div className="chips" role="group" aria-label="Kind">{SHOW.map(([k, t]) => <button key={k} type="button" aria-pressed={show === k} onClick={() => { setShow(k); setAll(false); }}>{t}</button>)}</div>
            <div className="two"><label><span>Sort by</span><select value={sort} onChange={(e) => setSort(e.target.value as "money" | "fees")}><option value="money">Most money in it</option><option value="fees">Highest fees</option></select></label></div>
          </div>
          <table className="stack markets">
            <thead><tr><th>Pool</th><th>Fees, a year</th><th>Kind</th><th>Traded in a day</th><th>Money in it</th></tr></thead>
            <tbody>
              {(all ? rows : rows.slice(0, FEW)).map((p) => (
                <tr key={p.id} className={picked?.id === p.id ? "picked" : ""} onClick={() => setId(p.id)}>
                  <th scope="row"><button type="button" className="rowpick" aria-pressed={picked?.id === p.id}>{p.name}<small>{p.tier === null ? "Fee changes" : `${p.tier}% a trade`}</small></button></th>
                  <td data-l="Fees, a year" className="num"><b><Flash value={p.fees}>{fmtPct(p.fees)}</Flash></b></td>
                  <td data-l="Kind">{SHAPE_NAME[p.shape]}</td>
                  <td data-l="Traded in a day" className="num">{fmtUsdCompact(p.volume)}</td>
                  <td data-l="Money in it" className="num">{fmtUsdCompact(p.money)}{p.money < POOL_THIN && <small className="thin">Thin</small>}</td>
                </tr>
              ))}
              {!data && [0, 1, 2, 3, 4].map((i) => <tr key={i}><th scope="row"><Skel w={130} /></th><td colSpan={4} /></tr>)}
            </tbody>
          </table>
          {data && !rows.length && <p>No pool matches right now.</p>}
          {rows.length > FEW && <button type="button" className="btn line sm showall" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${rows.length}`}</button>}
          <p className="note">From PancakeSwap’s public list on BNB{data ? `, read ${ago(Date.parse(data.fetchedAt) / 1000)}` : ""}. Only coins we know by contract address, because anyone can copy a coin’s name.</p>
        </section>
        <div className="stay">{picked ? <TryIt key={picked.id} p={picked} saving={venus.data?.USDT.supply} /> : <section className="panel"><Skel w={200} /></section>}</div>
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
