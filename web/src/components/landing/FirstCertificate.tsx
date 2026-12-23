"use client";
import Link from "next/link";
import { useState } from "react";
import { Art } from "@/lib/art";
import { Choice, Drawing } from "../ui";

const FIRST = [
  { key: "shariah-income", short: "Shariah income", name: "Shariah Income Fund", kind: "Shariah. Malaysia", petals: 18 },
  { key: "money-market", short: "Money market", name: "Money Market Fund", kind: "Conventional. Malaysia", petals: 12 },
  { key: "govt-bond", short: "Government bond", name: "Government Bond Fund", kind: "Conventional. Indonesia", petals: 8 },
] as const;
const STEPS = [["Connect MetaMask", "No sign-up and no password."], ["Get free test tokens", "They have no value, so nothing is at risk."], ["Buy your first units", "The certificate lands in your own wallet."]];

export function FirstCertificate() {
  const [key, setKey] = useState<(typeof FIRST)[number]["key"]>("shariah-income");
  const f = FIRST.find((x) => x.key === key)!;
  return (
    <section className="end dark night">
      <Drawing svg={Art.foot()} />
      <div className="wrap">
        <div className="txt">
          <h2>Hold your first certificate</h2>
          <p>Pick one and see what you’d hold.</p>
          <Choice label="Your first certificate" value={key} onChange={setKey} options={FIRST.map((x) => [x.key, x.short] as const)} />
          <ol className="starts">{STEPS.map(([a, b], i) => <li key={a}><i>{i + 1}</i><div><b>{a}</b><span>{b}</span></div></li>)}</ol>
          <Link className="btn" href={`/app/funds/${f.key}`}>Open the {f.name}</Link>
        </div>
        <figure><Drawing svg={Art.first(f.name, f.kind, f.petals)} /></figure>
      </div>
    </section>
  );
}
