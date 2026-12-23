"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { deployment } from "@/lib/deployment";
import { fmtAmount, fmtPct } from "@/lib/format";
import { useVenusRates } from "@/lib/live";
import { fundMeta, SHELF } from "@/lib/products";
import { useFunds } from "@/lib/useFunds";
import { useVault } from "@/lib/useVault";
import { Skel, Value } from "../ui";

const STABLE = [
  ["Save USDT", "Lend on Venus from your wallet", "USDT", "/app/save"],
  ["Save USDC", "Lend on Venus from your wallet", "USDC", "/app/save"],
] as const;
const FLOW = ["Deposit signed in your wallet", "Units sent to your wallet", "Receipt written on BNB Chain"];

/** A working miniature of the app: fund prices from the testnet, lending rates from mainnet. Every row opens its page. */
export function HeroCard() {
  const rates = useVenusRates();
  const { funds } = useFunds();
  const vault = useVault();
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return setStep(3);
    const t = setInterval(() => setStep((s) => (s + 1) % 4), 1400);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="o-card">
      <div className="o-cardhead"><span className="eyebrow grey">Splashz Treasury</span><span className="chainpill"><i />BNB Chain testnet</span></div>
      <div className="o-cardcols">
        <div>
          <h2 className="eyebrow grey">Funds and bonds. Unit price</h2>
          {deployment.funds.map((f) => {
            const s = funds.find((x) => x.key === f.key);
            return <Link key={f.key} className="o-row" href={`/app/funds/${f.key}`}><span><b>{f.name}</b><small>{f.market}. {SHELF[fundMeta(f.key).shelf]}</small></span><span className="num">{s?.nav ? fmtAmount(s.nav, 18, 4) : <Skel w={56} />}</span></Link>;
          })}
          <p className="note">Demo prices. A contract checks each one before any order.</p>
        </div>
        <div>
          <h2 className="eyebrow grey">Stablecoins. Rate a year</h2>
          <Link className="o-row" href="/app/vault"><span><b>Stablecoin Vault</b><small>One share, no fee</small></span><span className="num"><Value v={vault.quiet} loading={!vault.isError}>{vault.quiet ? "Paused" : fmtPct(vault.rate)}</Value></span></Link>
          {STABLE.map(([name, text, asset, href]) => (
            <Link key={name} className="o-row" href={href}><span><b>{name}</b><small>{text}</small></span><span className="num"><Value v={rates.data?.[asset].supply} loading={rates.isLoading}>{fmtPct(rates.data?.[asset].supply)}</Value></span></Link>
          ))}
          <p className="note">{vault.quiet ? "The test vault isn’t adding interest right now. " : ""}Save shows what Venus pays on mainnet today.</p>
        </div>
      </div>
      <ol className="o-flow3">{FLOW.map((t, i) => <li key={t} className={step > i ? "done" : ""}><i aria-hidden="true">{step > i && <svg width="10" height="10" viewBox="0 0 10 10"><path d="M2 5.2l2 2 4-4.4" fill="none" stroke="#fff" strokeWidth="1.6" /></svg>}</i>{t}</li>)}</ol>
    </div>
  );
}
