"use client";
import Link from "next/link";
import { useState } from "react";
import { explorer } from "@/lib/deployment";
import { openAsk } from "@/lib/ask";
import { fmtPct, fmtUsdCompact, shortAddr } from "@/lib/format";
import { useHelper } from "@/lib/helpers";
import { usePoolDepth, usePools, useVenusRates } from "@/lib/live";
import { DEEP, pairsOf, slugOf, twinOf } from "@/lib/pairs";
import { FACTORY3, feeName, isBnb, MANAGER, type Pair, pairName, ROUTER3, sameValue, shownPrice, snap } from "@/lib/pool3";
import { RANGES, SHAPE_NAME, SYMBOLS, type Pool } from "@/lib/pools";
import { around, fmtPrice, position, type Range, yearly } from "@/lib/range";
import { usePool3 } from "@/lib/usePool3";
import { useUsd } from "@/lib/useRanges";
import { CoinPair } from "./CoinDot";
import { CopyButton } from "./CopyButton";
import { Icon } from "./icons";
import { Flash } from "./motion";
import { MineHere, MyRanges } from "./MyRanges";
import { PutIn } from "./PutIn";
import { RangePicker } from "./RangePicker";
import { Msg, Skel, StatusTag } from "./ui";

const PUT = 1000;
const money = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = (n: number, d = 1) => `${n < 0 ? "−" : n > 0 ? "+" : ""}${Math.abs(n).toFixed(d)}%`;

/** What one coin really costs in the other, from market prices. Undefined for a coin we have no price for. */
export function useRealPrice(p: Pair | null): number | undefined {
  const usd = useUsd(), a = p ? usd(p.a) : undefined, b = p ? usd(p.b) : undefined;
  return a && b ? a / b : undefined;
}

/** One pair: what its pools pay for real, a range to try, and the form that puts test coins in. */
export function PairScreen({ slug }: { slug: string }) {
  const { data, isError } = usePools(), row = pairsOf(data?.pools ?? []).find((r) => r.slug === slug);
  // The address names the pair, so the page works even when the live list doesn't answer.
  const names = SYMBOLS.flatMap((x) => SYMBOLS.map((y) => [x, y] as const)).find(([x, y]) => slugOf(x, y) === slug), twin = names ? twinOf(...names) : null;
  if (!row && (data || isError) && !twin) return <div className="panel gap s"><h2>We don’t list this pair</h2><p>It may have too little money in it today.</p><div className="btns"><Link className="btn" href="/app/pools">See all pools</Link><Link className="btn line" href="/app/pools/new">Create your own</Link></div></div>;
  if (!row && !twin) return <div className="panel"><Skel w={260} /></div>;
  return <PairView key={slug} pools={row?.pools ?? []} pair={twin} waiting={!row && !isError && !data} />;
}

