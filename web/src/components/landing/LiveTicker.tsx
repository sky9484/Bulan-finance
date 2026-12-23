"use client";
import { ago, fmtPct } from "@/lib/format";
import { useYields } from "@/lib/live";
import { Skel } from "../ui";

/** Real lending rates. If a source is down we say so. */
export function LiveTicker() {
  const { data, isError } = useYields();
  return (
    <>
      <div className="o-tickhead"><h2 className="eyebrow grey">What stablecoin lending pays today</h2><span className="note">{data ? `DefiLlama, read ${ago(Date.parse(data.fetchedAt) / 1000)}` : isError ? "Unavailable right now" : "Reading rates…"}</span></div>
      <div className="o-ticker">
        {(data?.markets ?? [null, null, null, null, null, null]).map((m, i) => (
          <a key={m?.id ?? i} href={m?.url} target="_blank" rel="noreferrer">
            <span>{m ? <><b>{m.protocol}</b> <small>{m.asset}, {m.chain}</small></> : <Skel w={150} />}</span>
            <span className="num">{m ? (m.status === "live" ? fmtPct(m.apy) : "unavailable") : <Skel w={54} />}</span>
          </a>
        ))}
      </div>
    </>
  );
}
