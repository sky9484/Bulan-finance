"use client";
import { routerAbi } from "@/lib/abi";
import type { FundDeployment } from "@/lib/deployment";
import { ago, fmtAmount } from "@/lib/format";
import { useWithdrawals } from "@/lib/orders";
import { useTx } from "@/lib/useTx";
import { TxNote } from "./TxNote";
import { Msg } from "./ui";

/** Withdrawals still waiting for the trustee. Cancel stays available whatever the price or eligibility says. */
export function OpenWithdrawals({ fund, onChange, later }: { fund: FundDeployment; onChange?: () => void; /** On a phone it comes after the form instead of before it. */ later?: boolean }) {
  const q = useWithdrawals(fund.router, fund.key);
  const tx = useTx();
  if (q.isError) return <Msg kind="err">Couldn’t check {fund.name} for waiting withdrawals. We’ll keep trying.</Msg>;
  if (!q.data?.length && tx.state.status === "idle") return null;
  return (
    <section className={`panel gap s${later ? " later" : ""}`} data-side="tradfi">
      <h2>Waiting to be paid: {fund.name}</h2>
      {q.data?.map((w) => (
        <div className="waiting" key={w.id}>
          <div><b className="num">{fmtAmount(w.units, 18, 4)} units</b><p className="note">Asked {ago(w.requestedAt)}. The trustee pays at the unit price on that day.</p></div>
          <button className="btn line sm" disabled={tx.busy} onClick={async () => {
            if (await tx.run({ address: fund.router, abi: routerAbi, functionName: "cancelRedemption", args: [w.id] }, "Cancel this withdrawal", { done: "Cancelled. Your units are unlocked." })) { await q.refetch(); onChange?.(); }
          }}>Cancel and take the units back</button>
        </div>
      ))}
      <TxNote state={tx.state} success="Cancelled. Your units are back in your wallet." />
    </section>
  );
}
