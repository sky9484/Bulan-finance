"use client";
import Link from "next/link";
import { useState } from "react";
import { Art } from "@/lib/art";
import { Icon } from "../icons";
import { AmountField, Bar, Drawing, Kv, Rosette } from "../ui";

/** A demonstration on the page: sample prices, nothing encrypted and nothing sent. Amounts are whole cents. */
const PICKS = [
  { id: "shariah-income", name: "Shariah Income Fund", kind: "Shariah. Income fund", petals: 18, price: 10240, unit: "units", href: "/app/funds/shariah-income" },
  { id: "money-market", name: "Money Market Fund", kind: "Conventional. Money market", petals: 12, price: 10000, unit: "units", href: "/app/funds/money-market" },
  { id: "vault", name: "Stablecoin Vault", kind: "Conventional. Lends USDT on Venus", petals: 10, price: 10050, unit: "shares", href: "/app/vault" },
] as const;
const cents = (t: string) => {
  const m = t.replace(/[,\s]/g, "").match(/^(\d{1,9})(?:\.(\d{0,2})\d*)?$/);
  return m ? Number(m[1]) * 100 + Number((m[2] || "").padEnd(2, "0")) : 0;
};
const fmt = (c: number) => `${Math.floor(c / 100).toLocaleString("en-US")}.${String(c % 100).padStart(2, "0")}`;

export function TryOrder() {
  const [id, setId] = useState<string>("shariah-income");
  const [amount, setAmount] = useState("1000");
  const [state, setState] = useState<"open" | "sealing" | "sealed">("open");
  const p = PICKS.find((x) => x.id === id)!;
  const c = cents(amount), ok = c >= 10_000;
  const edit = (f: () => void) => { f(); setState("open"); };
  const seal = () => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return setState("sealed");
    setState("sealing");
    setTimeout(() => setState("sealed"), 1300);
  };
  return (
    <div className={`board${state === "sealing" ? " sealing" : ""}`}>
      <div className="bgrid">
        <div className="slab">
          <div className="sh"><h3>You see</h3><span>Only on your screen</span></div>
          <div className="picks" role="group" aria-label="Where the money goes">
            {PICKS.map((x) => (
              <button key={x.id} className="pick" aria-pressed={x.id === id} onClick={() => edit(() => setId(x.id))}><Rosette petals={x.petals} width={1} rings={5} /><span><b>{x.name}</b><small>{x.kind}</small></span></button>
            ))}
          </div>
          <AmountField id="try-amt" label="Amount" unit="USDT" value={amount} onChange={(v) => edit(() => setAmount(v))} />
          <div className="chips">{["500", "1000", "5000"].map((v) => <button key={v} aria-pressed={amount === v} onClick={() => edit(() => setAmount(v))}>{Number(v).toLocaleString("en-US")}</button>)}</div>
          <Kv rows={[["Your order", ok ? `${fmt(c)} USDT` : "At least 100 USDT"], [`${p.unit === "units" ? "Units" : "Shares"}, about`, ok ? fmt(Math.floor((c * 10_000) / p.price)) : "—"], ["Sample price", (p.price / 10_000).toFixed(4)]]} />
        </div>
        <figure className="hub"><Drawing svg={Art.sealer()} /><figcaption>{state === "sealed" ? "Sealed" : "Your browser seals it"}</figcaption></figure>
        <div className="slab sealcard">
          <div className="sh"><h3>The public sees</h3><span>On BNB Chain</span></div>
          <Kv rows={[["Went to", p.name], ["Order", <Bar key="o" w={118} />], [p.unit === "units" ? "Units" : "Shares", <Bar key="u" w={84} />], ["From wallet", "0x7a31…c9e4"], ["That day’s total", "Shown once a day"]]} />
          <p className="note">The wallet address is visible. The amount isn’t.</p>
        </div>
      </div>
      <div className="bfoot dark" role="status">
        {state === "sealed"
          ? <><p><b>Sealed.</b> Your order is one of today’s, and only the total will open.</p><Link className="btn" href={p.href}>See it in the app</Link></>
          : <><p><b>This is a demonstration.</b> Nothing is sent. Private orders come next on testnet.</p><button className="btn seal" onClick={seal} disabled={!ok || state === "sealing"}><Icon name="Lock" />Seal this order</button></>}
      </div>
    </div>
  );
}
