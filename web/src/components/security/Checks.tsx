"use client";
import { useEffect, useState } from "react";
import { brief, type Check, checks, overall, type State } from "@/lib/security";
import { loadChecks, useSecurity } from "@/lib/securityStore";
import { Iso } from "../Marks";

const MARK: Record<State, string> = { good: "✓", guard: "II", next: "", bad: "!", quiet: "?" };
const NAMES = ["BNB testnet", "Our contracts", "Vault money", "Fund prices", "Venus", "Zama"];

/** One line of the live checks: what it is, what we found, and the verdict in a word. */
export const CheckRow = ({ c }: { c: Check }) => (
  <li className={`chk ${c.state}`}><Iso name={c.art} size={42} /><span><b>{c.name}</b><small>{c.text}</small></span><em><i aria-hidden="true">{MARK[c.state]}</i>{c.word}</em></li>
);
export function Checks({ className = "" }: { className?: string }) {
  const { facts, failed } = useSecurity();
  if (!facts && failed) return <div className="chkfail"><p>Our own server didn’t answer, so there’s nothing to show. Your money isn’t affected: it’s on BNB, not with us.</p><button type="button" className="btn line sm" onClick={() => void loadChecks()}>Ask again</button></div>;
  return (
    <ul className={`chks ${className}`} aria-busy={!facts}>
      {facts ? checks(facts).map((c) => <CheckRow key={c.id} c={c} />) : NAMES.map((n) => <li key={n} className="chk wait"><i className="blank" /><span><b>{n}</b><small>Checking</small></span></li>)}
    </ul>
  );
}
/** "All 5 checks passed", with a dot that beats, and how long ago we asked. */
export function Verdict() {
  const { facts, got, failed } = useSecurity(), [now, setNow] = useState(0);
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 5_000); return () => clearInterval(t); }, [got]);
  if (!facts) return <p className="sumup"><i className={`beatdot ${failed ? "quiet" : ""}`} />{failed ? "No answer" : "Checking now"}</p>;
  const o = overall(checks(facts)), ago = Math.max(0, (now - got) / 1000);
  return <p className="sumup"><i className={`beatdot ${o.state}`} /><span role="status">{o.text}</span><small>{ago < 20 ? "just now" : `${brief(ago)} ago`}</small></p>;
}
