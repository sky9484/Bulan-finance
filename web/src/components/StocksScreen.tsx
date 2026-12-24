"use client";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { reconcile, type PriceCheck } from "@/lib/atlas";
import { ago } from "@/lib/format";
import { useOnchainStocks, useStocks } from "@/lib/live";
import { STOCKS } from "@/lib/stocks";
import { ChartReading } from "./ChartReading";
import { MoonLoader } from "./Flow";
import { HalalScreen } from "./HalalScreen";
import { Icon } from "./icons";
import { Flash } from "./motion";
import { AmountField, Choice, Kv, Skel } from "./ui";

// The chart library loads only when someone opens a chart.
const StockChart = dynamic(() => import("./StockChart"), { ssr: false, loading: () => <section className="panel chartpanel"><div className="chartwait"><MoonLoader text="Opening the chart" /></div></section> });

const CHECK: Record<PriceCheck, { label: string; kind: string; hint: string }> = {
  verified: { label: "Agrees", kind: "on", hint: "Every price is within 1% of the on-chain one." },
  check: { label: "Close", kind: "", hint: "One price is 1% to 2% away from the on-chain one." },
  disagree: { label: "Too far apart", kind: "bad", hint: "One price is more than 2% away. Orders pause." },
  "onchain-only": { label: "On chain only", kind: "", hint: "Nothing else is answering, so there’s nothing to compare." },
  "offchain-only": { label: "No chain price", kind: "bad", hint: "The on-chain price is missing or old. Orders pause." },
  unavailable: { label: "Unavailable", kind: "bad", hint: "No source is answering." },
};
const usd = (n: number | null | undefined) => (n == null ? "—" : `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
const Day = ({ v }: { v: number | null | undefined }) => (v == null ? <>—</> : <span className={v < 0 ? "dn" : "upp"}>{v < 0 ? "−" : "+"}{Math.abs(v).toFixed(2)}%</span>);

export function StocksScreen() {
  const params = useSearchParams(), router = useRouter();
  const tab = params.get("tab") === "halal" ? "halal" : "stocks";
  const open = STOCKS.find((s) => s.ticker === params.get("s"));
  const go = (query: string) => router.push(`/app/stocks${query}`, { scroll: false });
  return (
    <div className="gap">
      <div className="ways" role="group" aria-label="Stocks" data-guide="stock-ways">
        <button type="button" aria-pressed={tab === "stocks"} onClick={() => go("")}>Stocks</button>
        <button type="button" aria-pressed={tab === "halal"} onClick={() => go("?tab=halal")}>Halal check</button>
      </div>
      {tab === "halal" ? <HalalScreen /> : <Stocks open={open?.ticker ?? null} onOpen={(t) => go(t ? `?s=${t}` : "")} />}
    </div>
  );
}

function Stocks({ open, onOpen }: { open: string | null; onOpen: (t: string | null) => void }) {
  const atlas = useOnchainStocks(), list = useStocks();
  const rows = useMemo(() => STOCKS.map((s) => {
    const q = list.data?.quotes.find((x) => x.ticker === s.ticker), on = atlas.data?.find((a) => a.ticker === s.ticker), trade = list.data?.trades?.[s.ticker];
    return { ticker: s.ticker, name: s.name, q, on, trade, ...reconcile(on, q?.stale ? null : q?.price, trade?.price) };
  }), [list.data, atlas.data]);
  const r = rows.find((x) => x.ticker === open);
  const source = list.data?.source ?? "CoinMarketCap";
  const waiting = atlas.isLoading || list.isLoading;

  if (r) return (
    <>
      <div className="stockhead">
        <button type="button" className="btn line sm" onClick={() => onOpen(null)}><Icon name="Back" />All stocks</button>
        <div><h2>{r.name} <small>{r.ticker}</small></h2><p className="num"><b><Flash value={r.trade?.price ?? r.on?.price}>{usd(r.trade?.price ?? r.on?.price ?? r.q?.price)}</Flash></b> <Day v={r.trade?.change ?? r.q?.change24h} /> <span>today</span></p></div>
        <label className="stockpick"><span className="sr">Choose a stock</span><select value={r.ticker} onChange={(e) => onOpen(e.target.value)}>{STOCKS.map((s) => <option key={s.ticker} value={s.ticker}>{s.name}</option>)}</select></label>
      </div>
      <div className="g2 stockgrid">
        <StockChart key={r.ticker} ticker={r.ticker} name={r.name} />
        <ChartReading />
        <OrderPreview r={r} source={source} />
      </div>
    </>
  );
  return (
    <section className="panel" data-guide="stock-list">
      <div className="sh"><h2>Pick a stock to open its chart</h2><span>{atlas.dataUpdatedAt ? `Read ${ago(atlas.dataUpdatedAt / 1000)}` : "Reading BNB Chain…"}</span></div>
      <table className="stack markets stocks">
        <thead><tr><th>Stock</th><th>On chain</th><th>Last trade</th><th>{source}</th><th>Today</th><th>Price check</th></tr></thead>
        <tbody>
          {rows.map((s) => (
            <tr key={s.ticker} onClick={() => onOpen(s.ticker)}>
              <th scope="row"><button type="button" className="rowpick">{s.name}<small>{s.ticker}</small></button></th>
              <td data-l="On chain" className="num"><Flash value={s.on?.price}>{atlas.isLoading ? <Skel w={60} /> : usd(s.on?.price)}</Flash></td>
              <td data-l="Last trade" className="num"><Flash value={s.trade?.price}>{list.isLoading ? <Skel w={60} /> : usd(s.trade?.price)}</Flash></td>
              <td data-l={source} className="num"><Flash value={s.q?.price}>{list.isLoading ? <Skel w={60} /> : usd(s.q?.price)}</Flash></td>
              <td data-l="Today" className="num"><Day v={s.trade?.change ?? s.q?.change24h} /></td>
              <td data-l="Price check">{waiting ? <Skel w={70} /> : <span className={`tag ${CHECK[s.status].kind}`} title={CHECK[s.status].hint}>{CHECK[s.status].label}</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="note">These are tokenized shares on BNB. We read the on-chain price from an oracle contract, then check it against the last trade on Binance and the price on {source}. If one is more than 2% away, ordering pauses.</p>
    </section>
  );
}

type Row = { ticker: string; name: string; status: PriceCheck; on?: { price: number | null; stale: boolean; feed: string; symbol: string; updatedAt: number | null }; q?: { price: number | null }; trade?: { price: number } };
function OrderPreview({ r, source }: { r: Row; source: string }) {
  const [usdt, setUsdt] = useState("10");
  const record = r.on && !r.on.stale ? r.on.price : null, amt = Number(usdt);
  return (
    <section className="panel order">
      <div className="gap s"><h2>Order preview</h2>
      <Choice label="Quick amounts" value={usdt} onChange={setUsdt} options={[["5", "$5"], ["10", "$10"], ["50", "$50"]] as const} />
      <AmountField id="usdt" label="You pay" unit="USDT" value={usdt} onChange={setUsdt} />
      <button className="btn full" disabled>Orders need a licensed partner</button>
      <p className="note">You don’t need a whole share. The partner sets the smallest order and which countries can buy, because tokenized stocks are securities.</p></div>
      <Kv rows={[
        ["Price we’d use, on chain", usd(record)],
        ["Last trade, Binance", usd(r.trade?.price)],
        [source, usd(r.q?.price)],
        ["Price check", <span key="c" title={CHECK[r.status].hint}>{CHECK[r.status].label}</span>],
        ["Part of a share you’d get, about", record && amt > 0 ? (amt / record).toFixed(6) : "—"],
        !!r.on && ["Price contract", <a key="f" href={`https://bscscan.com/address/${r.on.feed}`} target="_blank" rel="noreferrer">{r.on.symbol} on BscScan</a>],
      ]} />
    </section>
  );
}
