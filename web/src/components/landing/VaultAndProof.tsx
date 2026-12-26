"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Coin } from "../Coin";
import { Icon } from "../icons";
import { VaultTour } from "../VaultTour";
import { Prove } from "./Prove";
import { cutTo, still } from "./stage";
import { useSpots } from "./useSpots";

type Face = "vault" | "prove";
const SPOTS: Record<string, Face> = { vault: "vault", prove: "prove" };
/** How big the coin is while it turns, and how long each part of the turn takes, in milliseconds. */
const DOT = 66, IN = 340, TURN = 560, OUT = 420;

/**
 * One container with two sides, like a coin. Press the button and it closes into the Bulan coin, turns once and opens again as
 * its other side. The animation never holds a final state: cancel it all and the page is simply on one side.
 */
export function VaultAndProof() {
  const [face, setFace] = useState<Face>("vault"), [busy, setBusy] = useState(false);
  const section = useRef<HTMLElement>(null), shown = useRef<Face>("vault"), veil = useRef<HTMLDivElement>(null), coin = useRef<HTMLDivElement>(null);
  const live = useRef<Animation[]>([]), run = useRef(0);

  const go = useCallback(async (to: Face, byHand = false) => {
    const el = section.current;
    if (!el || !veil.current || !coin.current) return;
    const id = ++run.current, stop = () => { live.current.forEach((a) => a.cancel()); live.current = []; };
    stop();
    if (shown.current === to) return setBusy(false);
    const box = (f: Face) => el.querySelector<HTMLElement>(`[data-face="${f}"]`)!, body = coin.current.querySelector<HTMLElement>(".coinbody")!;
    const show = () => {
      shown.current = to;
      flushSync(() => setFace(to));
      // On a phone a side can be longer than the screen, so the next one starts from its top.
      if (el.getBoundingClientRect().top < -4) window.scrollTo({ top: el.offsetTop, behavior: "instant" });
    };
    const land = () => { if (byHand) box(to).querySelector<HTMLElement>("[data-turn]")?.focus({ preventScroll: true }); };
    if (still()) { show(); return land(); }
    /** Where the coin is: the middle of the part of the container you can see. */
    const spot = (f: Face) => {
      const r = box(f).getBoundingClientRect(), k = r.width / box(f).offsetWidth || 1, y = Math.min(r.bottom - DOT * 1.4, Math.max(r.top + DOT * 1.4, (Math.max(r.top, 0) + Math.min(r.bottom, innerHeight)) / 2));
      const w = r.width / k, h = r.height / k, x = w / 2, at = (y - r.top) / k, g = 14;
      return { left: r.left + r.width / 2, top: y, dot: cutTo({ x: x - DOT, y: at - DOT, w: DOT * 2, h: DOT * 2, r: DOT }, w, h), whole: `inset(${-g}px ${-g}px ${-g}px ${-g}px round 30px)` };
    };
    const play = (e: Element, frames: Keyframe[], duration: number, easing: string, more: KeyframeAnimationOptions = {}) => { const a = e.animate(frames, { duration, easing, fill: "both", ...more }); live.current.push(a); return a; };
    const seen = { opacity: 1 };
    setBusy(true);
    try {
      const old = box(shown.current), a = spot(shown.current);
      Object.assign(coin.current.style, { left: `${a.left}px`, top: `${a.top}px` });
      // 1. The container closes, and goes green on its way to being the coin.
      const closing = [
        play(old, [{ ...seen, clipPath: a.whole }, { ...seen, clipPath: a.dot }], IN, "cubic-bezier(.6,0,.75,.55)"),
        play(veil.current, [{ opacity: 0, clipPath: a.whole }, { opacity: 0.94, offset: 0.62 }, { ...seen, clipPath: a.dot }], IN, "cubic-bezier(.6,0,.75,.55)"),
      ];
      await Promise.all([...closing, play(coin.current, [{ opacity: 0, transform: "translate(-50%,-50%) scale(1.5)" }, { ...seen, transform: "translate(-50%,-50%) scale(1)" }], 190, "ease-out", { delay: IN - 190 })].map((x) => x.finished));
      if (run.current !== id) return;
      show();
      const b = spot(to);
      // Only the coin is on screen while it turns, so both of these wait out of sight behind it.
      const hidden = { opacity: 0, clipPath: b.dot }, opening = [
        play(box(to), [hidden, { ...seen, clipPath: b.dot, offset: 0.001 }, { ...seen, clipPath: b.whole }], OUT, "cubic-bezier(.2,.8,.2,1)", { delay: TURN }),
        play(veil.current, [hidden, { ...seen, clipPath: b.dot, offset: 0.001 }, { opacity: 0, clipPath: b.whole }], OUT, "cubic-bezier(.2,.8,.2,1)", { delay: TURN }),
      ];
      closing.forEach((x) => x.cancel());
      // 2. It turns once, with a small hop, and drifts to where the next side opens.
      await Promise.all([
        play(body, [{ transform: "translateY(0) rotateY(0deg)" }, { transform: "translateY(-34px) rotateY(180deg)", offset: 0.5 }, { transform: "translateY(0) rotateY(360deg)" }], TURN, "cubic-bezier(.45,.05,.4,1)"),
        play(coin.current, [{ left: `${a.left}px`, top: `${a.top}px` }, { left: `${b.left}px`, top: `${b.top}px` }], TURN, "ease-in-out"),
      ].map((x) => x.finished));
      if (run.current !== id) return;
      // 3. It opens.
      void play(coin.current, [{ ...seen, transform: "translate(-50%,-50%) scale(1)", left: `${b.left}px`, top: `${b.top}px` }, { opacity: 0, transform: "translate(-50%,-50%) scale(1.9)", left: `${b.left}px`, top: `${b.top}px` }], 240, "ease-in").finished.catch(() => {});
      await Promise.all(opening.map((x) => x.finished));
      if (run.current === id) land();
    } catch { /* a newer turn took over */ } finally {
      if (run.current === id) { stop(); setBusy(false); }
    }
  }, []);
  useEffect(() => () => { run.current++; live.current.forEach((a) => a.cancel()); }, []);
  useSpots(section, SPOTS, go);

  const side = (f: Face, children: React.ReactNode) => <div className="face" data-face={f} data-on={face === f || undefined} inert={face !== f || busy}>{children}</div>;
  return (
    <section className="band white turnband" id="vault" ref={section} data-busy={busy || undefined}>
      <span className="spot" id="prove" />
      <div className="wrap"><div className="faces">
        {side("vault", (
          <div className="slab vaultboard">
            <VaultTour play
              head={<div><h2>Inside the Stablecoin Vault</h2><p>Follow your money in and out.</p></div>}
              foot={<button type="button" className="btn turnbtn" data-turn onClick={() => void go("prove", true)}><Coin size={34} />Prove you hold enough<Icon name="Next" /></button>}
            />
          </div>
        ))}
        {side("prove", <Prove back={<button type="button" className="backcoin" data-turn onClick={() => void go("vault", true)}><Coin size={58} spin /><span><Icon name="Back" />Back to the Stablecoin Vault</span></button>} />)}
        <div className="veil" ref={veil} aria-hidden="true" />
      </div></div>
      <div className="flycoin" ref={coin} aria-hidden="true"><Coin size={DOT * 2} /></div>
    </section>
  );
}
