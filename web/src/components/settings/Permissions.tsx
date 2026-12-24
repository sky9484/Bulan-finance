"use client";
import { explorer } from "@/lib/deployment";
import { type Permission, usePermissions } from "@/lib/usePermissions";
import { useTx } from "@/lib/useTx";
import { Icon } from "../icons";
import { TxNote } from "../TxNote";
import { Msg, Skel } from "../ui";

/** Who may still take coins or act for this wallet, with a button to end each one. */
export function Permissions() {
  const p = usePermissions(), tx = useTx();
  const end = async (all: Permission[]) => { await tx.runAll(all.map((x) => ({ label: `Cancel: ${x.who}`, note: `It may no longer: ${x.may.charAt(0).toLowerCase()}${x.may.slice(1)}.`, call: x.end })), { title: all.length > 1 ? "Cancel every permission" : "Cancel a permission", done: "Cancelled. It can’t act for you any more." }); await p.refetch(); };
  if (!p.data) return p.isError ? <Msg kind="err">We couldn’t read your permissions. <button type="button" className="linkish" onClick={() => void p.refetch()}>Try again</button></Msg> : <Skel w={260} />;
  return (
    <div className="gap s">
      {p.data.length === 0
        ? <Msg kind="ok" icon={<Icon name="Shield" />}>Nothing can take coins from this wallet through Bulan. We only ask for exact amounts, so nothing is left over.</Msg>
        : <ul className="friends perms">{p.data.map((x) => <li key={x.id}><div><b>{x.who}</b><small>{x.may}</small></div><button type="button" className="btn line sm" disabled={tx.busy} onClick={() => void end([x])}>Cancel it</button></li>)}</ul>}
      {p.data.length > 1 && <button type="button" className="btn line full" disabled={tx.busy} onClick={() => void end(p.data!)}>Cancel all {p.data.length}</button>}
      <TxNote state={tx.state} />
      <p className="note">This covers the coins and contracts Bulan works with. Other sites may hold permissions too. <a href={`${explorer}/tokenapprovalchecker`} target="_blank" rel="noreferrer">BscScan’s checker</a> shows all of them.</p>
    </div>
  );
}
