"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { DOOR_OPEN } from "@/lib/door";
import type { IsoName } from "@/lib/art";
import { sideAt } from "@/lib/nav";
import { Icon } from "../icons";
import { Wordmark } from "../Logo";
import { Iso } from "../Marks";
import { StatusTag } from "../ui";
import { SampleTag, SHOTS } from "./screens";

const ALL = SHOTS.flatMap((g) => g.items);
const START: [IsoName, string, string, string][] = [
  ["wallet", "Sign in", DOOR_OPEN ? "Google, email or a wallet" : "MetaMask or Phantom", "/app"],
  ["add", "Get free test tokens", "They have no value", "/app/money"],
  ["certificate", "Buy your first units", "Straight to your wallet", "/app/funds/money-market"],
];

/** How to start, in one line. It comes before the pictures, because it's the way in. */
export const StartLine = () => (
  <ol className="startline" aria-label="How to start">{START.map(([art, a, b, to], i) => (
    <li key={a}><Link href={to}><Iso name={art} size={58} /><span><b><i>{i + 1}</i>{a}</b><small>{b}</small></span></Link></li>
  ))}</ol>
);

/**
 * A small copy of the app whose menu works. It walks through the screens by itself until someone takes over. The thin line under
 * a name is the clock: it stops while you point at the screen, while it's out of sight, and with "Pause motion".
 */
export function InsideApp() {
  const [at, setAt] = useState(0), [auto, setAuto] = useState(true);
  const stage = useRef<HTMLDivElement>(null), list = useRef<HTMLDivElement>(null);
  const s = ALL[at];
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => el.toggleAttribute("data-seen", e.isIntersecting), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  // On a phone the menu is a row, so the name of the open screen is kept in view.
  useEffect(() => {
    const row = list.current, b = document.getElementById(`tab-${s.id}`);
    if (row && b && row.scrollWidth > row.clientWidth + 4) row.scrollTo({ left: b.offsetLeft - (row.clientWidth - b.offsetWidth) / 2, behavior: "smooth" });
  }, [s.id]);
  const open = (i: number) => { setAuto(false); setAt(i); };
  const move = (e: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = (at + step + ALL.length) % ALL.length;
    open(next);
    document.getElementById(`tab-${ALL[next].id}`)?.focus();
  };
  return (
    <div className="stage" ref={stage}>
      <div className="menu">
        <span className="brand" aria-hidden="true"><Wordmark size={32} /></span>
        <div className="menulist" role="tablist" aria-label="App screens" ref={list} onKeyDown={move}>
          {SHOTS.map((g) => (
            <div key={g.title} role="presentation" data-side={g.side}><span className="navhead" aria-hidden="true">{g.title}</span>{g.items.map((x) => { const i = ALL.indexOf(x), on = i === at; return (
              <button key={x.id} type="button" id={`tab-${x.id}`} role="tab" aria-selected={on} aria-controls="stage" tabIndex={on ? 0 : -1} onClick={() => open(i)}>
                <Iso name={x.art} size={32} /><span>{x.tab}</span>{x.status === "Coming next" && <small>Next</small>}
                {on && auto && <i className="clock" onAnimationEnd={(e) => { e.stopPropagation(); setAt((at + 1) % ALL.length); }} />}
              </button>); })}</div>
          ))}
        </div>
        <button type="button" className="autoplay" aria-pressed={auto} onClick={() => setAuto(!auto)}><Icon name={auto ? "Pause" : "Play"} />{auto ? "Pause the tour" : "Play the tour"}</button>
      </div>
      <div className="view" id="stage" role="tabpanel" aria-labelledby={`tab-${s.id}`}>
        <div className="screen" inert aria-hidden="true">
          <div className="app" key={s.id} data-side={sideAt(s.href)}><div className="page">
            <div className="top"><span className="d">{s.tab}</span><SampleTag /><span className="searchbtn"><Icon name="Search" />Search or ask</span><span className="wal"><Icon name="Wallet" />0x7a31…c9e4</span></div>
            <div className="mainp gap">{s.view()}</div>
          </div></div>
        </div>
        <div className="stagefoot"><p aria-live={auto ? "off" : "polite"}><b>{s.tab}.</b> {s.text}</p><div><StatusTag s={s.status} /><Link className="btn" href={s.href}>Open this screen</Link></div></div>
      </div>
    </div>
  );
}
