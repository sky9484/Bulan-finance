"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Address } from "viem";
import { useAccount, usePublicClient, useReadContracts } from "wagmi";
import { type Asked, auditAbi, countryName, daysOf, LASTS, shareCall, STANDS, STANDS_FOR_THEM, stopCall, WAITS, WHY } from "@/lib/audit";
import { shortAddr } from "@/lib/format";
import { usePress } from "@/lib/look";
import { isUnits } from "@/lib/products";
import { ACL, aclAbi, sealedAbi } from "@/lib/sealed";
import { drawerAbi, said } from "@/lib/papers";
import { useAudit } from "@/lib/useAudit";
import { useDrawers } from "@/lib/usePapers";
import { type Book, useOpened, useSealed } from "@/lib/useSealed";
import { type Call, useTx } from "@/lib/useTx";
import { CHAIN } from "@/lib/wagmi";
import { Icon } from "../icons";
import { Iso } from "../Marks";
import { bookRows, Tiles } from "../Tiles";
import { TxNote } from "../TxNote";
import { Choice, Kv, Msg, Skel } from "../ui";
import { Figure, isPerson, PersonField } from "./parts";

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const day = (unix: number) => new Date(unix * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const soon = (unix: number) => new Date(unix * 1000).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
/** People somebody let read before there was a list of auditors. They can still be stopped here. */
const before = (me: string): Address[] => { try { const v = JSON.parse(localStorage.getItem(`bulan.readers.${me}`.toLowerCase()) ?? "[]"); return Array.isArray(v) ? v.filter((x) => /^0x[0-9a-f]{40}$/i.test(x)).slice(-20) : []; } catch { return []; } };
type Sealed = ReturnType<typeof useSealed>;
type Audit = ReturnType<typeof useAudit>;
type Drawer = ReturnType<typeof useDrawers>[number];
/** What an auditor can ask for: any sealed balance, or one drawer of somebody's papers. */
const findIn = (s: Sealed, papers: Drawer[], coin: string): Book | undefined => s.held.find((h) => same(h.token, coin)) ?? papers.find((d) => same(d.token, coin));

/**
 * An auditor we accepted asks. You see what they want and why, and you say yes or no. A yes is your own signature on Zama's list, and it
 * ends by itself. Nobody else can say yes for you, and nothing here can move money.
 */
export function AccessScreen() {
  const s = useSealed(), a = useAudit(), papers = useDrawers();
  if (!s.held.length) return null;
  const waiting = a.asked.filter((x) => x.state === "waiting"), over = a.asked.filter((x) => x.state !== "waiting");
  return (
    <div className="gap">
      {a.isAuditor && <AuditorDesk a={a} s={s} papers={papers} />}
      <div className="g2">
        <div className="gap">
          <section className="panel gap s" data-form data-guide="audit-asked">
            <h2>{waiting.length ? (waiting.length === 1 ? "An auditor asks you" : `${waiting.length} auditors ask you`) : "Nobody is asking"}</h2>
            {!a.book ? <p>Auditors can’t ask yet. That part is built, and it opens here once our team publishes it.</p>
              : a.isError ? <Msg kind="err">Couldn’t read the auditors’ book from BNB Chain. We’ll keep trying.</Msg>
              : a.me && !a.ready ? <Skel w={220} />
              : !waiting.length && <p>When an auditor asks to see some of your sealed amounts, you’ll get a note, and it shows here. Nothing opens until you press Share.</p>}
            {waiting.map((r) => <Request key={String(r.id)} r={r} a={a} s={s} papers={papers} />)}
          </section>
          <section className="panel gap s">
            <h2>How asking works</h2>
            <ol className="does three pics">
              <li><Iso name="access" size={76} /><b>Only auditors we accept can ask</b><p>Anybody else is refused by the contract, whoever they are.</p></li>
              <li><Iso name="sealed" size={76} /><b>You decide, each time</b><p>We can’t say yes for you, and we can’t see your amounts ourselves.</p></li>
              <li><Iso name="moon" size={76} /><b>It ends by itself</b><p>After the time they asked for, a month at most. You can stop it sooner.</p></li>
            </ol>
          </section>
          {over.length > 0 && (
            <section className="panel gap s">
              <h2>Asked before</h2>
              {over.map((r) => <div className="waiting" key={String(r.id)}><div><b>{a.name(r.auditor)}</b><p className="note">{r.why}, asked {day(r.askedAt)}{r.openedAt > 0 && <>. They looked {soon(r.openedAt)}</>}</p></div><span className="note">{STANDS[r.state]}{r.state === "sharing" ? ` until ${soon(r.until)}` : ""}</span></div>)}
            </section>
          )}
        </div>
        <div className="gap">
          <Readers a={a} s={s} papers={papers} />
          <section className="panel gap s">
            <h2>Who may ask</h2>
            {a.auditors.some((x) => x.accepted) ? a.auditors.filter((x) => x.accepted).map((x) => <div className="waiting" key={x.who}><div><b>{x.name}</b><p className="note">Official auditor for {countryName(x.country)}, {shortAddr(x.who)}</p></div></div>) : <p>{a.book ? "Nobody right now." : "Nobody yet."}</p>}
            <p className="note">Do you audit, or work for a regulator? <Link href="/app/access/apply">Apply for your country</Link></p>
          </section>
        </div>
      </div>
    </div>
  );
}

/** One question from one auditor, with the two answers. */
function Request({ r, a, s, papers }: { r: Asked; a: Audit; s: Sealed; papers: Drawer[] }) {
  const tx = useTx(), who = a.name(r.auditor), what = r.coins.map((c) => findIn(s, papers, c)), odd = what.some((h) => !h), later = () => { void a.refetch(); };
  const share = async () => { await tx.runAll([{ label: `Share with ${who}`, note: "One signature for everything they asked for. They can read it, and they can’t move it.", call: shareCall(r.auditor, r.coins, Math.floor(Date.now() / 1000) + r.lasts) }], { title: `Share with ${who}`, done: `${who} can read it for ${daysOf(r.lasts)}. Then it ends by itself.` }); later(); };
  const refuse = async () => { await tx.runAll([{ label: "Say no", note: "Nothing opens. The book notes that you said no.", call: { address: a.book!, abi: auditAbi, functionName: "refuse", args: [r.id] } as unknown as Call }], { title: `Say no to ${who}`, done: "You said no. They can’t read anything." }); later(); };
  return (
    <section className="batch" aria-label={`${who} asks you`}>
      <div className="batchhead"><b>{who}</b><span>Answer by {soon(r.answerBy)}</span></div>
      <Kv rows={[["Why", r.why], ["What they’d see", odd ? "Something we don’t know" : what.map((h) => h!.name).join(", ")], ["For how long", `${daysOf(r.lasts)}, from the moment you share`], ["Their wallet", shortAddr(r.auditor)]]} />
      {odd ? <Msg kind="warn">This asks for a contract that isn’t one of ours, so you can’t share it here. Say no.</Msg>
        : <p className="note">{r.coins.some((c) => papers.some((d) => same(d.token, c))) ? "They’d open what’s named here, and no other drawer." : "They’d read these balances and the payments behind them, and nothing else you own."} They can’t move anything. You’ll get a note when they look. Everyone can see that they asked and what you answered. Nobody else sees an amount.</p>}
      <div className="btns">
        {!odd && <button type="button" className="btn sm" disabled={tx.busy} onClick={() => void share()}><Icon name="Key" />Share</button>}
        <button type="button" className="btn line sm" disabled={tx.busy} onClick={() => void refuse()}>No</button>
      </div>
      <p className="note">If nothing is shared in time, that’s noted too. Then the funds can stop taking new money from this wallet. Taking yours out always stays open.</p>
      <TxNote state={tx.state} />
    </section>
  );
}

/** Zama's own list, on the chain: who can read what of yours right now. */
function Readers({ a, s, papers }: { a: Audit; s: Sealed; papers: Drawer[] }) {
  const { address } = useAccount(), tx = useTx(), [old, setOld] = useState<Address[]>([]);
  useEffect(() => { if (address) setOld(before(address)); }, [address]);
  const people = [...a.auditors.map((x) => x.who), ...old].filter((x, i, all) => all.findIndex((y) => same(x, y)) === i), pairs = people.flatMap((who) => [...s.held, ...papers].map((book: Book) => ({ who, book })));
  const live = useReadContracts({ contracts: pairs.map(({ who, book }) => ({ address: ACL, abi: aclAbi, functionName: "getUserDecryptionDelegationExpirationDate", args: [address!, who, book.token] }) as const), query: { enabled: !!address && pairs.length > 0, refetchInterval: 20_000 } });
  // An answer changes who can read, so look again at once and don't wait for the next round.
  const answers = a.asked.map((r) => `${r.id}${r.state}`).join(), { refetch } = live;
  useEffect(() => { if (answers) void refetch(); }, [answers, refetch]);
  const now = Date.now() / 1000, open = pairs.map((p, i) => ({ ...p, until: Number((live.data?.[i]?.result as bigint | undefined) ?? 0n) })).filter((p) => p.until > now);
  const readers = people.map((who) => ({ who, what: open.filter((p) => p.who === who), looked: a.asked.find((r) => r.state === "sharing" && r.openedAt > 0 && same(r.auditor, who))?.openedAt })).filter((r) => r.what.length);
  const stop = async (who: Address, books: Book[]) => { await tx.runAll([{ label: `Stop ${a.name(who)} reading`, note: "Works at once for anything they haven’t opened yet.", call: stopCall(who, books.map((b) => b.token)) }], { title: `Stop ${a.name(who)} reading`, done: "Stopped. They can’t open anything new." }); void live.refetch(); void a.refetch(); };
  return (
    <section className="panel gap s">
      <h2>Who can read now</h2>
      {readers.length === 0 ? <p>Nobody but you{s.held.some((x) => isUnits(x.id)) ? ", and each fund’s own manager for that fund’s units. On testnet that’s us" : ""}.</p> : readers.map(({ who, what, looked }) => (
        <div className="waiting" key={who}><div><b>{a.name(who)}</b><p className="note">{what.map((p) => p.book.name).join(", ")}, until {soon(Math.max(...what.map((p) => p.until)))}.{looked ? ` They looked ${soon(looked)}. If that was all, stop it now.` : ""}</p></div><button type="button" className="btn line sm" disabled={tx.busy} onClick={() => void stop(who, what.map((p) => p.book))}>Stop</button></div>
      ))}
      {readers.length > 0 && <p className="note">Stopping can’t erase what somebody has already read.</p>}
      <TxNote state={tx.state} />
    </section>
  );
}

/** Only an accepted auditor sees this: ask somebody, and open what they shared. */
function AuditorDesk({ a, s, papers }: { a: Audit; s: Sealed; papers: Drawer[] }) {
  const { address } = useAccount(), tx = useTx(), press = usePress(), [who, setWho] = useState(""), [picks, setPicks] = useState<string[]>(["usdt"]), [why, setWhy] = useState("0"), [lasts, setLasts] = useState<(typeof LASTS)[number][0]>("7"), [wait, setWait] = useState<(typeof WAITS)[number][0]>("3");
  const all: Book[] = [...s.held, ...papers], books = all.filter((h) => picks.includes(h.id));
  const ask = async () => {
    if (!isPerson(who, address) || !books.length) return;
    if (await tx.runAll([{ label: "Ask them", note: "They get a note, and they decide. Everyone can see that you asked.", call: { address: a.book!, abi: auditAbi, functionName: "ask", args: [who.trim(), books.map((b) => b.token), Number(why), Number(lasts) * 86_400, Number(wait) * 86_400] } as unknown as Call }], { title: "Ask somebody to share", done: "Asked. You can open the amounts here once they share." })) setWho("");
    void a.refetch();
  };
  return (
    <div className="g2">
      <section className="panel gap s">
        <h2>Ask somebody to share</h2>
        <PersonField id="ask-who" label="Their wallet" value={who} onChange={(v) => { setWho(v); tx.reset(); }} me={address} hint="One open question per person at a time." />
        <div className="field"><span id="askwhat">What you need to see</span><Tiles labelledby="askwhat" rows={bookRows(all)} picked={(id) => picks.includes(id)} onPick={(id) => setPicks((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))} /></div>
        <div className="field"><span id="askwhy">Why</span><div className="chips" role="group" aria-labelledby="askwhy">{WHY.map((w, i) => <button key={w} type="button" aria-pressed={why === String(i)} onClick={() => setWhy(String(i))}>{w}</button>)}</div></div>
        <div className="field"><span aria-hidden="true">How long you need</span><Choice label="How long you need" value={lasts} options={LASTS} onChange={setLasts} /></div>
        <div className="field"><span aria-hidden="true">Time they have to answer</span><Choice label="Time they have to answer" value={wait} options={WAITS} onChange={setWait} /></div>
        <button type="button" className="btn full" {...press(isPerson(who, address) && books.length > 0 && !tx.busy, ask)}><Icon name="Key" />Ask</button>
        <p className="note">Ask only for what you need, and one drawer is often enough. Never write a name anywhere on the chain.</p>
        <TxNote state={tx.state} />
      </section>
      <section className="panel gap s">
        <h2>What you asked</h2>
        {!a.sent.length && <p>Nothing yet.</p>}
        {a.sent.map((r) => <Sent key={String(r.id)} r={r} a={a} s={s} papers={papers} />)}
      </section>
    </div>
  );
}
function Sent({ r, a, s, papers }: { r: Asked; a: Audit; s: Sealed; papers: Drawer[] }) {
  const reads = usePublicClient({ chainId: CHAIN.id }), seen = useOpened(), tx = useTx(), [busy, setBusy] = useState(false), [found, setFound] = useState<{ book: Book; handle: `0x${string}` }[]>([]), [note, setNote] = useState<string | null>(null);
  const books = r.coins.flatMap((c) => findIn(s, papers, c) ?? []), drawer = (b: Book) => papers.find((d) => d.id === b.id)?.drawer;
  const open = async () => {
    if (!reads) return;
    setNote(null);
    // The person can see that somebody looked, and when. It's noted first, once.
    if (!r.openedAt) { if (!(await tx.runAll([{ label: "Note that you’re looking", note: "They can see that you opened it, and when. Then the amounts open here.", call: { address: a.book!, abi: auditAbi, functionName: "open", args: [r.id] } as unknown as Call }], { title: "Open the amounts", done: "Noted. The amounts are opening now." }))) return; void a.refetch(); }
    setBusy(true);
    try {
      const list = await Promise.all(books.map(async (book) => ({ book, handle: drawer(book) ? await reads.readContract({ address: book.token, abi: drawerAbi, functionName: "valueOf", args: [r.person] }) : await reads.readContract({ address: book.token, abi: sealedAbi, functionName: "confidentialBalanceOf", args: [r.person] }) })));
      if (await s.zama.open(list.map((x) => ({ handle: x.handle, contract: x.book.token })), { from: r.person })) setFound(list);
      else setNote("Zama didn’t open it. Give a new permission a minute, then try again.");
    } catch { setNote("Couldn’t reach BNB Chain. Try again."); }
    setBusy(false);
  };
  const finish = async () => { await tx.runAll([{ label: "Finish this audit", note: "Closes your question. Their permission still ends on its own date, or when they stop it.", call: { address: a.book!, abi: auditAbi, functionName: "close", args: [r.id] } as unknown as Call }], { title: "Finish this audit", done: "Finished." }); void a.refetch(); };
  return (
    <section className="batch" aria-label={`Request ${r.id}`}>
      <div className="batchhead"><b>{shortAddr(r.person)}</b><span>{STANDS_FOR_THEM[r.state]}{r.state === "sharing" ? ` until ${soon(r.until)}` : r.state === "waiting" ? `, until ${soon(r.answerBy)}` : ""}</span></div>
      <Kv rows={[["Why", r.why], ["What", books.map((b) => b.name).join(", ")], ...(r.openedAt ? [["You looked", soon(r.openedAt)] as [string, string]] : []), ...found.map((f): [string, React.ReactNode] => [f.book.name, drawer(f.book) ? (/^0x0+$/.test(f.handle) ? "Nothing in there" : seen[f.handle] === undefined ? "Sealed" : said(drawer(f.book)!, seen[f.handle] as bigint | boolean, countryName)) : <Figure key={f.book.id} value={/^0x0+$/.test(f.handle) ? 0n : (seen[f.handle] as bigint | undefined)} unit={f.book.unit} />])]} />
      <div className="btns">
        {r.state === "sharing" && <button type="button" className="btn sm" disabled={busy} onClick={() => void open()}><Icon name="Eye" />{busy ? "Opening…" : "Open the amounts"}</button>}
        {r.state !== "closed" && <button type="button" className="btn line sm" disabled={tx.busy} onClick={() => void finish()}>Finish</button>}
      </div>
      {note && <Msg kind="warn">{note}</Msg>}
      <TxNote state={tx.state} />
    </section>
  );
}
