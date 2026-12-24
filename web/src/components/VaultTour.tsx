"use client";
import { useState, type KeyboardEvent, type ReactNode } from "react";
import { Art } from "@/lib/art";
import { VAULT_TOUR } from "@/lib/explain";
import { Choice, Drawing, Kv, StatusTag } from "./ui";

/**
 * Follow the money through the vault, one stop at a time: the version that runs today and the private one we build next.
 * `head` goes beside the switch at the top, and `foot` beside the buttons at the bottom.
 */
export function VaultTour({ head, foot }: { head?: ReactNode; foot?: ReactNode }) {
  const [which, setWhich] = useState<"today" | "next">("today");
  const [at, setAt] = useState(0);
  const stages = VAULT_TOUR[which];
  const s = stages[at];
  const move = (e: KeyboardEvent) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const n = (at + step + stages.length) % stages.length;
    setAt(n);
    document.getElementById(`stop-${n}`)?.focus();
  };
  return (
    <div className="tour">
      <div className="tourhead">
        {head}
        <Choice label="Version" value={which} onChange={setWhich} options={[["today", "Today"], ["next", "Private version"]] as const} />
        <StatusTag s={which === "today" ? "Testnet" : "Coming next"} />
      </div>
      <div className="stops" role="tablist" aria-label="Follow the money" onKeyDown={move}>
        {stages.map((x, i) => (
          <button key={x.name} id={`stop-${i}`} role="tab" aria-selected={i === at} aria-controls="stop" tabIndex={i === at ? 0 : -1} onClick={() => setAt(i)}>
            <i>{i + 1}</i><b>{x.name}</b>
          </button>
        ))}
      </div>
      <div className="stop" id="stop" role="tabpanel" aria-labelledby={`stop-${at}`}>
        <Drawing svg={s.art === "vault" || s.art === "save" ? Art.icon[s.art]() : Art.step[s.art]()} />
        <div>
          <h3>{s.name}</h3>
          <p className="happens">{s.happens}</p>
          <Kv rows={[["You hold", s.hold], ["The public sees", s.public], ["What could go wrong", s.wrong]]} />
          <div className="tournav">
            <button className="btn line sm" disabled={at === 0} onClick={() => setAt(at - 1)}>Back</button>
            <button className="btn line sm" disabled={at === stages.length - 1} onClick={() => setAt(at + 1)}>Next step</button>
            {foot}
          </div>
        </div>
      </div>
    </div>
  );
}
