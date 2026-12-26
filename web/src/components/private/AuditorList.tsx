"use client";
import { useState } from "react";
import { auditAbi } from "@/lib/audit";
import { shortAddr } from "@/lib/format";
import { usePress } from "@/lib/look";
import { useAudit } from "@/lib/useAudit";
import { type Call, useTx } from "@/lib/useTx";
import { Icon } from "../icons";
import { TxNote } from "../TxNote";
import { Msg } from "../ui";
import { isPerson, PersonField } from "./parts";

/** The auditors who may ask people to share. Whoever runs the investor list decides, and that's all they can do: they can't ask, answer or read. */
export function AuditorList() {
  const a = useAudit(), tx = useTx(), press = usePress(), [who, setWho] = useState(""), [name, setName] = useState("");
  if (!a.book) return null;
  const list = a.auditors.filter((x) => x.accepted), good = isPerson(who, a.me) && new TextEncoder().encode(name.trim()).length <= 64 && name.trim().length > 1, book = { address: a.book, abi: auditAbi } as const;
  const add = async () => { if (good && (await tx.runAll([{ label: "Accept this auditor", note: "They can ask people to share. They can’t open anything by themselves.", call: { ...book, functionName: "accept", args: [who.trim(), name.trim()] } as unknown as Call }], { title: `Accept ${name.trim()}`, done: "Accepted. They can ask people now." }))) { setWho(""); setName(""); } void a.refetch(); };
  const drop = async (x: (typeof list)[number]) => { await tx.runAll([{ label: "Stop accepting this auditor", note: "They can’t ask any more. What people already shared ends on its own date, or when they stop it.", call: { ...book, functionName: "drop", args: [x.who] } as unknown as Call }], { title: `Stop accepting ${x.name}`, done: "Done. They can’t ask anybody any more." }); void a.refetch(); };
  return (
    <section className="panel gap s">
      <h2>Auditors we accept</h2>
      <p>Only these wallets can ask somebody to share sealed amounts. The person decides each time, and we can’t answer for them.</p>
      {a.isError && <Msg kind="err">Couldn’t read the list from BNB Chain. We’ll keep trying.</Msg>}
      {a.ready && !list.length && <p>Nobody right now, so nobody can ask.</p>}
      {list.map((x) => <div className="waiting" key={x.who}><div><b>{x.name}</b><p className="note">{shortAddr(x.who)}</p></div>{a.keeper && <button type="button" className="btn line sm" disabled={tx.busy} onClick={() => void drop(x)}>Remove</button>}</div>)}
      {a.keeper ? (
        <div className="g2">
          <PersonField id="aud-who" label="Their wallet" value={who} onChange={(v) => { setWho(v); tx.reset(); }} me={a.me} hint="Ask them for it in a way you trust." />
          <div className="field"><label htmlFor="aud-name">Their name</label><div className="inp t"><input id="aud-name" autoComplete="off" maxLength={60} value={name} onChange={(e) => { setName(e.target.value); tx.reset(); }} aria-describedby="aud-name-hint" /></div><p className="note" id="aud-name-hint">The firm’s public name. Everyone can see it.</p></div>
          <button type="button" className="btn" {...press(good && !tx.busy, add)}><Icon name="Key" />Accept</button>
        </div>
      ) : <p className="note">Only the wallet that runs the investor list can change this.</p>}
      <TxNote state={tx.state} />
    </section>
  );
}
