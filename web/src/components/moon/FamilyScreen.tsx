"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { type Address, zeroAddress } from "viem";
import { useAccount } from "wagmi";
import { explorer } from "@/lib/deployment";
import { CARE, collected, evenly, familyAbi, fingerprint, keepPeople, LAST, lastFrom, type LastKind, MOST, type Person, peopleKept, placeOf, type Plan, REAL_NOTICE, saidYes, SOONEST, type Stand, stand, WAITS, wrongWith } from "@/lib/family";
import { shortAddr } from "@/lib/format";
import { usePress } from "@/lib/look";
import { MOON } from "@/lib/moon";
import { useFamily, usePlan } from "@/lib/useFamily";
import { useMoon } from "@/lib/useMoon";
import { type Call, type Step, useTx } from "@/lib/useTx";
import { Icon } from "../icons";
import { Swipe } from "../Swipe";
import { TxNote } from "../TxNote";
import { Choice, Kv, Msg, Skel } from "../ui";
import { isPerson, useNow } from "../private/parts";
import { till } from "./MoonScreen";

const soon = (unix: number) => new Date(unix * 1000).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const same = (a?: string, b?: string) => !!a && !!b && a.toLowerCase() === b.toLowerCase();
type Times = { moon: number; notice: number };
/** How long one quiet moon and the notice really are here. On testnet they're short, and the page always says so. */
const paces = (t: Times) => ({ short: t.moon < MOON / 2, moon: t.moon < 3_600 ? `${Math.round(t.moon / 60)} minutes` : "one moon", notice: t.notice < 86_400 ? `${Math.round(t.notice / 60)} minutes` : `${Math.round(t.notice / 86_400)} days` });

