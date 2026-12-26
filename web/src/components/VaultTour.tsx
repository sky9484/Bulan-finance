"use client";
import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Art } from "@/lib/art";
import { VAULT_TOUR, type Stage } from "@/lib/explain";
import { VAULT_LIVE } from "@/lib/sealed";
import { useSeen } from "@/lib/useSeen";
import { Icon, type IconName } from "./icons";
import { Choice, Drawing, StatusTag } from "./ui";

const FACTS: [keyof Pick<Stage, "hold" | "public" | "wrong">, string, IconName][] = [["hold", "You hold", "Wallet"], ["public", "The public sees", "Eye"], ["wrong", "What could go wrong", "Warning"]];

/**
 * Follow the money through the vault, one stop at a time: the public way and the private one. The picture shows
 * the whole trip, and your money moves along the belt to the stop you're reading about.
 * `head` goes beside the switch at the top, and `foot` beside the buttons at the bottom. With `play` it walks by itself until someone takes over.
 */
export function VaultTour({ head, foot, play = false, today = VAULT_TOUR.today, next = VAULT_TOUR.next, start = "today", live = VAULT_LIVE }: { head?: ReactNode; foot?: ReactNode; play?: boolean; /** The stops of the vault someone picked, when it isn't the first one: the public way and the private one. */ today?: Stage[]; next?: Stage[]; /** Which way to open on. */ start?: "today" | "next"; /** Whether the private way is open yet. */ live?: boolean }) {
  const [which, setWhich] = useState(start), [at, setAt] = useState(0), [auto, setAuto] = useState(play), box = useRef<HTMLDivElement>(null);
  const stages = which === "today" ? today : next, s = stages[at];
  useSeen(box);
  const open = (n: number) => { setAuto(false); setAt(n); };
  const move = (e: KeyboardEvent) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const n = (at + step + stages.length) % stages.length;
    open(n);
    document.getElementById(`stop-${n}`)?.focus();
  };
  return (
    <div className="tour" ref={box}>
      <div className="tourhead">
        {head}
        <Choice label="Version" value={which} onChange={(v) => { setWhich(v); open(0); }} options={[["today", live ? "Public" : "Today"], ["next", live ? "Private" : "Private version"]] as const} />
        <StatusTag s={which === "today" || live ? "Testnet" : "Coming next"} />
      </div>
      <div className="stops" role="tablist" aria-label="Follow the money" onKeyDown={move}>
        {stages.map((x, i) => (
          <button key={x.name} id={`stop-${i}`} role="tab" aria-selected={i === at} aria-controls="stop" tabIndex={i === at ? 0 : -1} onClick={() => open(i)}>
            <i>{i + 1}</i><b>{x.name}</b>{i === at && auto && <em className="clock" onAnimationEnd={() => setAt((at + 1) % stages.length)} />}
          </button>
        ))}
      </div>
      <div className="stop" id="stop" role="tabpanel" aria-labelledby={`stop-${at}`}>
        <div className="journey" data-at={at} data-which={which}><Drawing className="block" svg={Art.journey()} /></div>
        <div className="told" key={`${which}${at}`}>
          <p className="happens">{s.happens}</p>
          <dl className="toldrows">{FACTS.map(([k, name, icon]) => <div key={k} data-k={k}><Icon name={icon} /><dt>{name}</dt><dd>{s[k]}</dd></div>)}</dl>
        </div>
      </div>
      <div className="tournav">
        <button className="btn line sm" disabled={at === 0} onClick={() => open(at - 1)}>Back</button>
        <button className="btn line sm" disabled={at === stages.length - 1} onClick={() => open(at + 1)}>Next step</button>
        {foot}
      </div>
    </div>
  );
}
