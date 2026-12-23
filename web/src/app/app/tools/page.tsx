"use client";
import { useState } from "react";
import { PageHead } from "@/components/PageHead";
import { AmountField, Kv, Skel, StatusTag } from "@/components/ui";
import { fmtPct, parseAmount } from "@/lib/format";
import { useVenusRates } from "@/lib/live";
import { VENUS_ASSETS } from "@/lib/venus";

export default function ToolsPage() {
  const [input, setInput] = useState("10000");
  const rates = useVenusRates();
  const amount = parseAmount(input, 2);
  const year = (pct: number) => (amount ? `$${((Number(amount) / 100) * (pct / 100)).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} a year` : "—");
  return (
    <div className="gap">
      <PageHead title="Tools" />
      <div className="g2">
        <section className="panel gap s">
          <h2>Savings calculator</h2>
          <AmountField id="calc" label="Amount" unit="USD" value={input} onChange={setInput} />
          <Kv rows={VENUS_ASSETS.map((a): [string, React.ReactNode] => [`${a} at ${rates.data ? fmtPct(rates.data[a].supply) : "today’s rate"}`, rates.data ? year(rates.data[a].supply) : rates.isError ? "unavailable" : <Skel key={a} />])} />
          <p className="note">Uses Venus’s real rate today for the whole year. The real figure will differ. Funds aren’t here because their return isn’t fixed.</p>
        </section>
        <section className="panel gap s">
          <div className="sh"><h2>Alerts</h2><StatusTag s="Coming next" /></div>
          <ul className="does"><li><b>My order became units</b></li><li><b>A fund I hold posts a new price</b></li><li><b>My loan passes 70% of its limit</b></li><li><b>The Save rate changes by half a point</b></li></ul>
          <p className="note">In the app first, then on Telegram.</p>
        </section>
      </div>
    </div>
  );
}
