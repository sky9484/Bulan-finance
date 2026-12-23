"use client";
import Link from "next/link";
import { useState } from "react";
import { Art } from "@/lib/art";
import { Emblem } from "../Marks";
import { Drawing } from "../ui";

const FIRST = [
  { key: "shariah-income", emblem: "shariah", short: "Shariah", name: "Shariah Income Fund", kind: "Shariah. Malaysia", petals: 18 },
  { key: "money-market", emblem: "money", short: "Money market", name: "Money Market Fund", kind: "Conventional. Malaysia", petals: 12 },
  { key: "govt-bond", emblem: "bond", short: "Government bond", name: "Government Bond Fund", kind: "Conventional. Indonesia", petals: 8 },
] as const;
const STEPS = [["Connect MetaMask", "No sign-up"], ["Get free test tokens", "They have no value"], ["Buy your first units", "Straight to your wallet"]];

export function FirstCertificate() {
  const [key, setKey] = useState<(typeof FIRST)[number]["key"]>("shariah-income");
  const f = FIRST.find((x) => x.key === key)!;
  return (
    <section className="end">
      <Drawing svg={Art.foot()} />
      <div className="wrap">
        <div className="txt">
          <h2>Hold your first certificate</h2>
          <div className="firsts" role="group" aria-label="Your first certificate">{FIRST.map((x) => <button key={x.key} aria-pressed={x.key === key} onClick={() => setKey(x.key)}><Emblem name={x.emblem} size={40} /><span>{x.short}</span></button>)}</div>
          <ol className="starts">{STEPS.map(([a, b], i) => <li key={a}><i>{i + 1}</i><span><b>{a}</b><small>{b}</small></span></li>)}</ol>
          <Link className="btn" href={`/app/funds/${f.key}`}>Open the {f.name}</Link>
        </div>
        <figure><Drawing svg={Art.first(f.name, f.kind, f.petals)} /></figure>
      </div>
    </section>
  );
}
