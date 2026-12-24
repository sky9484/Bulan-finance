"use client";
import { useState } from "react";
import { AlertSwitches } from "@/components/Alerts";
import { AmountField, Choice, Kv, Skel } from "@/components/ui";
import { fmtPct, parseAmount } from "@/lib/format";
import { useVenusRates } from "@/lib/live";
import { VENUS_ASSETS, type VenusAsset } from "@/lib/venus";

const dollars = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function ToolsPage() {
  const [input, setInput] = useState("10000"), [loan, setLoan] = useState("1000"), [coin, setCoin] = useState<VenusAsset>("USDC");
  const rates = useVenusRates();
  const amount = parseAmount(input, 2);
  const year = (pct: number) => (amount ? `${dollars((Number(amount) / 100) * (pct / 100))} a year` : "—");
  const owed = Number(parseAmount(loan, 2) ?? 0n) / 100, cost = rates.data?.[coin].borrow;
  const say = (n: number | undefined) => (rates.isError ? "unavailable" : n === undefined ? <Skel /> : owed ? dollars(n) : "—");
  return (
    <div className="gap">
      <div className="g2">
        <div className="gap">
        <section className="panel gap s" data-guide="calc">
          <h2>Savings calculator</h2>
          <AmountField id="calc" label="Amount" unit="USD" value={input} onChange={setInput} />
          <Kv rows={VENUS_ASSETS.map((a): [string, React.ReactNode] => [`${a} at ${rates.data ? fmtPct(rates.data[a].supply) : "today’s rate"}`, rates.data ? year(rates.data[a].supply) : rates.isError ? "unavailable" : <Skel key={a} />])} />
          <p className="note">Uses Venus’s real rate today for the whole year. The real figure will differ. Funds aren’t here because their return isn’t fixed.</p>
        </section>
        <section className="panel gap s">
          <h2>Loan calculator</h2>
          <Choice label="Coin to borrow" value={coin} onChange={setCoin} options={VENUS_ASSETS.map((a) => [a, a] as const)} />
          <AmountField id="loan" label="Borrow" unit={coin} value={loan} onChange={setLoan} />
          <Kv rows={[[`Interest a month, at ${cost === undefined ? "today’s rate" : fmtPct(cost)}`, say(cost === undefined ? undefined : (owed * cost) / 1200)], ["Interest a year", say(cost === undefined ? undefined : (owed * cost) / 100)], ["To pay back after a year", say(cost === undefined ? undefined : owed * (1 + cost / 100))]]} />
          <p className="note">The rate moves every day, so the real cost will differ. If what backs the loan falls too far, Venus sells part of it.</p>
        </section>
        </div>
        <section className="panel" data-guide="alerts">
          <h2>Tell me when</h2>
          <AlertSwitches />
        </section>
      </div>
    </div>
  );
}
