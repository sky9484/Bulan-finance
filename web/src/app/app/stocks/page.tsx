"use client";
import { useMemo, useState } from "react";
import { useOnchainStocks, useStocks } from "@/lib/live";
import { reconcile, type PriceCheck } from "@/lib/atlas";
import { ago } from "@/lib/format";
import { Flash } from "@/components/motion";
import { AmountField, Choice, Kv, Skel } from "@/components/ui";

const CHECK: Record<PriceCheck, { label: string; kind: string; hint: string }> = {
  verified: { label: "Agrees", kind: "on", hint: "The two prices are within 1% of each other." },
  check: { label: "Close", kind: "", hint: "The two prices are 1% to 2% apart." },
  disagree: { label: "Too far apart", kind: "bad", hint: "More than 2% apart. Orders pause." },
  "onchain-only": { label: "On chain only", kind: "", hint: "CoinGecko isn’t answering." },
  "offchain-only": { label: "No chain price", kind: "bad", hint: "The on-chain price is missing or old. Orders pause." },
  unavailable: { label: "Unavailable", kind: "bad", hint: "Neither source is answering." },
};
const usd = (n: number | null | undefined) => (n == null ? "—" : `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);

export default function StocksPage() {
  const atlas = useOnchainStocks();
  const cg = useStocks();
  const [pick, setPick] = useState("AAPL");
  const [usdt, setUsdt] = useState("10");

  const rows = useMemo(
    () =>
      (cg.data?.quotes ?? []).map((q) => {
        const on = atlas.data?.find((a) => a.ticker === q.ticker);
        return { ...q, on, ...reconcile(on, q.price) };
      }),
    [cg.data, atlas.data],
  );
  const r = rows.find((x) => x.ticker === pick);
  const recordPrice = r?.on && !r.on.stale ? r.on.price : null;
  const amt = Number(usdt);
  const est = recordPrice && amt > 0 ? amt / recordPrice : null;

  return (
    <div className="gap">
      <p>We read each price straight from an oracle contract on BNB Chain, then check it against CoinGecko. If the two are more than 2% apart, ordering pauses.</p>
      <div className="g2">
        <section className="panel">
          <div className="sh"><h2>Prices</h2><span>{atlas.dataUpdatedAt ? `Read ${ago(atlas.dataUpdatedAt / 1000)}` : "Reading BNB Chain…"}</span></div>
          <table className="stack">
            <thead><tr><th>Stock</th><th>On chain</th><th>CoinGecko</th><th>Gap</th><th>Check</th><th>Age</th></tr></thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.ticker} className={pick === s.ticker ? "picked" : ""}>
                  <th scope="row"><button className="rowpick" aria-pressed={pick === s.ticker} onClick={() => setPick(s.ticker)}>{s.ticker}<small>{s.name}</small></button></th>
                  <td data-l="On chain" className="num"><Flash value={s.on?.price}>{atlas.isLoading ? <Skel w={60} /> : usd(s.on?.price)}</Flash></td>
                  <td data-l="CoinGecko" className="num"><Flash value={s.price}>{usd(s.price)}</Flash></td>
                  <td data-l="Gap" className="num">{s.deviationPct != null ? `${s.deviationPct.toFixed(2)}%` : "—"}</td>
                  <td data-l="Check"><span className={`tag ${CHECK[s.status].kind}`} title={CHECK[s.status].hint}>{CHECK[s.status].label}</span></td>
                  <td data-l="Age">{s.on?.updatedAt ? ago(s.on.updatedAt) : "—"}</td>
                </tr>
              ))}
              {cg.isLoading && [0, 1, 2, 3].map((i) => <tr key={i}><th scope="row"><Skel w={140} /></th><td colSpan={5} /></tr>)}
            </tbody>
          </table>
        </section>
        <section className="panel gap s">
          <h2>Order preview: {pick}</h2>
          <Choice label="Quick amounts" value={usdt} onChange={setUsdt} options={[["5", "$5"], ["10", "$10"], ["50", "$50"]] as const} />
          <AmountField id="usdt" label="You pay" unit="USDT" value={usdt} onChange={setUsdt} />
          <Kv rows={[
            ["Price we’d use, on chain", usd(recordPrice)],
            ["Price check", r ? CHECK[r.status].label : "—"],
            ["Part of a share you’d get, about", est !== null ? est.toFixed(6) : "—"],
            !!r?.on && ["Price contract", <a key="f" href={`https://bscscan.com/address/${r.on.feed}`} target="_blank" rel="noreferrer">{r.on.symbol} on BscScan</a>],
          ]} />
          <button className="btn full" disabled>Orders need a licensed partner</button>
          <p className="note">You don’t need a whole share. The partner sets the smallest order and which countries can buy, because tokenized stocks are securities. An order is quoted only while the price check passes.</p>
        </section>
      </div>
    </div>
  );
}
