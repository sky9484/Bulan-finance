"use client";
import Link from "next/link";
import { useState } from "react";
import { Art } from "@/lib/art";
import { Iso } from "../Marks";
import { Drawing } from "../ui";

const FIRST = [
  { key: "money-market", emblem: "money", short: "Money market", name: "Money Market Fund", kind: "Conventional. Malaysia" },
  { key: "govt-bond", emblem: "bond", short: "Government bond", name: "Government Bond Fund", kind: "Conventional. Indonesia" },
  { key: "shariah-income", emblem: "shariah", short: "Shariah", name: "Shariah Income Fund", kind: "Shariah. Malaysia" },
] as const;

export function FirstCertificate() {
  const [key, setKey] = useState<(typeof FIRST)[number]["key"]>("money-market");
  const f = FIRST.find((x) => x.key === key)!;
  return (
    <section className="end">
      <Drawing svg={Art.foot()} />
      <div className="wrap">
        <div className="txt">
          <h2>Hold your first certificate</h2>
          <p className="lead">Pick a fund. The test money is free, and the units go straight to your own wallet.</p>
          <div className="firsts" role="group" aria-label="Your first certificate">{FIRST.map((x) => <button key={x.key} aria-pressed={x.key === key} onClick={() => setKey(x.key)}><Iso name={x.emblem} size={40} /><span>{x.short}</span></button>)}</div>
          <Link className="btn" href={`/app/funds/${f.key}`}>Open the {f.name}</Link>
        </div>
        <figure><Drawing svg={Art.first(f.name, f.kind)} /></figure>
      </div>
    </section>
  );
}
