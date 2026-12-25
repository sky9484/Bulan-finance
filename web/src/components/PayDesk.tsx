"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAccount, usePublicClient } from "wagmi";
import { explorer, isDeployed } from "@/lib/deployment";
import { ago, fmtAmount, shortAddr } from "@/lib/format";
import { type Due, loadDue, stepsToPay } from "@/lib/payouts";
import { useTx } from "@/lib/useTx";
import { useVault } from "@/lib/useVault";
import { CHAIN } from "@/lib/wagmi";
import { Icon } from "./icons";
import { TxNote } from "./TxNote";
import { Msg, StatusTag } from "./ui";

/** Withdrawals waiting for their money. The list is public, like everything a fund does. Only the trustee's wallet can pay it. */
export function PayDesk() {
  const { address } = useAccount(), client = usePublicClient({ chainId: CHAIN.id }), tx = useTx(), qc = useQueryClient(), { wallet } = useVault();
  const q = useQuery({ queryKey: ["to-pay"], enabled: isDeployed && !!client, queryFn: () => loadDue(client as never), refetchInterval: 20_000 });
  if (!q.data) return null;
  const { due, trustees, allowed, more } = q.data, may = (d: Due) => trustees[d.fund.key]?.toLowerCase() === address?.toLowerCase();
  const mine = due.filter(may), ready = mine.filter((d) => d.pay !== null), sum = ready.reduce((n, d) => n + d.pay!, 0n), short = wallet !== undefined && ready.length > 0 && sum > wallet, old = mine.some((d) => d.pay === null);
  const pay = async (list: Due[]) => {
    const total = list.reduce((n, d) => n + d.pay!, 0n);
    await tx.runAll(stepsToPay(list, allowed), { title: `Pay ${fmtAmount(total)} USDT to ${list.length === 1 ? shortAddr(list[0].investor) : `${list.length} people`}`, done: list.length === 1 ? "Paid. It’s in their wallet." : "All paid. It’s in their wallets." });
    await qc.invalidateQueries();
  };
  return (
    <section className="panel gap s" data-guide="to-pay">
      <div className="sh"><h2>Withdrawals to pay</h2><StatusTag s="Testnet" /></div>
      {!due.length ? <p>Nothing is waiting.</p> : (
        <table className="stack desk">
          <thead><tr><th>Fund</th><th>Who</th><th>Units</th><th>Costs today</th><th>Asked</th>{mine.length > 0 && <th><span className="sr">Pay</span></th>}</tr></thead>
          <tbody>{due.map((d) => (
            <tr key={d.id}>
              <th scope="row">{d.fund.name}</th>
              <td data-l="Who"><a href={`${explorer}/address/${d.investor}`} target="_blank" rel="noreferrer">{shortAddr(d.investor)}</a></td>
              <td data-l="Units" className="num">{fmtAmount(d.units)}</td>
              <td data-l="Costs today" className="num">{d.pay === null ? "Price too old" : `${fmtAmount(d.pay)} USDT`}</td>
              <td data-l="Asked">{ago(d.at)}</td>
              {mine.length > 0 && <td data-l="Pay">{may(d) && <button type="button" className="btn line sm" disabled={d.pay === null || tx.busy || (wallet !== undefined && d.pay > wallet)} onClick={() => void pay([d])} aria-label={`Pay ${shortAddr(d.investor)}`}>Pay</button>}</td>}
            </tr>))}</tbody>
        </table>
      )}
      {more > 0 && <p className="note">And {more} more, shown once these are paid.</p>}
      {old && <Msg kind="warn">Post today’s price first. A withdrawal is never paid at an old one.</Msg>}
      {short && <Msg kind="err">Paying them all takes {fmtAmount(sum)} USDT, and this wallet has {fmtAmount(wallet)}.</Msg>}
      {ready.length > 1 && (
        <div className="deskgo">
          <button type="button" className="btn" disabled={tx.busy || short} onClick={() => void pay(ready)}><Icon name="Seal" />{tx.busy ? "Working…" : `Pay all ${ready.length}, ${fmtAmount(sum)} USDT`}</button>
          <p className="note">One permission for each fund, for the exact amount, then one payment for each person.</p>
        </div>
      )}
      {due.length > 0 && !mine.length && <Msg icon={<Icon name="Lock" />}><b>Only the trustee can pay these.</b> On testnet that’s the wallet {shortAddr(trustees[due[0].fund.key])}.</Msg>}
      <TxNote state={tx.state} />
    </section>
  );
}
