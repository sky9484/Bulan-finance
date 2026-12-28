"use client";
import { useState } from "react";
import { fmtPct, fmtUsdCompact } from "@/lib/format";
import { useTreasuries } from "@/lib/live";
import { HOMES, type Home, rateOfFund, TREASURIES } from "@/lib/treasuries";
import { CoinName } from "./CoinDot";
import { Icon } from "./icons";
import { Iso } from "./Marks";
import { Choice, Skel, StatusTag, Tag } from "./ui";

const SCAN = { BNB: "https://bscscan.com/token/", Base: "https://basescan.org/token/", Arbitrum: "https://arbiscan.io/token/" } as const;
/** Funds of government bills that already live on BNB, Base and Arbitrum. To look at and compare. Their own managers sell them. */
export function TreasuryShelf() {
  const q = useTreasuries(), [home, setHome] = useState<Home | "all">("all"), order = Object.keys(HOMES);
  const rows = TREASURIES.filter((t) => home === "all" || t.home === home).map((t) => ({ t, r: rateOfFund(t, q.data?.pools) })).sort((a, b) => order.indexOf(a.t.home) - order.indexOf(b.t.home) || (b.r?.rate ?? 0) - (a.r?.rate ?? 0));
  return (
    <section id="treasuries" className="panel gap s" data-guide="treasuries">
      <div className="fithead"><Iso name="bond" size={72} /><h2>Government treasuries</h2><StatusTag s="Live rates" /></div>
      <p>A government borrows for a few months, then pays it back with interest. These funds hold those bills, and their units already live on a chain.</p>
      <Choice label="Which government" value={home} onChange={setHome} options={[["all", "All"], ["us", "US"], ["uk", "UK"], ["eu", "Europe"]] as const} />
      <table className="stack bills"><thead><tr><th scope="col">Fund</th><th scope="col">Pays a year</th><th scope="col">Lives on</th><th scope="col">Money in it</th><th scope="col">Smallest amount</th><th scope="col">Who may buy</th><th scope="col"><span className="sr">Rules</span></th></tr></thead>
        <tbody>{rows.map(({ t, r }) => (
          <tr key={t.id}>
            <th scope="row"><CoinName sym={t.symbol} size={40}><span><b className="d">{t.symbol}</b><small>{t.by}. {HOMES[t.home].bills}</small></span></CoinName></th>
            <td data-l="Pays a year" className="num"><b className="billrate">{q.isLoading ? <Skel w={56} /> : r ? fmtPct(r.rate) : "—"}</b></td>
            <td data-l="Lives on"><span className="tags">{t.chains.map((c) => (c.at ? <a className="tag" key={c.chain} href={SCAN[c.chain] + c.at} target="_blank" rel="noopener noreferrer">{c.chain}</a> : <Tag key={c.chain}>{c.chain}</Tag>))}</span></td>
            <td data-l="Money in it" className="num">{r ? <span>{fmtUsdCompact(r.money)}{r.only && <small>On {r.only.join(" and ")} only</small>}</span> : q.isLoading ? <Skel /> : "Not listed"}</td>
            <td data-l="Smallest amount">{t.least}</td>
            <td data-l="Who may buy"><span>{t.who}<small>In Malaysia: {t.malaysia[0].toLowerCase() + t.malaysia.slice(1)}</small></span></td>
            <td><a className="btn line sm" href={t.link} target="_blank" rel="noopener noreferrer" aria-label={`${t.by}’s rules for ${t.symbol}`}>Rules<Icon name="Out" /></a></td>
          </tr>
        ))}</tbody></table>
      <p className="note">You can’t buy these in Bulan yet. We’d need an agreement with each manager. The UK one is in pounds and the European one in euros, so those can fall against the dollar. Rates are a year’s worth at today’s pace, from DefiLlama. We read the rules on 27 December 2026, so check them again before you act.</p>
    </section>
  );
}
