"use client";
import { type Applied, auditAbi, countryName, goodLink, mayAccept, REMARKS } from "@/lib/audit";
import { shortAddr } from "@/lib/format";
import { useAudit } from "@/lib/useAudit";
import { type Call, useTx } from "@/lib/useTx";
import { Icon } from "../icons";
import { TxNote } from "../TxNote";
import { Kv, Msg } from "../ui";
import { useNow } from "./parts";

const soon = (unix: number) => new Date(unix * 1000).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
type Audit = ReturnType<typeof useAudit>;
/** A web address somebody typed about themselves. It opens in a new tab, and says so. */
export const Licence = ({ link }: { link: string }) => (goodLink(link) ? <a href={link.trim()} target="_blank" rel="noopener noreferrer nofollow">{new URL(link.trim()).hostname}</a> : <span>{link || "Not given"}</span>);

/**
 * The auditors who may ask people to share, country by country. There's one way in for everybody: they apply, the country's own auditor is
 * told and can say something, and then whoever runs the investor list decides. That wallet can't ask, answer or read anything itself.
 */
export function AuditorList() {
  const a = useAudit(), tx = useTx();
  if (!a.book) return null;
  const list = a.auditors.filter((x) => x.accepted), book = { address: a.book, abi: auditAbi } as const;
  const drop = async (x: (typeof list)[number]) => { await tx.runAll([{ label: "Stop accepting this auditor", note: "They can’t ask any more. What people already shared ends on its own date, or when they stop it.", call: { ...book, functionName: "drop", args: [x.who] } as unknown as Call }], { title: `Stop accepting ${x.name}`, done: "Done. They can’t ask anybody any more." }); void a.refetch(); };
  return (
    <section className="panel gap s">
      <h2>Auditors we accept</h2>
      <p>Only these wallets can ask somebody to share sealed amounts. The person decides each time, and we can’t answer for them.</p>
      {a.isError && <Msg kind="err">Couldn’t read the list from BNB Chain. We’ll keep trying.</Msg>}
      {a.ready && !list.length && <p>Nobody right now, so nobody can ask.</p>}
      {list.map((x) => <div className="waiting" key={x.who}><div><b>{x.name}</b><p className="note">Official auditor for {countryName(x.country)}, {shortAddr(x.who)}</p></div>{a.keeper && <button type="button" className="btn line sm" disabled={tx.busy} onClick={() => void drop(x)}>Remove</button>}</div>)}
      <h3>Who wants to join</h3>
      {!a.toDecide.length && <p>Nobody is applying right now.</p>}
      {a.toDecide.map((x) => <Application key={x.id} x={x} a={a} />)}
      <p className="note">{a.keeper ? "Nobody can be added in any other way, and that includes you." : "Only the wallet that runs the investor list can decide."}</p>
      <TxNote state={tx.state} />
    </section>
  );
}

/** One application, with the answers this wallet may give. */
export function Application({ x, a }: { x: Applied; a: Audit }) {
  const tx = useTx(), now = useNow(), book = { address: a.book!, abi: auditAbi } as const, there = a.inCountry(x.country), ready = mayAccept(x, there, now), mine = a.toRemark.some((r) => r.id === x.id), where = countryName(x.country);
  const run = async (title: string, label: string, note: string, done: string, functionName: string, args: readonly unknown[]) => { await tx.runAll([{ label, note, call: { ...book, functionName, args } as unknown as Call }], { title, done }); void a.refetch(); };
  return (
    <section className="batch" aria-label={`${x.name} applies for ${where}`}>
      <div className="batchhead"><b>{x.name}</b><span>For {where}</span></div>
      <Kv rows={[["Licence", <Licence key="l" link={x.licence} />], ["Their wallet", shortAddr(x.who)], ["Applied", soon(x.at)], ["Auditors there now", there ? String(there) : "None yet"], ...x.remarks.map((r): [string, string] => [a.name(r.by), r.says])]} />
      <p className="note">{!there ? `${where} has no auditor yet, so this can be decided now. ` : ready ? `${where}’s own auditor had their say. ` : `${where}’s own auditor has until ${soon(x.decideFrom)} to say something first. `}Check the licence with the regulator that gave it, not only on this link.</p>
      {mine && <div className="field"><span id={`say-${x.id}`}>What do you think of them?</span><div className="chips" role="group" aria-labelledby={`say-${x.id}`}>{REMARKS.map((r, i) => <button key={r} type="button" disabled={tx.busy} onClick={() => void run(`Tell Bulan about ${x.name}`, r, "Everyone can see what you said.", "Noted. Thank you.", "remark", [BigInt(x.id), i])}>{r}</button>)}</div></div>}
      {a.keeper && <div className="btns">
        <button type="button" className="btn sm" disabled={tx.busy || !ready} onClick={() => void run(`Accept ${x.name}`, `Accept them for ${where}`, "They can ask people to share. They can’t open anything by themselves.", `Accepted. They’re the official auditor for ${where} now.`, "decide", [BigInt(x.id), true])}><Icon name="Key" />{ready ? "Accept" : `Accept from ${soon(x.decideFrom)}`}</button>
        <button type="button" className="btn line sm" disabled={tx.busy} onClick={() => void run(`Turn ${x.name} down`, "Say no", "They can apply again later.", "You said no.", "decide", [BigInt(x.id), false])}>No</button>
      </div>}
      <TxNote state={tx.state} />
    </section>
  );
}
