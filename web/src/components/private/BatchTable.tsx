"use client";
import Link from "next/link";
import { deployment, type FundDeployment } from "@/lib/deployment";
import { usePrivate } from "@/lib/private";
import type { PrivateFund } from "@/lib/sealed";
import { useDesk } from "@/lib/useDesk";
import { money } from "./parts";

/** What a manager may see of private orders: how many people, and one total. Never who asked for what. */
export function BatchTable() {
  const side = usePrivate(), funds = deployment.funds.filter((f) => side?.funds[f.key]);
  if (!side || !funds.length) return null;
  return (
    <section className="panel">
      <h2>Private batches</h2>
      <table className="stack"><thead><tr><th>Fund</th><th>Direction</th><th>In this batch</th><th>State</th><th>Last total opened</th></tr></thead>
        <tbody>{funds.flatMap((f) => (["buy", "exit"] as const).map((way) => <Row key={f.key + way} f={f} desk={side.funds[f.key]} way={way} />))}</tbody></table>
      <p className="note">You see one total per batch. No single order ever opens.</p>
    </section>
  );
}
function Row({ f, desk, way }: { f: FundDeployment; desk: PrivateFund; way: "buy" | "exit" }) {
  const d = useDesk(desk[way]), last = d.past.find((b) => b.total > 0n), held = d.past[0]?.state === "closing";
  return <tr><th scope="row"><Link href={`/app/funds/${f.key}`}>{f.name}</Link></th><td data-l="Direction">{way === "buy" ? "Buying" : "Leaving"}</td><td data-l="In this batch" className="num">{d.now ? `${d.now.wallets} of ${d.minOrders ?? 3}` : "—"}</td><td data-l="State">{!d.now ? "—" : held ? "Finishing the last one" : d.now.wallets ? "Taking orders" : "Empty"}</td><td data-l="Last total opened" className="num">{last ? `${money(last.total)} ${way === "buy" ? "USDT" : "units"}` : "—"}</td></tr>;
}
