"use client";
import { useIsFetching } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { answerFlow, closeFlow, setSplash, useFlow, useNotes, useSplash } from "@/lib/flow";
import { explorer } from "@/lib/deployment";
import { useMounted } from "@/lib/useMounted";
import { Icon } from "./icons";
import { Mark } from "./Logo";
import { Msg } from "./ui";

/** The moon, waiting. Used wherever a whole screen is still loading. */
export const MoonLoader = ({ text }: { text: string }) => (
  <div className="moonload" role="status"><span className="moonring"><Mark size={76} /></span><p>{text}</p></div>
);

const HEAD = { review: "Check before you sign", sealing: "Getting it ready", checking: "Trying it first", signing: "Confirm in MetaMask", pending: "On its way", success: "Done", error: "That didn’t go through" } as const;

/** What you're about to sign, then what happened. */
export function FlowWindow() {
  const f = useFlow();
  const mounted = useMounted();
  const box = useRef<HTMLDivElement>(null);
  const back = useRef<Element | null>(null);
  const open = !!f;
  const [late, setLate] = useState(false);
  // Leaving the page takes back a question you haven't answered. Anything already with MetaMask carries on.
  const path = usePathname();
  const from = useRef(path);
  const asking = f?.phase === "review";
  useEffect(() => { if (from.current !== path) { from.current = path; if (asking) closeFlow(); } }, [path, asking]);
  useEffect(() => {
    if (!open) return;
    back.current = document.activeElement;
    box.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") closeFlow(); };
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
  const many = f.steps.length > 1;
  const over = f.phase === "success" || f.phase === "error";
  const link = f.hash ? <a href={`${explorer}/tx/${f.hash}`} target="_blank" rel="noreferrer">See it on BscScan</a> : null;
  return createPortal(
    <div className="scrim" onClick={() => { if (f.phase === "review" || over) closeFlow(); }}>
      <div className={`dialog flowbox ${f.phase}`} ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="flow-title" onClick={(e) => e.stopPropagation()}>
        <div className="flowtop">
          <span className={`flowmark ${f.phase}`} aria-hidden="true">
            {f.phase === "success" ? <svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24" /><path d="M15 27l8 8 15-17" /></svg> : f.phase === "error" ? <Icon name="Warning" /> : f.phase === "review" ? <Icon name="Seal" /> : <Mark size={46} />}
          </span>
          <button className="iconbtn" aria-label={over || f.phase === "review" ? "Close" : "Hide this window"} onClick={closeFlow}><Icon name="Close" /></button>
        </div>
        <div aria-live="polite">
          <h2 id="flow-title">{HEAD[f.phase]}</h2>
          <p className="flowtitle">{f.phase === "success" ? f.done ?? f.title : f.title}</p>
        </div>
        {f.phase !== "success" && (
          <ol className="flowsteps">
            {f.steps.map((s, i) => {
              const state = f.phase === "review" ? "" : i < f.at ? "was" : i === f.at ? "now" : "";
              return <li key={i} className={state}><i>{state === "was" ? "✓" : i + 1}</i><span><b>{s.label}</b><small>{s.note}</small></span></li>;
            })}
          </ol>
        )}
        {f.phase === "review" && (
          <>
            <p className="note">MetaMask opens {many ? `${f.steps.length} times, once for each step` : "once"}. It also shows the network fee, paid in test BNB. Never type your secret phrase anywhere.</p>
            <div className="twobtn"><button className="btn line" onClick={() => answerFlow(false)}>Cancel</button><button className="btn" onClick={() => answerFlow(true)}>Continue</button></div>
          </>
        )}
        {f.phase === "sealing" && <Msg icon={<Icon name="Lock" />}>{f.message ?? "Your browser is sealing the amount. It leaves this computer already encrypted. The first time can take a minute."}</Msg>}
        {f.phase === "checking" && <p className="note">We test it against BNB Chain before asking you, so you don’t pay a fee for something that would fail.</p>}
        {f.phase === "signing" && <Msg icon={<Icon name="Wallet" />}>{late ? "Still waiting. If you can’t see MetaMask, click its icon in your browser’s toolbar." : "Check the amount in MetaMask, then press Confirm there."}</Msg>}
        {f.phase === "pending" && <Msg icon={<Icon name="Clock" />}>{late ? "This is slower than usual. You can hide this window. It carries on, and shows under Activity." : "BNB Chain is recording it. This takes a few seconds."} {link}</Msg>}
        {f.phase === "error" && <Msg kind="err">{f.message}{many && f.at > 0 ? " The steps before this one did go through." : ""} {link}</Msg>}
        {f.phase === "success" && link && <p>{link}</p>}
        {over && (
          <div className={f.release ? "twobtn" : ""}>
            {f.release && <button className="btn line" onClick={f.release}>It’s not there any more</button>}
            <button className="btn full" onClick={closeFlow}>{f.phase === "success" ? "Close" : "OK"}</button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

export function Notes() {
  const notes = useNotes();
  const mounted = useMounted();
  if (!mounted) return null;
  return createPortal(<div className="notes" role="status" aria-live="polite">{notes.map((n) => <p key={n.id} className={n.kind}><Icon name={n.kind === "good" ? "Seal" : "Warning"} />{n.text}</p>)}</div>, document.body);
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
