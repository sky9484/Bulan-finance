"use client";
import { useIsFetching } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MINE, sendFill } from "@/lib/fill";
import { answerFlow, chooseFlow, closeFlow, dropNote, type Note, PLAIN, setSplash, useFlow, useNotes, useSplash, wholeOf } from "@/lib/flow";
import { nextAfter } from "@/lib/nav";
import { explorer } from "@/lib/deployment";
import { answerAsk, isAsking } from "@/lib/inapp";
import { useAsk } from "@/lib/useDoor";
import { useWallet } from "@/lib/useWallet";
import { useMounted } from "@/lib/useMounted";
import { AskBody } from "./Approve";
import { FlowHead, Knows, type Scene, Slip } from "./FlowHead";
import { Icon } from "./icons";
import { Mark } from "./Logo";
import { Swipe } from "./Swipe";
import { Msg } from "./ui";

/** The moon, waiting. Used wherever a whole screen is still loading. */
export const MoonLoader = ({ text }: { text: string }) => (
  <div className="moonload" role="status"><span className="moonring"><Mark size={76} /></span><p>{text}</p></div>
);

const HEAD = { review: "Check before you sign", sealing: "Getting it ready", checking: "Trying it first", signing: "Confirm it", pending: "On its way", success: "Done", error: "That didn’t go through" } as const;
const SCENE: Record<keyof typeof HEAD, Scene> = { review: "review", sealing: "sealing", checking: "review", signing: "signing", pending: "pending", success: "success", error: "error" };

