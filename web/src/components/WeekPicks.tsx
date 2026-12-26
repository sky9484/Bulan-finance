"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { openAsk } from "@/lib/ask";
import { SHORT } from "@/lib/brand";
import { ago, day, fmtPct, fmtUsdCompact } from "@/lib/format";
import { usePicks, useVaultRates } from "@/lib/live";
import { type FixedPick, type FloatingPick, RULES_SAID, versus, whyFixed, whyFloating } from "@/lib/picks";
import { payer } from "@/lib/skills";
import { useVaultBook } from "@/lib/vaultBook";
import { type VaultId, VAULTS, type Week } from "@/lib/vaults";
import { Icon } from "./icons";
import { Iso } from "./Marks";
import { Skel, StatusTag } from "./ui";

/** Seven days as a small line. The figures beside it say the same, so it's a picture and nothing more. */
export function Spark({ days, w = 128, h = 44 }: { days: readonly number[]; w?: number; h?: number }) {
  // A flat week stays flat. Without this, a move of a hundredth would look like a cliff.
  const lo = Math.min(...days), hi = Math.max(...days), room = Math.max(hi - lo, Math.max(hi, 0.01) * 0.12), mid = (hi + lo) / 2;
  const x = (i: number) => 4 + (i / (days.length - 1)) * (w - 8), y = (v: number) => h / 2 - ((v - mid) / room) * (h - 14), at = days.length - 1;
  const line = days.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("");
  return <svg className="spark" width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`Seven days: from ${fmtPct(days[0])} to ${fmtPct(days[at])}`}><path className="area" d={`${line}L${x(at)} ${h}L${x(0)} ${h}Z`} /><path className="line" d={line} /><circle cx={x(at)} cy={y(days[at])} r="4" /></svg>;
}

function Card({ side, art, tag, name, by, week, now, why, from, children }: { side?: "defi" | "tradfi"; from?: string | null; art: ReactNode; tag: ReactNode; name: string; by: string; week: Week; now: number | null; why: string[]; children: ReactNode }) {
  return (
    <article className="wkpick" data-side={side}>
      <header>{art}<div><span className="wktag">{tag}</span><h3>{name}</h3><p>{by}</p></div></header>
      <div className="wkrate"><span><b className="d num">{fmtPct(week.avg)}</b><small>7-day average</small></span><Spark days={week.days} /></div>
      <p className="wknow">Now <b className="num">{fmtPct(now)}</b> a year</p>
      {from && <p className="wkfrom">{from}</p>}
      <ul>{why.map((x) => <li key={x}><Icon name="Seal" />{x}</li>)}</ul>
      <div className="btns">{children}</div>
    </article>
  );
}
const nameOf = (p: FloatingPick) => `${p.of.where} ${p.of.symbol}`;
const byFixed = (p: FixedPick) => `${p.of.by ? `By ${p.of.by}, on` : "On"} ${p.of.chain}, until ${day(p.of.ends)}`;

