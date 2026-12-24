"use client";
import { useReadContracts } from "wagmi";
import { ComingNext } from "@/components/ComingNext";
import { BatchTable } from "@/components/private/BatchTable";
import { erc20Abi } from "@/lib/abi";
import { Art } from "@/lib/art";
import { deployment, isDeployed } from "@/lib/deployment";
import { ago, fmtAmount } from "@/lib/format";
import { useFunds } from "@/lib/useFunds";

export default function ManagerPage() {
  const { funds } = useFunds();
  const supply = useReadContracts({ contracts: deployment.funds.map((f) => ({ address: f.share, abi: erc20Abi, functionName: "totalSupply" }) as const), query: { enabled: isDeployed } });
  return (
    <ComingNext art={Art.step.batch()} lead="Close the day. Open only the total."
      does={[["One total a day", "Sealed orders are added up while still sealed. Only the sum opens."], ["One payment", "The day’s money goes to the trustee together."], ["Post the unit price", "Signed with the manager’s own key. Old, repeated or odd prices are refused."], ["Keep the register", "See the holders of your own fund, and nobody else’s."]]}>
      <section className="panel">
        <h2>What’s on chain today</h2>
        <table className="stack"><thead><tr><th>Fund</th><th>Unit price</th><th>Posted</th><th>Units issued</th><th>Orders</th></tr></thead>
          <tbody>{deployment.funds.map((f, i) => {
            const s = funds.find((x) => x.key === f.key);
            return <tr key={f.key}><th scope="row">{f.name}</th><td data-l="Unit price" className="num">{s?.nav ? fmtAmount(s.nav, 18, 4) : "—"}</td><td data-l="Posted">{s?.asOf ? ago(s.asOf) : "—"}</td><td data-l="Units issued" className="num">{fmtAmount(supply.data?.[i]?.result, 18, 2)}</td><td data-l="Orders">{s?.nav === undefined ? "—" : s.stale ? "Paused, price too old" : "Open"}</td></tr>;
          })}</tbody></table>
        <p className="note">Demo prices posted by our team.</p>
      </section>
      <BatchTable />
    </ComingNext>
  );
}
