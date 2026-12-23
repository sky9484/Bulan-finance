"use client";
import { useMemo } from "react";
import { openAsk } from "@/lib/ask";
import { SHORT } from "@/lib/brand";
import { sendMarks, useOpenChart } from "@/lib/chartnow";
import { measure, quickMarks, quickRead } from "@/lib/chartread";
import { usePrefs } from "@/lib/prefs";
import { Icon } from "./icons";
import { Skel } from "./ui";

export const CAN = ["Explain the bars on your screen in plain words", "Point out prices the chart turned at before", "Add dashed marks, which you keep or remove"];
export const CANT = ["Place, change or cancel an order", "See your wallet, balance or notes", "Tell you to buy or sell, or guess the next price"];

/** What the chart shows, measured by our own code, with the assistant one tap away. */
export function ChartReading() {
  const c = useOpenChart(), { readChart } = usePrefs();
  const f = useMemo(() => (c ? measure(c.candles) : null), [c]);
  const lines = c && f ? quickRead(f, c.name, c.interval) : null;
  return (
    <section className="panel gap s reading">
      <h2>What this chart shows</h2>
      {lines ? <ul>{lines.map((l) => <li key={l}>{l.split("**").map((t, i) => (i % 2 ? <b key={i}>{t}</b> : t))}</li>)}</ul> : c ? <p>There aren’t enough bars yet to say anything useful.</p> : <p><Skel w={220} /></p>}
      <div className="twobtn">
        <button type="button" className="btn line sm" disabled={!f || !(f.floors.length + f.ceilings.length)} onClick={() => sendMarks(quickMarks(f!))}><Icon name="Level" />Mark prices</button>
        <button type="button" className="btn sm" disabled={!c} onClick={() => openAsk({ q: `Explain this ${c!.name} chart` })}><Icon name="Ask" />Ask {SHORT}</button>
      </div>
      <p className="note">This is what already happened. It can’t tell you what comes next, and it isn’t advice.</p>
      <details className="limits"><summary>What {SHORT}’s AI can and can’t do</summary>
        <div><b>It can</b><ul>{CAN.map((t) => <li key={t}>{t}</li>)}</ul></div>
        <div><b>It can’t</b><ul>{CANT.map((t) => <li key={t}>{t}</li>)}</ul></div>
        <p className="note">{readChart ? "It reads the open chart only when you ask. Turn that off in Settings." : "Reading your chart is off in Settings."}</p>
      </details>
    </section>
  );
}
