"use client";
import { useAccount } from "wagmi";
import { Msg, Skel } from "@/components/ui";
import { explorer } from "@/lib/deployment";
import { fmtAmount } from "@/lib/format";
import { RECEIPT_LABEL, useReceipts } from "@/lib/receipts";

export default function ActivityPage() {
  const { address } = useAccount();
  const q = useReceipts(address);
  const since = q.since ? new Date(q.since * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : null;
  return (
    <div className="gap">
      <section className="panel" data-guide="history">
        <div className="sh"><h2>Orders and vault moves</h2><button className="btn line sm" onClick={() => q.refetch()} disabled={q.isFetching || !address}>{q.isFetching ? "Reading…" : "Refresh"}</button></div>
        {q.isError && <Msg kind="err">{q.error.message}</Msg>}
        <table className="stack">
          <thead><tr><th>What happened</th><th>Where</th><th>Money</th><th>Units</th><th>Unit price</th><th>Record</th></tr></thead>
          <tbody>
            {q.receipts.map((r) => (
              <tr key={r.id}><th scope="row">{RECEIPT_LABEL[r.kind]}</th><td data-l="Where">{r.product}</td>
                <td data-l="Money" className="num">{r.amount ? `${fmtAmount(BigInt(r.amount), r.places ?? 18, r.coin && r.coin !== "USDC" ? 6 : 2)} ${r.coin ?? "USDT"}` : "—"}</td><td data-l="Units" className="num">{r.units ? fmtAmount(BigInt(r.units), 18, 4) : "—"}</td><td data-l="Unit price" className="num">{r.nav ? fmtAmount(BigInt(r.nav), 18, 4) : "—"}</td>
                <td data-l="Record"><a href={`${explorer}/tx/${r.txHash}`} target="_blank" rel="noreferrer">BscScan</a></td></tr>
            ))}
            {(q.isLoading || q.isFetchingNextPage) && <tr><th scope="row"><Skel w={160} /></th><td colSpan={5} /></tr>}
          </tbody>
        </table>
        {!address && <p>Nothing yet. What you buy, put in and take out will show here.</p>}
        {q.data && !q.isFetching && q.receipts.length === 0 && !q.unsure && <p>{since && !q.complete ? `Nothing from this wallet since ${since}.` : "Nothing from this wallet yet."}</p>}
        {!q.isFetching && q.unsure > 0 && <Msg kind="warn">Something may be missing. We couldn’t check {q.unsure === 1 ? "one part" : `${q.unsure} parts`} of the chain just now, so refresh or look on BscScan.</Msg>}
        {(q.canLookBack || q.isFetchNextPageError) && <button className="btn line sm" onClick={() => q.fetchNextPage()} disabled={q.isFetching}>{q.isFetchingNextPage ? "Reading…" : "Look further back"}</button>}
        <p className="note">{q.isFetching ? "Reading BNB Chain takes a few seconds. " : ""}Every line is an event on BNB Chain{since ? `, going back to ${since}` : ""}.{address && <> Savings and loans are on Venus: <a href={`${explorer}/address/${address}`} target="_blank" rel="noreferrer">see all of this wallet’s transactions</a>.</>}</p>
      </section>
    </div>
  );
}