/** Who gets your savings if you can't open Bulan any more. In Malay that's your waris. */
export function FamilyScreen() {
  const { address } = useAccount(), f = useFamily(), m = useMoon(20_000), now = useNow(), tx = useTx(), press = usePress(), pace = paces(f.times);
  const [people, setPeople] = useState<Person[]>([{ name: "", who: "" as Address, part: 100 }]), [wait, setWait] = useState<(typeof WAITS)[number][0]>("12"), [care, setCare] = useState(true), [last, setLast] = useState(""), [kind, setKind] = useState<LastKind>("none"), [edit, setEdit] = useState(false), [kept, setKept] = useState<Person[]>([]);
  const plan = f.plan, has = !!plan && plan.who.length > 0, st = stand(plan, now, f.times), book = { address: f.at!, abi: familyAbi } as const;
  useEffect(() => { if (address) setKept(peopleKept(address)); }, [address]);
  if (!f.at) return null;
  const run = async (steps: Step[], title: string, done: string) => { const ok = await tx.runAll(steps, { title, done }); await f.refetch(); return ok; };
  const nameOf = (owner: Address, i: number) => kept.find((k) => plan && same(fingerprint(owner, k.who), plan.who[i]))?.name;
  const set = (i: number, x: Partial<Person>) => { setPeople((all) => all.map((p, n) => (n === i ? { ...p, ...x } : p))); tx.reset(); };
  const resize = (n: number) => { const parts = evenly(n); setPeople((all) => Array.from({ length: n }, (_, i) => ({ ...(all[i] ?? { name: "", who: "" as Address }), part: parts[i] }))); tx.reset(); };
  const wrong = wrongWith(people.map((p) => ({ ...p, who: p.who.trim() as Address })), address), ending = kind === "none" ? "" : kind === "bulan" ? m.treasury ?? "" : last.trim(), badLast = kind !== "none" && !isPerson(ending, address);
  const save = async () => {
    if (!address || wrong || badLast) return;
    const list = people.map((p) => ({ name: p.name.trim() || shortAddr(p.who), who: p.who.trim() as Address, part: p.part }));
    if (await run([{ label: "Save your plan", note: "The names stay in this browser. The chain only gets a fingerprint of each wallet.", call: { ...book, functionName: "name", args: [list.map((p) => fingerprint(address, p.who)), list.map((p) => p.part * 100), Number(wait), care, ending ? (ending as Address) : zeroAddress, LAST[kind].later] } as unknown as Call }], "Name your family", "Saved. Now ask them to open this page with their own wallet and say yes.")) { keepPeople(address, list); setKept(list); setEdit(false); }
  };
  const drop = () => run([{ label: "Take your plan away", note: "Nobody is named any more.", call: { ...book, functionName: "name", args: [[], [], SOONEST, false, zeroAddress, 0] } as unknown as Call }], "Take your family plan away", "Done. Nobody is named now.");
  const here = () => run([{ label: "I’m here", note: "The clock starts again, and anything your family asked is off.", call: { ...book, functionName: "here" } as unknown as Call }], "Say you’re here", "Good to see you. The clock starts again.");
  const start = () => { setPeople(kept.length ? kept : [{ name: "", who: "" as Address, part: 100 }]); if (plan?.wait && WAITS.some(([w]) => w === String(plan.wait))) setWait(String(plan.wait) as typeof wait); if (has) { setCare(plan.care); setLast(same(plan.last, zeroAddress) ? "" : plan.last); setKind(same(plan.last, zeroAddress) ? "none" : same(plan.last, m.treasury) ? "bulan" : plan.later === LAST.custodian.later ? "custodian" : "charity"); } setEdit(true); tx.reset(); };
  return (
    <div className="gap">
      {f.isError && <Msg kind="err">Couldn’t read the family book from BNB Chain. We’ll keep trying.</Msg>}
      {(st.at === "asked" || st.at === "open") && <Msg kind="warn" icon={<Icon name="Clock" />}><b>Somebody in your family asked for your savings.</b> {st.at === "asked" ? `If that’s a mistake, press “I’m here” before ${soon(st.collectFrom)}.` : "They can collect now. Press “I’m here” to stop what’s left."} <button type="button" className="btn sm" disabled={tx.busy} onClick={() => void here()}>I’m here</button></Msg>}
      {f.naming.map((x) => <ForMe key={x.owner} owner={x.owner} plan={x.plan} place={x.place} times={f.times} />)}
      <div className="g2 pairup">
        <section className="panel gap s" data-form data-guide="family-form">
          <h2>{has && !edit ? "Your family" : "Who gets your savings?"}</h2>
          {!f.ready && address ? <><Skel w={220} /><Skel w={180} /></> : has && !edit ? (
            <>
              {plan.who.map((h, i) => <div className="waiting" key={h}><div><b>{address ? nameOf(address, i) ?? `Person ${i + 1}` : `Person ${i + 1}`}</b><p className="note">{plan.parts[i] / 100}% of your savings</p></div><span className="note">{collected(plan, i) ? "Collected" : saidYes(plan, i) ? "Said yes" : "Hasn’t said yes yet"}</span></div>)}
              <Kv rows={[["They can ask after", `${plan.wait} quiet moons`], ["You were here", `${st.quiet === 0 ? "This moon" : `${st.quiet} moons ago`}`], ["If you stay quiet, from", soon(st.askFrom)], ["Interest for the bills", plan.care ? `From ${soon(st.careFrom)}` : "No"], ["If they’re gone too", same(plan.last, zeroAddress) ? "It stays yours, for ever" : `${same(plan.last, m.treasury) ? "Bulan" : shortAddr(plan.last)}, from ${soon(lastFrom(plan, f.times))}`]]} />
              <div className="btns"><button type="button" className="btn" disabled={tx.busy} onClick={() => void here()}><Icon name="Seal" />I’m here</button><button type="button" className="btn line" disabled={tx.busy} onClick={start}>Change it</button><button type="button" className="btn line" disabled={tx.busy} onClick={() => void drop()}>Take it away</button></div>
              <p className="note">Anything you do with your savings counts as “I’m here” too.</p>
            </>
          ) : (
            <>
              <p>If you die, lose your wallet or lie in hospital, your savings aren’t lost. Name up to {MOST} people. They say yes with their own wallet, and nobody has to show papers.</p>
              {people.map((p, i) => (
                <div className="kin" key={i}>
                  <div className="field"><label htmlFor={`kin-n${i}`}>Name, only for you</label><div className="inp t"><input id={`kin-n${i}`} autoComplete="off" maxLength={40} placeholder="My wife" value={p.name} onChange={(e) => set(i, { name: e.target.value })} /></div></div>
                  <div className="field"><label htmlFor={`kin-w${i}`}>Their wallet</label><div className="inp t"><input id={`kin-w${i}`} autoComplete="off" spellCheck={false} placeholder="0x…" value={p.who} onChange={(e) => set(i, { who: e.target.value as Address })} /></div></div>
                  <div className="field"><label htmlFor={`kin-p${i}`}>Part</label><div className="inp t"><input id={`kin-p${i}`} inputMode="numeric" value={String(p.part)} onChange={(e) => set(i, { part: Math.min(100, Number(e.target.value.replace(/\D/g, "")) || 0) })} /><b>%</b></div></div>
                </div>
              ))}
              <div className="btns"><button type="button" className="btn line sm" disabled={people.length >= MOST} onClick={() => resize(people.length + 1)}><Icon name="Add" />Add somebody</button>{people.length > 1 && <button type="button" className="btn line sm" onClick={() => resize(people.length - 1)}>Remove the last one</button>}</div>
              <div className="field"><span aria-hidden="true">They can ask once you’ve been quiet for</span><Choice label="They can ask once you’ve been quiet for" value={wait} options={WAITS} onChange={setWait} /></div>
              <Swipe on={care} set={setCare} name="Interest for the bills" yes="Interest pays the bills" no="Interest waits too">{care ? `After ${CARE} quiet moons, one of them may receive your interest until you’re back, for example while you’re in hospital. Your savings stay where they are.` : "Nobody gets anything until they may ask for all of it."}</Swipe>
              <div className="field"><span aria-hidden="true">And if they’re gone too?</span><Choice label="And if they’re gone too?" value={kind} options={(Object.keys(LAST) as LastKind[]).map((k) => [k, LAST[k].name] as const)} onChange={(k) => { setKind(k); if (k !== kind) setLast(""); tx.reset(); }} /></div>
              {kind === "none" ? <p className="note">Nothing happens to your savings. They stay yours and keep earning, however long it takes. They never come to us by themselves.</p>
                : kind === "bulan" ? <p className="note">A gift to everyone who uses Bulan. It goes to our treasury after {LAST.bulan.later} quiet moons more, and only because you say so here.</p>
                : <div className="field"><label htmlFor="kin-last">{kind === "custodian" ? "The custodian’s wallet" : "The charity’s wallet"}</label><div className="inp t"><input id="kin-last" autoComplete="off" spellCheck={false} placeholder="0x…" value={last} onChange={(e) => setLast(e.target.value)} aria-invalid={!!last && badLast} /></div><p className="note">{kind === "custodian" ? `For example when a couple is gone together. A licensed custodian steps in ${LAST.custodian.later} quiet moons later, keeps it for your children, and hands it over the way the law says. Make an agreement with them first.` : `A mosque, a school or a cause. It gets what’s left ${LAST.charity.later} quiet moons later.`}</p></div>}
              {people.some((p) => p.who) && wrong && <Msg kind="err">{wrong}</Msg>}
              <button type="button" className="btn full" {...press(!!address && !wrong && !badLast && !tx.busy, save)}>{tx.busy ? "Working…" : "Save my plan"}</button>
              {has && <button type="button" className="btn line full" onClick={() => setEdit(false)}>Keep it as it was</button>}
              {m.member === null && <p className="note">This covers your full-moon savings. You have none yet, so <Link href="/app/moon">put some in</Link> too.</p>}
            </>
          )}
          <TxNote state={tx.state} />
        </section>
        <div className="gap">
          <section className="panel gap s">
            <h2>What happens, step by step</h2>
            <ol className="does">
              <li><b>You go quiet</b><p>Bulan counts moons, not days. Anything you do here sets it back to zero.</p></li>
              <li><b>After {CARE} moons, your interest can pay the bills</b><p>One of the people you named steps in. The savings don’t move.</p></li>
              <li><b>After the moons you chose, they can ask for it all</b><p>You get {pace.short ? "30 days" : pace.notice} to press “I’m here”. That stops everything.</p></li>
              <li><b>Then each collects their part</b><p>With the wallet that said yes. We keep 1%, once, for the work.</p></li>
              <li><b>If nobody can, the last place steps in</b><p>A custodian, a charity or Bulan. Only the one you picked yourself.</p></li>
            </ol>
            {pace.short && <Msg>On testnet a quiet moon lasts {pace.moon} and the notice {pace.notice}, so you can try it today. With real money it’s a real moon and {REAL_NOTICE / 86_400} days.</Msg>}
          </section>
        </div>
      </div>
      <div className="g2">
        <section className="panel gap s">
          <h2>Good to know</h2>
          <ul className="does two">
            <li><b>Tell them now</b><p>We can’t call or write to anybody, because we don’t know who they are. They find it here, with their own wallet.</p></li>
            <li><b>This isn’t a will</b><p>Money on a blockchain is part of what you leave. For Muslims that means faraid, and the person you name may only hold it for the others. Ask a lawyer.</p></li>
            <li><b>What people can see</b><p>That you made a plan, and the parts. Once somebody says yes, everyone can see that your two wallets belong together.</p></li>
            <li><b>A larger sum when somebody dies</b><p>That’s insurance, and only a licensed insurer may sell it. We’d like to offer it from your interest one day, on top of your savings and never in place of them.</p></li>
          </ul>
          <p className="note"><a href={`${explorer}/address/${f.at}`} target="_blank" rel="noreferrer">See the family book on BscScan</a></p>
        </section>
        <section className="panel gap s">
          <h2>Savings and funds are different</h2>
          <Kv rows={[["Your savings, DeFi", "This page. You two agree here, with no papers"], ["Fund units, TradFi", "The law. The fund’s licensed manager checks who inherits"], ["A custodian", "Works for both, once you have an agreement"]]} />
        </section>
      </div>
      <Look times={f.times} />
    </div>
  );
}

