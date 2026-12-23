"use client";
import { ago, fmtPct, fmtUsdCompact } from "@/lib/format";
import { useYields } from "@/lib/live";
import { Flash } from "./motion";
import { Msg, Skel } from "./ui";

/** Real mainnet lending rates, so nobody has to take our word for Venus. */
export function LiveMarkets() {
  const { data, isError } = useYields();
  return (
    <section className="panel">
      <div className="sh"><h2>What other markets pay</h2>{data && <span>Read {ago(Date.parse(data.fetchedAt) / 1000)}</span>}</div>
      {isError && <Msg kind="err">Couldn’t load live rates. We’ll keep trying.</Msg>}
      <table className="stack">
        <thead><tr><th>Market</th><th>Chain</th><th>Pays now</th><th>30-day average</th><th>Money in it</th></tr></thead>
        <tbody>
          {(data?.markets ?? []).map((m) => (
            <tr key={m.id}>
              <th scope="row"><a href={m.url} target="_blank" rel="noreferrer">{m.protocol} {m.asset}</a></th>
              <td data-l="Chain">{m.chain}</td>
              <td data-l="Pays now" className="num">{m.status === "live" ? <Flash value={m.apy}>{fmtPct(m.apy)}</Flash> : "unavailable"}</td>
              <td data-l="30-day average" className="num">{fmtPct(m.apy30d)}</td>
              <td data-l="Money in it" className="num">{fmtUsdCompact(m.tvlUsd)}</td>
            </tr>
          ))}
          {!data && !isError && [0, 1, 2].map((i) => <tr key={i}><th scope="row"><Skel w={160} /></th><td colSpan={4} /></tr>)}
        </tbody>
      </table>
      <p className="note">Real mainnet rates from DefiLlama. They change every day. All of them are interest.</p>
    </section>
  );
}
