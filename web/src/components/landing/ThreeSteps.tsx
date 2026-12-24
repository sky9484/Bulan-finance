"use client";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { LIVE } from "@/lib/sealed";
import { Icon } from "../icons";
import { AnyChain } from "./AnyChain";
import { OneTotal } from "./OneTotal";
import { boxOf, LEAVING, move, still, type Step } from "./stage";
import { TryOrder } from "./TryOrder";

/** Each step keeps the address its own section used to have, so older links still land in the right place. */
const STEPS: { id: string; name: string }[] = [{ id: "any-chain", name: "Add money" }, { id: "try", name: "Seal your order" }, { id: "how", name: "One total opens" }];
const INSIDE = [["Seal", "In your browser"], ["Wait", "Until enough people are in"], ["Open the total", "Never a single order"], ["Pay once", "To the fund’s trustee"], ["Get your units", "Still sealed"]];

/** One section, three steps. The container pops up on step 2, and on step 3 it grows until it is the background. */
export function ThreeSteps() {
  const [step, setStep] = useState<Step>(1), [leaving, setLeaving] = useState<Step | null>(null), [play, setPlay] = useState(false), [ready, setReady] = useState(false);
  const section = useRef<HTMLElement>(null), jade = useRef<HTMLDivElement>(null), at = useRef<Step>(1), live = useRef<Animation[]>([]), timer = useRef(0);

  const go = useCallback((to: Step) => {
    const from = at.current, el = section.current;
    if (!el || !jade.current || from === to) return;
    clearTimeout(timer.current);
    live.current.forEach((a) => a.cancel());
    live.current = [];
    const calm = still(), before = boxOf(el, from);
    at.current = to;
    flushSync(() => { setStep(to); setLeaving(calm ? null : from); setPlay(to === 3 && !calm); setReady(false); });
    // On a phone each step is long, so the next one starts from its top.
    if (el.getBoundingClientRect().top < -4) window.scrollTo({ top: el.offsetTop, behavior: "instant" });
    if (calm) return;
    live.current = move(el, jade.current, from, to, before);
    timer.current = window.setTimeout(() => setLeaving(null), LEAVING);
  }, []);
  useEffect(() => () => { clearTimeout(timer.current); live.current.forEach((a) => a.cancel()); }, []);

  // A link to a step opens it once the section is on screen, so its pop-up is seen and not missed.
  useEffect(() => {
    const el = section.current;
    if (!el) return;
    let want: Step | null = null;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting && want) { const w = want; want = null; go(w); } }, { threshold: innerWidth < 1081 ? 0.12 : 0.6 });
    io.observe(el);
    const ask = (hash: string) => {
      const n = (STEPS.findIndex((s) => `#${s.id}` === hash) + 1) as Step | 0;
      if (!n) return;
      want = n;
      const r = el.getBoundingClientRect();
      if (r.top < innerHeight * 0.4 && r.bottom > innerHeight * 0.6) { want = null; go(n); }
    };
    const click = (e: MouseEvent) => { const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>("a[href*='#']"); if (a && a.pathname === location.pathname) ask(a.hash); };
    const hash = () => ask(location.hash);
    hash();
    document.addEventListener("click", click);
    addEventListener("hashchange", hash);
    return () => { io.disconnect(); document.removeEventListener("click", click); removeEventListener("hashchange", hash); };
  }, [go]);

  const keys = (e: KeyboardEvent) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    const to = (((step - 1 + d + 3) % 3) + 1) as Step;
    go(to);
    document.getElementById(`step-${to}`)?.focus();
  };
  const panel = (n: Step, children: ReactNode) => (
    <div className={`leg${n === 3 ? " dark" : ""}`} data-n={n} data-on={step === n || undefined} data-out={leaving === n || undefined} id={`leg-${n}`} role="tabpanel" aria-labelledby={`step-${n}`} inert={step !== n}>{children}</div>
  );
  const next = (step === 3 ? 1 : step + 1) as Step;
  return (
    <section className="band white trio" id="steps" data-step={step} ref={section}>
      {STEPS.map((s) => <span key={s.id} id={s.id} className="spot" />)}
      <div className="jade deep" ref={jade} aria-hidden="true" />
      <div className="wrap">
        <div className="rail" role="tablist" aria-label="Three steps" onKeyDown={keys}>
          {STEPS.map((s, i) => <button key={s.id} type="button" id={`step-${i + 1}`} role="tab" aria-selected={step === i + 1} aria-controls={`leg-${i + 1}`} tabIndex={step === i + 1 ? 0 : -1} onClick={() => go((i + 1) as Step)}><i>{i + 1}</i><span>{s.name}</span></button>)}
        </div>
        <button type="button" className={`railnext${ready ? " ready" : ""}`} onClick={() => go(next)}>{step === 3 ? "Start again" : `Next: ${STEPS[step].name}`}<Icon name="Back" /></button>
        <div className="legs">
          {panel(1, <>
            <div className="head"><h2>Any chain in. One treasury.</h2><p>Pick a coin and where it goes. The quotes and rates are live. Deposits open on mainnet.</p></div>
            <AnyChain />
          </>)}
          {panel(2, <>
            <div className="head"><h2>Try a private order</h2><p>You see the amount. The public doesn’t.</p></div>
            <TryOrder onSealed={setReady} />
          </>)}
          {panel(3, <>
            <OneTotal play={play}>
              <h2>Many sealed orders. One public total.</h2>
              <p className="lead">A payment shows its size, so sealed orders are added up and paid together.{LIVE ? "" : " Coming next on testnet."}</p>
            </OneTotal>
            <ol className="steps">{INSIDE.map(([a, b], i) => <li key={a}><span className="d">{i + 1}</span><div><b>{a}</b><p>{b}</p></div></li>)}</ol>
          </>)}
        </div>
      </div>
    </section>
  );
}