const STANDS: Record<Stand["at"], string> = { none: "No plan", fine: "They were here lately", care: "Their interest can pay the bills", ready: "You can ask for it", asked: "Asked. They still have time", open: "Ready to collect" };
/** What somebody named in a plan may do now. Every step is checked again by the contract. */
function ForMe({ owner, plan, place, times }: { owner: Address; plan: Plan; place: number; times: Times }) {
  const { address } = useAccount(), tx = useTx(), now = useNow(), at = useFamily().at!, st = stand(plan, now, times), mine = collected(plan, place), book = { address: at, abi: familyAbi } as const;
  const isLast = place === MOST, seat = isLast ? plan.who.length : place, yes = saidYes(plan, place), fromLast = lastFrom(plan, times);
  const run = (label: string, note: string, fn: string, title: string, done: string) => void tx.runAll([{ label, note, call: { ...book, functionName: fn, args: fn === "sendToLast" ? [owner] : [owner, BigInt(seat)] } as unknown as Call }], { title, done });
  const agree = <button type="button" className="btn" disabled={tx.busy} onClick={() => run("Yes, that’s me", "It shows them that your wallet works. Everyone can then see that your two wallets belong together.", "accept", "Say yes to being their family", "Thank you. Both of you agreed now.")}><Icon name="Seal" />Yes, I accept</button>;
  if (isLast) return (
    <section className="panel gap s" aria-label={`${shortAddr(owner)} chose you as the last place`}>
      <h2>Somebody chose you as the last place</h2>
      <p><b>{shortAddr(owner)}</b> wants you to receive what’s left of their full-moon savings if nobody in their family can.</p>
      <Kv rows={[["You said yes", yes ? "Yes" : "Not yet"], ["It can come to you from", soon(fromLast)]]} />
      <div className="btns">{!yes && agree}{now >= fromLast && <button type="button" className="btn" disabled={tx.busy} onClick={() => run("Send what’s left", "It comes to the wallet they chose, as sealed vault shares.", "sendToLast", "Send what’s left to the last place", "Done. It’s in that wallet, sealed.")}>Send what’s left</button>}</div>
      <TxNote state={tx.state} />
    </section>
  );
  return (
    <section className="panel gap s" aria-label={`${shortAddr(owner)} named you`}>
      <h2>{mine ? "You collected your part" : "Somebody named you"}</h2>
      <p><b>{shortAddr(owner)}</b> wants you to have {plan.parts[place] / 100}% of their full-moon savings if they can’t use them any more.</p>
      <Kv rows={[["You said yes", yes ? "Yes" : "Not yet"], ["Now", mine ? "Collected" : STANDS[st.at]], ["Quiet for", `${st.quiet} ${st.quiet === 1 ? "moon" : "moons"}`], !mine && st.at === "fine" && plan.care && ["Interest for the bills, from", soon(st.careFrom)], !mine && (st.at === "fine" || st.at === "care") && ["You can ask from", soon(st.askFrom)], st.at === "asked" && ["You can collect from", `${soon(st.collectFrom)}, in ${till(st.collectFrom - now)}`]]} />
      <div className="btns">
        {!yes && !mine && agree}
        {!mine && plan.care && (st.at === "care" || st.at === "ready") && same(plan.carer, zeroAddress) && <button type="button" className="btn line" disabled={tx.busy} onClick={() => run("Receive their interest", "It comes at every payday, until they’re back. Their savings stay.", "lookAfter", "Look after their interest", "Done. Their interest comes to you at the next payday.")}>Receive their interest</button>}
        {!mine && st.at === "ready" && <button type="button" className="btn" disabled={tx.busy} onClick={() => run("Ask for their savings", "They get their notice time to say they’re here.", "ask", "Ask for their savings", "Asked. If they stay quiet, you can collect after the notice.")}>Ask for their savings</button>}
        {!mine && st.at === "open" && <button type="button" className="btn" disabled={tx.busy} onClick={() => run("Collect your part", "It comes to this wallet as sealed vault shares.", "collect", "Collect your part", "It’s in your wallet, as sealed vault shares.")}>Collect my part</button>}
      </div>
      {same(plan.carer, address) && <p className="note">You receive their interest now.</p>}
      <TxNote state={tx.state} />
    </section>
  );
}

/** Somebody whose family has already collected a part isn't on the public list any more. Their address still leads to the plan. */
function Look({ times }: { times: Times }) {
  const { address } = useAccount(), [who, setWho] = useState(""), good = isPerson(who, address), { plan } = usePlan(good ? (who.trim() as Address) : undefined), at = good && address ? placeOf(plan, who.trim() as Address, address) : -1, place = at < 0 && same(plan?.last, address) ? MOST : at;
  return (
    <details className="panel more"><summary>Did somebody name you, and you don’t see it?</summary>
      <div className="field"><label htmlFor="kin-look">Their wallet</label><div className="inp t"><input id="kin-look" autoComplete="off" spellCheck={false} placeholder="0x…" value={who} onChange={(e) => setWho(e.target.value)} /></div></div>
      {good && plan && (place < 0 ? <p>This wallet hasn’t named yours.</p> : <ForMe owner={who.trim() as Address} plan={plan} place={place} times={times} />)}
    </details>
  );
}
