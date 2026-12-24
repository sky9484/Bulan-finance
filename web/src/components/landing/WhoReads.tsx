"use client";
import { useState } from "react";
import { Bar, Choice } from "../ui";

const COLS = [["you", "You"], ["manager", "Manager and auditor"], ["chosen", "Someone you choose"], ["public", "Public"]] as const;
const ALLOW = "If you allow it", OWN = "Own fund only";
const READ: [string, string, string, string, string][] = [
  ["Your order amount", "Yes", OWN, ALLOW, "No"],
  ["Units you hold", "Yes", OWN, ALLOW, "No"],
  ["Your sealed USDT", "Yes", "No", ALLOW, "No"],
  ["“Holds at least 1,000”", "Yes", OWN, "Only who you name", "No"],
  ["The fund’s total and price", "Yes", "Yes", "Yes", "Yes"],
  ["That you placed an order", "Yes", "Yes", "Yes", "Yes"],
  ["Money as you seal or unseal it", "Yes", "Yes", "Yes", "Yes"],
  ["Vault, savings, loans and swaps", "Yes", "Yes", "Yes", "Yes"],
];

/** One table on a computer. On a phone, pick who's looking and read a single column. */
export function WhoReads() {
  const [who, setWho] = useState<(typeof COLS)[number][0]>("public");
  return (
    <div className="slab reads" data-who={who}>
      <div className="flip"><p>Who’s looking?</p><Choice label="Who’s looking?" value={who} onChange={setWho} options={COLS} /></div>
      <table>
        <thead><tr><th scope="col"><span className="sr">What</span></th>{COLS.map(([k, t]) => <th key={k} scope="col" data-c={k}>{t}</th>)}</tr></thead>
        <tbody>{READ.map(([what, ...v]) => <tr key={what}><th scope="row">{what}</th>{v.map((x, i) => <td key={i} data-c={COLS[i][0]}><span className={x === "No" ? "no" : "yes"}>{x === "No" ? <><Bar w={46} label="Hidden" /> No</> : x}</span></td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}