export function PairView({ pools, pair, start, waiting = false }: { pools: Pool[]; pair: Pair | null; /** Where a brand-new pool should open, when we have no market price. */ start?: number; waiting?: boolean }) {
  const [id, setId] = useState<string | null>(null), [picked, setRange] = useState<Range | null>(null);
  const p = pools.find((x) => x.id === id) ?? pools[0] ?? null, test = usePool3(pair), real = useRealPrice(pair), helper = useHelper("ranges");
  const a = p?.a ?? pair!.a.sym, b = p?.b ?? pair!.b.sym, same = p?.same ?? sameValue(pair!);
  const testPrice = pair && test.data?.now ? shownPrice(pair, test.data.now) : null;
  const now = p?.price ?? real ?? testPrice ?? start ?? null, kind = same ? "same" : "moves", tidy = pair ? snap(pair) : undefined;
  const wide = now ? around(now, RANGES[kind][1]) : null, range = picked ?? (wide ? (tidy ? { lo: tidy(wide.lo), hi: tidy(wide.hi) } : wide) : null);
  const depth = usePoolDepth(p?.map ? p.id : null), steps = depth.data?.steps, venus = useVenusRates();
  // With the price steps known, this is your own share of today's fees. Without them, it's the pool's average.
  const own = p && range && now && steps?.length && p.usd !== null ? yearly({ fees: p.fees, money: p.money, price: now, usd: p.usd }, steps, PUT, range) : null;
  const away = !!range && !!now && (now < range.lo || now > range.hi), rate = p ? own ?? (away ? 0 : p.fees) : null, saving = venus.data?.USDT.supply;
  return (
    <div className="gap">
      <section className="panel pairhead">
        <CoinPair a={a} b={b} size={54} known={p ? undefined : [pair!.a.known, pair!.b.known]} />
        <div>{now ? <><p>One {a} is</p><h2><Flash value={now}>{fmtPrice(now)}</Flash> <small>{b}</small></h2></> : waiting ? <><p>One {a} is</p><Skel w={160} /></> : <p>Nobody has set a price for {a} yet.</p>}</div>
        {p && (
          <dl>
            <div><dt>Fees, a year</dt><dd className="num"><Flash value={p.fees}>{fmtPct(p.fees)}</Flash></dd></div>
            <div><dt>Traded in a day</dt><dd className="num">{fmtUsdCompact(p.volume)}</dd></div>
            <div><dt>Money in it</dt><dd className="num">{fmtUsdCompact(p.money)}</dd></div>
          </dl>
        )}
        <Link className="btn line sm" href="/app/pools"><Icon name="Back" />All pools</Link>
        {pair && <MineHere pair={pair} />}
      </section>
      <div className="g2 pairup pairgrid">
        <div className="gap">
          <section className="panel gap s">
            <div className="sh"><h2>Pick your prices</h2>{p && <StatusTag s="Live rates" />}</div>
            {p?.shape === "stable" ? <p>This pool spreads the money for you, so there’s no range to pick.</p> : now && range ? (
              <>
                <RangePicker a={a} b={b} now={now} value={range} onChange={setRange} same={same} steps={steps} snap={tidy} />
                {!!steps?.length && <p className="note">The bars show where everyone’s money sits right now.</p>}
                {away && <Msg kind="warn" icon={<Icon name="Clock" />}>Today’s price is outside this range. Your money would wait, and earn nothing until the price gets there.</Msg>}
                {p && rate !== null && <WhatIf p={p} now={now} range={range} rate={rate} own={own !== null} saving={same ? saving : undefined} />}
              </>
            ) : <Skel w={260} />}
          </section>
          {pair && <MyRanges only={pair} />}
          {pools.length > 0 && <PoolsOfPair pools={pools} picked={p!.id} pick={setId} />}
          <Contracts p={p} pair={pair} test={test.data?.address ?? null} helper={helper} />
        </div>
        <div className="stay gap">
          {pair && range && now ? <PutIn pair={pair} range={range} real={real} start={start ?? now} /> : !pair && p ? (
            <section className="panel gap s">
              <div className="pickhead"><h2>Put money in</h2><StatusTag s="Coming next" /></div>
              <p>There’s no test version of {[a, b].filter((x) => !twinOf(x, "USDT") && !twinOf("USDT", x)).join(" or ") || a}, so this one waits for mainnet. You can see it on PancakeSwap today.</p>
              <a className="btn full" href={p.url} target="_blank" rel="noreferrer">Open on PancakeSwap<Icon name="Out" /></a>
              <Link className="btn line full" href="/app/pools/bnb-usdt">Try BNB/USDT with test coins</Link>
            </section>
          ) : null}
          <section className="panel gap s wrongs">
            <h2>What could go wrong</h2>
            <ul className="does">
              <li><b>The price leaves your range</b><p>You earn nothing until it comes back, or you move the range.</p></li>
              <li><b>One coin runs away</b><p>You end up holding more of the one that did worse.</p></li>
              <li><b>Trading slows down</b><p>Fees follow the trades. Fewer trades, less for you.</p></li>
            </ul>
            <button type="button" className="btn line full" onClick={() => openAsk({ q: `How would I earn in the ${a}/${b} pool, and what could go wrong?` })}><Icon name="Ask" />Ask about this pool</button>
          </section>
        </div>
      </div>
    </div>
  );
}

/** What $1,000 becomes if the first coin moves, next to just keeping both coins. */
function WhatIf({ p, now, range, rate, own, saving }: { p: Pool; now: number; range: Range; rate: number; own: boolean; saving?: number }) {
  const [move, setMove] = useState(0), limit = p.same ? 5 : 60, later = now * (1 + move / 100), r = position(PUT, range, now, later), fees = (PUT * rate) / 100, gap = r.worth - r.held;
  const days = gap < -0.005 && fees > 0 ? (-gap / fees) * 365 : null;
  return (
    <>
      <div className="field">
        <label htmlFor="move">{move === 0 ? `If ${p.a} moves` : <>If {p.a} goes to {fmtPrice(later)} {p.b} <span className="note">({pct(move, p.same ? 1 : 0)})</span></>}</label>
        <input id="move" type="range" min={-limit} max={limit} step={p.same ? 0.1 : 1} value={move} onChange={(e) => setMove(Number(e.target.value))} aria-valuetext={`${fmtPrice(later)} ${p.b}, ${pct(move)}`} />
      </div>
      <div className="outcome">
        <div className="getback" aria-live="polite"><span>${PUT.toLocaleString("en-US")} becomes, before fees</span><b className="num">${money(r.worth)}</b><span className={gap < -0.005 ? "down" : ""}>{gap < -0.005 ? `$${money(-gap)} less than keeping both coins` : "The same as keeping both coins"}</span></div>
        <div className="getback plain"><span>Fees on ${PUT.toLocaleString("en-US")}, a year</span><b className="num">${money(fees)}</b><span>{own ? "In this range, at today’s pace" : "The pool’s average, at today’s pace"}</span></div>
      </div>
      <p className={r.inRange ? "" : "down"}><b>{r.inRange ? "Still earning fees." : "Earning nothing there."}</b> {r.inRange ? "That price is inside your range." : `That price is outside your range, and you’d hold only ${r.left === "a" ? p.a : p.b}.`}{days !== null && r.inRange ? ` At today’s pace, fees need ${days > 3650 ? "over 10 years" : days < 1.5 ? "about a day" : `about ${Math.ceil(days)} days`} to make up the gap.` : ""}</p>
      {saving !== undefined && saving > rate && <Msg kind="warn" icon={<Icon name="Warning" />}><b>Plain saving pays more today.</b> Lending USDT on Venus pays {fmtPct(saving)} a year.</Msg>}
      {p.money < DEEP && <Msg kind="warn" icon={<Icon name="Warning" />}><b>Little money in it.</b> With {fmtUsdCompact(p.money)} here, one big trade moves the price.</Msg>}
      <p className="note">An example, not a quote. It holds only while people trade as much as today.</p>
    </>
  );
}