/** One fixed rate and one floating rate, chosen from a week of real figures by rules anyone can read, beside the best vault that's open here today. */
export function WeekPicks({ onFixed }: { onFixed: (id: string) => void }) {
  const { data, isError } = usePicks(), rates = useVaultRates(), book = useVaultBook(), f = data?.fixed.best, g = data?.floating.best, says = versus(data ?? null), src = (kind: "fixed" | "floating") => payer({ kind, id: "" }, { picks: data })?.from;
  const same = f && g && f.of.name.toLowerCase() === g.of.symbol.toLowerCase();
  const open = (id: VaultId) => !!book[id];
  const here = VAULTS.filter((v) => v.dollar && rates.data?.rates[v.id].week).map((v) => ({ v, r: rates.data!.rates[v.id] })).sort((a, b) => Number(open(b.v.id)) - Number(open(a.v.id)) || b.r.week!.avg - a.r.week!.avg)[0];
  const ask = (q: string) => <button type="button" className="btn line sm" onClick={() => openAsk({ q })}><Icon name="Ask" />Ask why</button>;
  return (
    <section className="panel wk" data-guide="yield-picks" aria-label={`${SHORT}’s picks this week`}>
      <div className="sh"><h2>{SHORT}’s picks this week</h2>{data && <small className="note">Worked out {ago(Date.parse(data.fetchedAt) / 1000)}, from seven days of real rates</small>}</div>
      <div className="wkgrid">
        {f ? (
          <Card art={<Iso name="yield" size={70} />} tag="Best fixed" name={f.of.name} by={byFixed(f)} week={f.week} now={f.of.fixed} why={whyFixed(f)} from={src("fixed")}>
            <button type="button" className="btn sm" onClick={() => onFixed(f.of.id)}>See this market</button>{ask(`Why is ${f.of.name} the fixed pick this week, and what could go wrong?`)}
          </Card>
        ) : <Empty waiting={!data && !isError} what="fixed" />}
        {g ? (
          <Card art={<Iso name="lend" size={70} />} tag="Best floating" name={nameOf(g)} by={`On ${g.of.chain}. The rate changes every day`} week={g.week} now={g.of.rate} why={whyFloating(g)} from={src("floating")}>
            <a className="btn sm" href={g.of.url} target="_blank" rel="noreferrer">See this one<Icon name="Out" /></a>{ask(`Why is ${nameOf(g)} the floating pick this week, and what could go wrong?`)}
          </Card>
        ) : <Empty waiting={!data && !isError} what="floating" />}
        {here ? (
          <Card side="defi" art={<Iso name={here.v.art} size={70} />} tag={<>Open here <StatusTag s={open(here.v.id) ? "Testnet" : "Coming next"} /></>} name={here.v.name} by={`${here.v.sym}, on BNB. Rates are Venus’s real ones`} week={here.r.week!} now={here.r.now} from={`It’s interest from people who borrow ${here.v.sym} on Venus.`} why={[open(here.v.id) ? "Lower than the other two, and you can try it today" : "Lower than the other two, and it opens here next", "One share in your own wallet", "Take it out when you like, with no fee"]}>
            <Link className="btn sm" href={here.v.id === "USDT" ? "/app/vault" : `/app/vault?v=${here.v.id}`}>Open the vault</Link>{ask("Which vault should I pick, and what does each one pay?")}
          </Card>
        ) : <Empty waiting={rates.isLoading} what="vault" />}
      </div>
      {says && <p className="wkversus"><b>{says.ahead === "fixed" ? "Fixed looks better this week." : says.ahead === "floating" ? "Floating looks better this week." : "It’s a close one this week."}</b> {says.text}{same && " This week both depend on the same coin, so they could fail together."}</p>}
      {(data?.fixed.deep || data?.floating.deep) && (
        <p className="wkdeep">Prefer more money behind it? {[data.fixed.deep && `Fixed: ${data.fixed.deep.of.name} on ${data.fixed.deep.of.chain}, ${fmtPct(data.fixed.deep.week.avg)} with ${fmtUsdCompact(data.fixed.deep.of.liquidity)}.`, data.floating.deep && `Floating: ${nameOf(data.floating.deep)}, ${fmtPct(data.floating.deep.week.avg)} with ${fmtUsdCompact(data.floating.deep.of.money)}.`].filter(Boolean).join(" ")}</p>
      )}
      <details className="wkrules"><summary>The rules, the same for everyone</summary>
        <div className="g3">{([["For both", RULES_SAID.both], ["Fixed", RULES_SAID.fixed], ["Floating", RULES_SAID.floating]] as const).map(([t, list]) => <div key={t}><h3>{t}</h3><ul>{list.map((x) => <li key={x}>{x}</li>)}</ul></div>)}</div>
        <p className="note">{data ? `${data.fixed.passed} of ${data.fixed.seen} fixed markets and ${data.floating.passed} of ${data.floating.seen} floating ones passed today. ` : ""}A week that went well can be followed by one that doesn’t. These coins can also fail. This isn’t personal advice, and nobody paid to be here.</p>
      </details>
    </section>
  );
}
const Empty = ({ waiting, what }: { waiting: boolean; what: string }) => (
  <article className="wkpick" aria-busy={waiting}>{waiting ? <><Skel w={150} /><Skel w={210} /><Skel w={180} /><Skel w={190} /></> : <p>{what === "vault" ? "Venus’s rates aren’t answering right now." : `No ${what} rate passed every rule today, or its source isn’t answering. We’d rather show nothing than bend a rule.`}</p>}</article>
);
