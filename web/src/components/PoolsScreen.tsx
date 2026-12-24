"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ago, fmtPct, fmtUsdCompact } from "@/lib/format";
import { usePools } from "@/lib/live";
import { DEEP, pairsOf, type SortBy, sortPairs, SORTS, twinOf } from "@/lib/pairs";
import { CoinPair } from "./CoinDot";
import { Icon } from "./icons";
import { Iso } from "./Marks";
import { Flash } from "./motion";
import { MyRanges } from "./MyRanges";
import { Msg, Skel, StatusTag } from "./ui";

const SHOW = [["all", "All"], ["same", "Same value"], ["moves", "Coins that move"]] as const;
const FEW = 8;

/** Every pair once, the best first. A pair's own page has its pools, the range and the form. */
export function PoolsScreen() {
  const { data, isError } = usePools(), router = useRouter();
  const [show, setShow] = useState<(typeof SHOW)[number][0]>("all"), [sort, setSort] = useState<SortBy>("best"), [all, setAll] = useState(false);
  const rows = useMemo(() => sortPairs(pairsOf(data?.pools ?? []).filter((r) => show === "all" || r.same === (show === "same")), sort), [data, show, sort]);
  return (
    <div className="gap">
      <MyRanges />
      <div className="g2 poolgrid">
        <section className="panel" data-guide="pool-list">
          <div className="sh"><h2>Pairs to earn from</h2><StatusTag s="Live rates" /></div>
          {isError && !data && <Msg kind="err">PancakeSwap isn’t answering, so its live figures are missing. We’ll keep trying. You can still <Link href="/app/pools/bnb-usdt">try BNB/USDT</Link> with test coins.</Msg>}
          <div className="filters pairfilter">
            <div className="chips" role="group" aria-label="Kind">{SHOW.map(([k, t]) => <button key={k} type="button" aria-pressed={show === k} onClick={() => { setShow(k); setAll(false); }}>{t}</button>)}</div>
            <label><span>Show first</span><select value={sort} onChange={(e) => setSort(e.target.value as SortBy)}>{SORTS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
          </div>
          <table className="stack markets pairs">
            <thead><tr><th>Pair</th><th>Best fees, a year</th><th>Traded in a day</th><th>Money in it</th></tr></thead>
            <tbody>
              {(all ? rows : rows.slice(0, FEW)).map((r) => (
                <tr key={r.slug} onClick={(e) => { if (!(e.target as Element).closest("a")) router.push(`/app/pools/${r.slug}`); }}>
                  <th scope="row"><Link className="rowpick" href={`/app/pools/${r.slug}`} data-guide={r.slug === "bnb-usdt" ? "pool-try" : undefined}><CoinPair a={r.a} b={r.b} /><span><b>{r.name}</b><small>{r.pools.length === 1 ? "1 pool" : `${r.pools.length} pools`}{twinOf(r.a, r.b) && <em>Try it free</em>}</small></span></Link></th>
                  <td data-l="Best fees, a year" className="num"><b><Flash value={r.fees}>{fmtPct(r.fees)}</Flash></b></td>
                  <td data-l="Traded in a day" className="num">{fmtUsdCompact(r.volume)}</td>
                  <td data-l="Money in it" className="num">{fmtUsdCompact(r.money)}{r.best.money < DEEP && <small className="thin">Thin</small>}</td>
                </tr>
              ))}
              {!data && !isError && [0, 1, 2, 3, 4, 5].map((i) => <tr key={i}><th scope="row"><Skel w={150} /></th><td colSpan={3} /></tr>)}
            </tbody>
          </table>
          {rows.length > FEW && <button type="button" className="btn line sm showall" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${rows.length}`}</button>}
          <p className="note">“Best” is the highest fee among pools holding over $1M. A tiny pool can show a big rate that nobody could earn. From PancakeSwap’s public list on BNB{data ? `, read ${ago(Date.parse(data.fetchedAt) / 1000)}` : ""}.</p>
        </section>
        <div className="gap">
          <Link className="panel makepool" href="/app/pools/new" data-guide="pool-new"><span><b>Create your own</b><small>Any two coins, your own price range, your own fee.</small><span className="btn sm"><Icon name="Add" />Start a pool</span></span><Iso name="pools" size={128} /></Link>
          <section className="panel gap s">
            <h2>Pools or Multiply?</h2>
            <dl className="versus">
              <div><dt><Iso name="pools" size={44} />Pools</dt><dd>You earn a fee on every trade. No loan. If the price leaves your range, you earn nothing until you move it.</dd></div>
              <div><dt><Iso name="loop" size={44} />Multiply</dt><dd>You earn on borrowed money too. More gain, more loss, and the lender can sell your coins if the price falls far.</dd></div>
            </dl>
            <Link className="btn line sm" href="/app/loop">See Multiply</Link>
          </section>
          <Msg icon={<Icon name="Info" />}>Pool fees come from trades, not loans. No Shariah adviser has reviewed these pools, so none carries a Shariah label.</Msg>
        </div>
      </div>
    </div>
  );
}