/** What you're about to sign, then what happened. With the wallet inside Bulan, the question itself is asked here too. */
export function FlowWindow() {
  const f = useFlow(), ask = useAsk(), { inside, name } = useWallet();
  const mounted = useMounted();
  const box = useRef<HTMLDivElement>(null);
  const back = useRef<Element | null>(null);
  const open = !!f;
  const [late, setLate] = useState(false);
  // Leaving the page takes back a question you haven't answered. Anything already with their wallet carries on.
  const path = usePathname();
  const from = useRef(path);
  const asking = f?.phase === "review";
  useEffect(() => { if (from.current !== path) { from.current = path; if (isAsking()) answerAsk(false); if (asking) closeFlow(); } }, [path, asking]);
  useEffect(() => {
    if (!open) return;
    back.current = document.activeElement;
    box.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { if (isAsking()) answerAsk(false); else closeFlow(); } };
    addEventListener("keydown", key);
    return () => { removeEventListener("keydown", key); (back.current as HTMLElement | null)?.focus?.(); };
  }, [open]);
  useEffect(() => {
    setLate(false);
    if (f?.phase !== "pending" && f?.phase !== "signing") return;
    const t = setTimeout(() => setLate(true), 45_000);
    return () => clearTimeout(t);
  }, [f?.phase, f?.at]);
  if (!f || !mounted) return null;
  const many = f.steps.length > 1, next = nextAfter(path);
  const over = f.phase === "success" || f.phase === "error", broke = f.phase === "error" && /needs a little test BNB/.test(f.message ?? "");
  // The step that matters: the main one before you start and once it's over, the one in hand while it runs.
  const does = f.phase === "review" || over ? wholeOf(f.steps, f.main) : f.steps[f.at]?.does, ways = f.phase === "review" ? f.choice : undefined;
  const plain = f.steps[0].note === PLAIN && !!does;
  const link = f.hash ? <a href={`${explorer}/tx/${f.hash}`} target="_blank" rel="noreferrer">See it on BscScan</a> : null;
  return createPortal(
    <div className="scrim" onClick={() => { if (!ask && (f.phase === "review" || over)) closeFlow(); }}>
      <div className={`dialog flowbox ${f.phase}`} ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="flow-title" onClick={(e) => e.stopPropagation()}>
        <FlowHead
          id="flow-title" scene={ask ? "review" : SCENE[f.phase]} title={ask ? "Approve this?" : f.phase === "signing" ? (inside ? "Sending it" : `Confirm in ${name}`) : HEAD[f.phase]}
          text={ask && !many && ask.action === f.title ? undefined : ask && many ? `Step ${f.at + 1} of ${f.steps.length}. ${f.steps[f.at].label}` : f.phase === "success" ? f.done?.replace(/^Done\. /, "") ?? f.title : f.title}
          close={ask ? "Decline and close" : over || f.phase === "review" ? "Close" : "Hide this window"} onClose={() => (ask ? answerAsk(false) : closeFlow())}
        />
        <div className="flowbody">
        {ask && <AskBody ask={ask} />}
        {!ask && does && f.phase !== "error" && <Slip does={does} />}
        {ways && <Swipe on={ways.on} set={chooseFlow} name={ways.name} yes={ways.yes[0]} no={ways.no[0]}>{(ways.on ? ways.yes : ways.no)[1]}</Swipe>}
        {!ask && f.phase !== "success" && (many || !plain) && (
          <ol className={many ? "flowsteps" : "flowsteps one"}>
            {f.steps.map((s, i) => {
              const state = f.phase === "review" ? "" : i < f.at ? "was" : i === f.at ? "now" : "";
              return <li key={i} className={state}><i>{state === "was" ? "✓" : i + 1}</i><span><b>{s.label}</b><small>{s.note}</small></span></li>;
            })}
          </ol>
        )}
        {f.phase === "review" && (
          <>
            <Knows items={inside ? [["Cursor", "You approve each step"], ["Coins", "Its fee is shown first"], ["Lock", "Nothing is signed before that"]] : [["Wallet", many ? `${name} opens ${f.steps.length} times` : `${name} opens once`], ["Coins", "It shows the network fee, in test BNB"], ["Lock", "Never type your secret phrase"]]} />
            <div className="twobtn"><button className="btn line" onClick={() => answerFlow(false)}>Cancel</button><button className="btn" onClick={() => answerFlow(true)}>Continue<Icon name="Next" /></button></div>
          </>
        )}
        {f.phase === "sealing" && <Msg icon={<Icon name="Lock" />}>{f.message ?? "Your browser is sealing the amount. It leaves this computer already encrypted. The first time can take a minute."}</Msg>}
        {f.phase === "checking" && <p className="note">We test it against BNB Chain before asking you, so you don’t pay a fee for something that would fail.</p>}
        {f.phase === "signing" && !ask && <Msg icon={<Icon name="Wallet" />}>{inside ? "Working out the network fee, or sending what you approved." : late ? `Still waiting. If you can’t see ${name}, click its icon in your browser’s toolbar.` : f.steps[f.at].free ? `${name} asks for a signature. It’s free, and nothing moves yet.` : `Check the amount in ${name}, then press Confirm there.`}</Msg>}
        {f.phase === "pending" && <Msg icon={<Icon name="Clock" />}>{late ? "This is slower than usual. You can hide this window. It carries on, and shows under Activity." : "BNB Chain is recording it. This takes a few seconds."} {link}</Msg>}
        {f.phase === "error" && <Msg kind="err">{f.message}{f.steps.slice(0, f.at).some((s) => !s.free) ? " The steps before this one did go through." : ""} {link}</Msg>}
        {f.phase === "success" && link && <p>{link}</p>}
        {over && (
          <div className={f.release ? "twobtn" : "gap s"}>
            {f.release && <button className="btn line" onClick={f.release}>It’s not there any more</button>}
            {broke && <Link className="btn full" href="/app/money" onClick={closeFlow}>Get test BNB</Link>}
            <button className={broke ? "btn line full" : "btn full"} onClick={closeFlow}>{f.phase === "success" ? "Close" : "OK"}</button>
            {f.phase === "success" && next && <Link className="btn line full" href={next.href} onClick={closeFlow}>{next.name}<Icon name="Next" /></Link>}
          </div>
        )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

export function Notes() {
  const notes = useNotes();
  const mounted = useMounted();
  if (!mounted) return null;
  // A phone shows the newest one, and how many wait behind it.
  const news = notes.filter((n) => n.go), last = news.at(-1);
  /** From a note about one range, straight to that range. */
  const open = (n: Note) => { const id = /^range-(\d+)$/.exec(n.go!.key)?.[1]; if (id) sendFill(n.go!.href + MINE, { act: "see", id }); dropNote(n.id); };
  return createPortal(
    <div className="notes" role="status" aria-live="polite">
      {notes.map((n) => (n.go ? (
        <div key={n.id} className="news" data-kind={n.kind}>
          <Mark size={34} /><p>{n.text}</p>
          <button type="button" className="iconbtn" aria-label="Close" onClick={() => dropNote(n.id)}><Icon name="Close" /></button>
          <Link className="btn sm" href={n.go.href} onClick={() => open(n)}>{n.go.name}</Link>
          {n === last && news.length > 1 && <small>{news.length - 1} more</small>}
        </div>
      ) : <p key={n.id} className={n.kind}><Icon name={n.kind === "good" ? "Seal" : "Warning"} />{n.text}</p>))}
    </div>, document.body);
}

/** Covers the change between signed in and signed out, until your balances are in or 3.5 seconds pass. */
export function SplashScreen() {
  const s = useSplash();
  const busy = useIsFetching();
  const [min, setMin] = useState(false);
  useEffect(() => {
    if (!s) return;
    setMin(false);
    const a = setTimeout(() => setMin(true), s === "in" ? 1100 : 900);
    const b = setTimeout(() => setSplash(null), 3500);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [s]);
  useEffect(() => { if (s && min && (s === "out" || !busy)) setSplash(null); }, [s, min, busy]);
  if (!s) return null;
  return createPortal(<div className="splash"><MoonLoader text={s === "in" ? "Opening your account" : "Signing you out"} /><p className="splashnote">{s === "in" ? "Reading your balances from BNB Chain." : "Your money stays in your wallet."}</p></div>, document.body);
}
