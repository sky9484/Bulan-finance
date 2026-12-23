import { COMPARE } from "@/lib/explain";

export const Compare = () => (
  <table className="stack compare">
    <thead><tr><td />{COMPARE.cols.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
    <tbody>{COMPARE.rows.map(([what, ...v]) => <tr key={what}><th scope="row">{what}</th>{v.map((x, i) => <td key={i} data-l={COMPARE.cols[i]}>{x}</td>)}</tr>)}</tbody>
  </table>
);
