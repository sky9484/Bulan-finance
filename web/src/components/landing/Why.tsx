"use client";
import Link from "next/link";
import { useState } from "react";
import { MOON_WORD, WHY, WHY_CHECKED, type Moon } from "@/lib/why";
import { Coin } from "../Coin";
import { Icon } from "../icons";
import { Iso } from "../Marks";
import { Choice } from "../ui";

const Phase = ({ m }: { m: Moon }) => <span className={`phase m-${m}`} role="img" aria-label={MOON_WORD[m]} />;

/** The plain version, used inside the app. On a phone each row becomes a card with three lines. */
export const WhyTable = () => (
  <table className="whytable">
    <thead><tr><td />{WHY.cols.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
    <tbody>{WHY.rows.map((r) => <tr key={r.what}><th scope="row">{r.what}</th>{r.cells.map(([, text], i) => <td key={i} data-l={WHY.cols[i]}>{text}</td>)}</tr>)}</tbody>
  </table>
);

/**
 * On the landing page Bulan stands between the two, because it takes one half from each. A phone has room for two columns, so
 * there you pick which one stands beside it. A computer shows all three and ignores the choice.
 */
const ORDER = [1, 0, 2] as const;
export function Why() {
  const [beside, setBeside] = useState<"1" | "2">("1");
  return (
  <>
    <div className="head"><h2>Why Bulan?</h2><p>Fintech apps are simple. Web3 protocols leave you in control. Bulan brings the two together.</p></div>
    <div className="whypick"><Choice label="Compare Bulan with" value={beside} onChange={setBeside} options={[["1", WHY.cols[1]], ["2", WHY.cols[2]]] as const} /></div>
    <div className="whyboard" data-beside={beside}>
      <div className="whyrise deep" aria-hidden="true" />
      <table>
        <thead><tr><td />
          {ORDER.map((i) => <th key={i} scope="col" className={i ? undefined : "us"}>{i === 0 ? <Coin size={62} /> : <Iso name={i === 1 ? "card" : "chain"} size={62} />}<span>{WHY.cols[i]}</span></th>)}
        </tr></thead>
        <tbody>{WHY.rows.map((r) => (
          <tr key={r.what}>
            <th scope="row"><div><Icon name={r.icon} />{r.what}</div></th>
            {ORDER.map((i) => <td key={i} data-col={i} className={i ? undefined : "us"}><div><Phase m={r.cells[i][0]} /><span>{r.cells[i][1]}</span></div></td>)}
          </tr>
        ))}</tbody>
      </table>
    </div>
    <div className="whyfoot">
      <p className="note key"><span><Phase m="full" />Yes</span><span><Phase m="half" />Partly</span><span><Phase m="new" />No</span><span>A general picture of each kind of app, {WHY_CHECKED}.</span></p>
      <Link className="btn line" href="/questions"><Icon name="Info" />Read the questions</Link>
    </div>
  </>
  );
}
