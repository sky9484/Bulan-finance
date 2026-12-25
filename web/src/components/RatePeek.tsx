"use client";
import Link from "next/link";
import { ago, fmtPct, fmtUsdCompact } from "@/lib/format";
import { day } from "@/lib/ask";
import { deepest, HIGH, highestFixed, justListed, type FixedMarket } from "@/lib/fixed";
import { useFixed } from "@/lib/live";
import { Icon, type IconName } from "./icons";
import { Flash } from "./motion";
import { Msg, Skel } from "./ui";

/** Three short lists from live fixed-rate markets. */
export function RatePeek({ onPick, gate }: { onPick?: (id: string) => void; gate?: boolean }) {
  const { data, isError } = useFixed();
  const m = data?.markets;
  const lists: [string, string, IconName, FixedMarket[] | undefined, (x: FixedMarket) => string][] = [
    ["Highest fixed dollar rates", "Over $1M in the market", "Yield", m && highestFixed(m), (x) => `${x.chain}, ends ${day(x.ends)}`],
    ["Just listed", "In the last 45 days", "Clock", m && justListed(m), (x) => `${x.chain}, ends ${day(x.ends)}`],
    ["Most money in them", "Easier to get in and out", "Drop", m && deepest(m), (x) => `${fmtUsdCompact(x.liquidity)} on ${x.chain}`],
  ];
  if (isError && !m) return <Msg kind="warn">The fixed-rate markets aren’t answering, so there’s nothing to show. We’ll keep trying.</Msg>;
  return (
    <section aria-label="Live fixed rates" data-side="defi">
      <div className="g3 peek">
        {lists.map(([title, sub, icon, rows, line]) => (
          <div className="panel" key={title}>
            <div className="peekhead"><span className="ico"><Icon name={icon} /></span><div><h2>{title}</h2><p>{sub}</p></div></div>
            <ul>
              {rows ? rows.length ? rows.map((x) => {
                const inner = <><span><b>{x.name}</b><small>{line(x)}</small>{x.fixed >= HIGH && <small className="care">Unusually high. Find out why.</small>}</span><Flash value={x.fixed} className="num">{fmtPct(x.fixed)}</Flash></>;
                return <li key={x.id}>{onPick ? <button type="button" onClick={() => onPick(x.id)}>{inner}</button> : <Link href={`/app/yield?m=${x.id}`}>{inner}</Link>}</li>;
              }) : <li><p>Nothing right now.</p></li> : [0, 1, 2].map((i) => <li key={i}><span><Skel w={120} /></span><Skel w={52} /></li>)}
            </ul>
          </div>
        ))}
      </div>
      <p className="note peeknote">Fixed rates a year, from live Web3 markets{data ? `, read ${ago(Date.parse(data.fetchedAt) / 1000)}` : ""}. {gate ? "Sign in to see what you’d get back." : "Pick one to see what you’d get back."}</p>
    </section>
  );
}
