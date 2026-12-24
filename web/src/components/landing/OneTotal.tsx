"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Art } from "@/lib/art";
import { Bar, Drawing } from "../ui";

/** Why orders are added together. Sample amounts in USDT; the first one is yours. */
const ORDERS = [1_000, 12_500, 400, 8_000, 2_600, 9_500, 3_000, 5_000, 1_500, 7_200, 650, 4_000];
const ENOUGH = 5, USUAL = 8;
const PRESS = Art.press();

/** With `play`, the press puts itself together, people join one by one until the total opens, and then it all stands still. */
export function OneTotal({ play, children }: { play: boolean; children: ReactNode }) {
  const [n, setN] = useState(USUAL), [busy, setBusy] = useState(false);
  const figure = useRef<HTMLElement>(null), stop = useRef<() => void>(() => {});
  const open = n >= ENOUGH;
  const total = ORDERS.slice(0, n).reduce((a, b) => a + b, 0).toLocaleString("en-US");
  // The drawing itself never changes, only the words on the press. Drawing it again would restart its motion.
  useEffect(() => {
    const t = figure.current?.querySelector(".pp-total text");
    if (t) { t.textContent = open ? total : "Waiting"; t.setAttribute("font-size", open ? "33" : "26"); }
  }, [open, total]);
  useEffect(() => {
    if (!play) return;
    let at = 1, tick = 0;
    setN(at);
    setBusy(true);
    const wait = window.setTimeout(() => { tick = window.setInterval(() => { setN(++at); if (at >= USUAL) stop.current(); }, 330); }, 1300);
    stop.current = () => { clearTimeout(wait); clearInterval(tick); setBusy(false); };
    return () => { stop.current(); setN(USUAL); };
  }, [play]);
  return (
    <div className="pressrow">
      <div className="presstxt">
        {children}
        <div className="slab total">
          <label htmlFor="people" className="sh"><b>People ordering today</b><output htmlFor="people" className="d">{n}</output></label>
          <input id="people" type="range" min={1} max={ORDERS.length} value={n} onChange={(e) => { stop.current(); setN(Number(e.target.value)); }} />
          <ul className="slips" aria-hidden="true">{ORDERS.map((o, i) => <li key={o} className={i >= n ? "off" : i ? "" : "you"}>{i ? <Bar w={34} /> : "You"}</li>)}</ul>
          <div className={`opened${open ? "" : " waits"}`} role="status" aria-live={busy ? "off" : "polite"}>
            <span>The public sees</span>
            <b className="d">{open ? `${total} USDT` : "Nothing yet"}</b>
            <p>{open ? "Nobody can tell which part is yours." : n === 1 ? "The total would be your amount, so it waits." : `${n} orders could give you away, so it waits.`}</p>
          </div>
          <p className="note">Sample amounts</p>
        </div>
      </div>
      <figure ref={figure} className={play ? "play" : undefined}><Drawing svg={PRESS} /></figure>
    </div>
  );
}
