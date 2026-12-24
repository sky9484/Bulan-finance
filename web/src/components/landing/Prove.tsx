"use client";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Icon } from "../icons";
import { Bar, Choice, StatusTag, Tag } from "../ui";
import { Seal } from "./Pictures";
import { LIVE } from "@/lib/sealed";

/** A demonstration with sample figures: what a statement gives away, beside what a certificate says. */
const ASKS = { landlord: ["Landlord", "Can you cover the rent?", 3_000], lender: ["Lender", "Do you have savings?", 5_000], partner: ["Business partner", "Can you pay for the goods?", 10_000] } as const;
type Who = keyof typeof ASKS;
const num = (n: number) => n.toLocaleString("en-US");

export function Prove({ back }: { back?: ReactNode }) {
  const [who, setWho] = useState<Who>("lender");
  const [have, setHave] = useState(8_400);
  // A phone shows one paper at a time. A computer lays them side by side.
  const [paper, setPaper] = useState<"new" | "old">("new");
  const [name, question, need] = ASKS[who];
  const yes = have >= need;
  return (
    <div className="proveboard">
      <div className="provetxt">
        {back}
        <StatusTag s={LIVE ? "Testnet" : "Coming next"} />
        <h2>Prove you hold enough. Keep the number.</h2>
        <p>A bank statement shows everything. A certificate only says yes or no.</p>
        <div className="field"><span>Who’s asking?</span><Choice label="Who’s asking?" value={who} onChange={setWho} options={(Object.keys(ASKS) as Who[]).map((k) => [k, ASKS[k][0]] as const)} /></div>
        <div className="field"><label htmlFor="have" className="sh"><span>You hold</span><b className="num">{num(have)} USDT</b></label><input id="have" type="range" min={0} max={20_000} step={100} value={have} onChange={(e) => setHave(Number(e.target.value))} /></div>
        <Link className="btn" href="/app/certificates"><Icon name="Certificate" />How certificates work</Link>
      </div>
      <div className="papers" data-paper={paper}>
        <div className="flip"><Choice label="Which paper" value={paper} onChange={setPaper} options={[["old", "Bank statement"], ["new", "Certificate"]] as const} /></div>
        <section className="paper old">
          <h3>With a bank statement</h3>
          <p>The {name.toLowerCase()} sees</p>
          <dl className="kv">{[["Balance", num(have)], ["Salary", "6,200"], ["Rent", "−1,800"], ["Clinic", "−240"], ["Shopping", "−612"]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd className="num">{v}</dd></div>)}</dl>
        </section>
        <section className="cert proof paper new" aria-live="polite"><div className="in">
          <div className="proofhead"><h3>With a certificate</h3><Seal /></div>
          <p>“{question}”</p>
          <p className="d yesbig">{yes ? "Yes" : "No"}</p>
          <p>{yes ? "Holds at least" : "Doesn’t hold"} {num(need)} USDT</p>
          <dl className="kv"><div><dt>Exact amount</dt><dd><Bar w={84} /></dd></div><div><dt>Read by</dt><dd>The {name.toLowerCase()} only</dd></div></dl>
          <p className="tags"><Tag>Sample</Tag></p>
        </div></section>
      </div>
    </div>
  );
}
