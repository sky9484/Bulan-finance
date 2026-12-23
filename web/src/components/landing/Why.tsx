import Link from "next/link";
import { WHY, WHY_CHECKED } from "@/lib/why";
import { Icon } from "../icons";

/** What Bulan is for, beside the two best known names. On a phone each row becomes a card with three lines. */
export const WhyTable = () => (
  <table className="whytable">
    <thead><tr><td />{WHY.cols.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
    <tbody>{WHY.rows.map(([what, ...v]) => <tr key={what}><th scope="row">{what}</th>{v.map((x, i) => <td key={i} data-l={WHY.cols[i]}>{x}</td>)}</tr>)}</tbody>
  </table>
);
export const Why = () => (
  <>
    <div className="head"><h2>Why Bulan?</h2><p>Pendle fixes rates. Aave lends. Bulan puts them beside real funds.</p></div>
    <div className="slab whyslab"><WhyTable /></div>
    <div className="whyfoot"><p className="note">From their public pages, {WHY_CHECKED}.</p><Link className="btn line" href="/questions"><Icon name="Info" />Read the questions</Link></div>
  </>
);