function PoolsOfPair({ pools, picked, pick }: { pools: Pool[]; picked: string; pick: (id: string) => void }) {
  return (
    <section className="panel later">
      <div className="sh"><h2>{pools.length === 1 ? "One pool for this pair" : `${pools.length} pools for this pair`}</h2></div>
      <table className="stack markets inpair">
        <thead><tr><th>Fee on each trade</th><th>Fees, a year</th><th>Traded in a day</th><th>Money in it</th></tr></thead>
        <tbody>{pools.map((p, i) => (
          <tr key={p.id} className={picked === p.id ? "picked" : ""} onClick={() => pick(p.id)}>
            <th scope="row"><button type="button" className="rowpick" aria-pressed={picked === p.id}><b>{p.tier === null ? "Changes" : `${p.tier}%`}</b><small>{SHAPE_NAME[p.shape]}{i === 0 && pools.length > 1 && <em>Best</em>}</small></button></th>
            <td data-l="Fees, a year" className="num"><b>{fmtPct(p.fees)}</b></td>
            <td data-l="Traded in a day" className="num">{fmtUsdCompact(p.volume)}</td>
            <td data-l="Money in it" className="num">{fmtUsdCompact(p.money)}{p.money < DEEP && <small className="thin">Thin</small>}</td>
          </tr>
        ))}</tbody>
      </table>
    </section>
  );
}

/** Every contract this page can touch, so anyone can check them. Mainnet ones are for the live figures, testnet ones for your test coins. */
function Contracts({ p, pair, test, helper }: { p: Pool | null; pair: Pair | null; test: string | null; helper: string | null }) {
  const MAIN = "https://bscscan.com", rows: [string, string, string | null][] = [
    ...(p && /^0x[0-9a-f]{40}$/.test(p.id) ? [[`Mainnet pool, ${p.tier ?? "changing"}${p.tier === null ? " fee" : "%"}`, p.id, `${MAIN}/address/${p.id}`] as [string, string, string]] : p ? [["Mainnet pool number", p.id, null] as [string, string, null]] : []),
    ...(pair ? ([[`Testnet pool, ${feeName(pair.fee)}`, test ?? "", test && `${explorer}/address/${test}`], ["PancakeSwap positions, testnet", MANAGER, `${explorer}/address/${MANAGER}`], ["PancakeSwap trades, testnet", ROUTER3, `${explorer}/address/${ROUTER3}`], ["PancakeSwap pool list, testnet", FACTORY3, `${explorer}/address/${FACTORY3}`], ...[pair.a, pair.b].map((c) => [`${c.sym}, testnet${isBnb(c) ? " (wrapped)" : ""}`, c.address, `${explorer}/address/${c.address}`])] as [string, string, string | null][]) : []),
    ...(helper && pair ? [["Range helper, testnet", helper, `${explorer}/address/${helper}`] as [string, string, string]] : []),
  ];
  return (
    <details className="panel contracts later">
      <summary><span><b>Contracts</b><small>{pair ? `${pairName(pair)} and everything this page can touch` : "Where these figures come from"}</small></span><Icon name="Caret" /></summary>
      <ul>{rows.map(([name, at, href]) => <li key={name}><span>{name}</span>{at ? <span className="addrs">{href ? <a href={href} target="_blank" rel="noreferrer" title={at}>{shortAddr(at)}</a> : <span title={at}>{shortAddr(at)}</span>}<CopyButton text={at} label={`Copy ${name}`} bare /></span> : <span className="note">Not opened yet</span>}</li>)}</ul>
    </details>
  );
}
