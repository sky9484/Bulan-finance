"use client";
import { SHORT } from "@/lib/brand";
import Link from "next/link";
import { useState } from "react";
import { useReadContracts } from "wagmi";
import { LiveStrip } from "@/components/LiveStrip";
import { Iso } from "@/components/Marks";
import { Choice, Kv, Mine, Msg, Skel, StatusTag, Tag, Value } from "@/components/ui";
import { erc20Abi } from "@/lib/abi";
import { deployment, isDeployed } from "@/lib/deployment";
import { fmtAmount, fmtPct } from "@/lib/format";
import { useVenusRates } from "@/lib/live";
import { usePrefs } from "@/lib/prefs";
import { fundMeta, SHELF, type Shelf } from "@/lib/products";
import { useFunds } from "@/lib/useFunds";
import { useVault } from "@/lib/useVault";
import { Compare } from "@/components/Compare";
import { VENUS_ASSETS } from "@/lib/venus";

const SHOW = [["all", "Everything"], ["conv", "Conventional"], ["shariah", "Shariah"]] as const;

export default function MarketsPage() {
  const prefs = usePrefs();
  const [picked, setShow] = useState<"all" | Shelf | null>(null);
  const show = picked ?? prefs.side;
  const { funds, isError } = useFunds();
  const rates = useVenusRates();
  const vault = useVault();
  const supply = useReadContracts({ contracts: deployment.funds.map((f) => ({ address: f.share, abi: erc20Abi, functionName: "totalSupply" }) as const), query: { enabled: isDeployed } });
  return (
    <div className="gap">
      <LiveStrip />
      <Choice label="Show" value={show} onChange={setShow} options={SHOW} />
      {isError && <Msg kind="err">Couldn’t read the funds from BNB Chain. We’ll keep trying.</Msg>}
      {(["conv", "shariah"] as const).filter((x) => show === "all" || show === x).map((shelf) => (
        <section key={shelf}>
          <h2 className="h28">{SHELF[shelf]}</h2>
          <div className="g3 fit" data-guide="funds">
            {shelf === "conv" && (
              <Link className="cert fund" href="/app/vault" data-side="defi"><div className="in">
                <Iso name="vault" size={92} />
                <span className="d h25">Stablecoin Vault</span><span className="note">One share that grows with interest.</span>
                <span className="tags"><StatusTag s="Testnet" /><Tag>No fee</Tag></span>
                <Kv rows={[["Venus pays today", <Value key="v" v={rates.data?.USDT.supply} loading={rates.isLoading}>{fmtPct(rates.data?.USDT.supply)} a year</Value>], ["Adding interest", <Value key="q" v={vault.quiet} loading={!vault.isError}>{vault.quiet ? "Not right now" : "Yes"}</Value>], ["In the vault", vault.total !== undefined ? `$${fmtAmount(vault.total, 18, 0)}` : "—"], ["Yours", vault.position !== undefined ? <Mine key="m">${fmtAmount(vault.position)}</Mine> : "—"]]} />
              </div></Link>
            )}
            {deployment.funds.map((f, i) => ({ f, i, m: fundMeta(f.key) })).filter((x) => x.m.shelf === shelf).map(({ f, i, m }) => {
              const s = funds.find((x) => x.key === f.key);
              const total = supply.data?.[i]?.result;
              return (
                <Link key={f.key} className="cert fund" href={`/app/funds/${f.key}`}><div className="in">
                  <Iso name={m.emblem} size={92} />
                  <span className="d h25">{f.name}</span><span className="note">{f.market}. Licensed fund manager.</span>
                  <span className="tags"><StatusTag s="Testnet" /><Tag kind={m.shelf}>{m.kind}</Tag></span>
                  <Kv rows={[["Unit price", s?.nav ? fmtAmount(s.nav, 18, 4) : <Skel key="n" />], ["Fund total", total !== undefined && s?.nav ? `$${fmtAmount((total * s.nav) / 10n ** 18n, 18, 0)}` : "—"], ["Buying", s?.nav === undefined ? "—" : s.stale ? "Paused, price too old" : "Open"], ["Yours", s?.units !== undefined ? <Mine key="m">{fmtAmount(s.units, 18, 2)} units</Mine> : "—"]]} />
                </div></Link>
              );
            })}
            {shelf === "shariah" && (
              <div className="cert fund"><div className="in">
                <Iso name="shariah" size={92} />
                <span className="d h25">Shariah Cash Vault</span><span className="note">Needs a licensed manager.</span>
                <span className="tags"><StatusTag s="Planned" /></span>
                <Kv rows={[["It would hold", "Shariah money market units"], ["You’d earn", "Fund profit, not interest"], ["Opens", "Once a manager and its adviser agree"], ["Buying", "Not open"]]} />
              </div></div>
            )}
          </div>
        </section>
      ))}
      <p className="note">A fund sits under Shariah only when its licensed manager and Shariah adviser say so. {SHORT} doesn’t decide. On testnet the funds and their prices are demos.</p>
      <section className="panel" data-guide="fits"><h2>Which one fits?</h2><Compare /></section>
      {show !== "shariah" && (
        <section className="panel" data-side="defi">
          <h2>Lend and borrow in public</h2>
          <table className="stack"><thead><tr><th>Token</th><th>You earn</th><th>You pay to borrow</th><th /></tr></thead>
            <tbody>{VENUS_ASSETS.map((a) => <tr key={a}><th scope="row">{a} on Venus</th><td data-l="You earn" className="num"><Value v={rates.data?.[a].supply} loading={rates.isLoading}>{fmtPct(rates.data?.[a].supply)} a year</Value></td><td data-l="You pay to borrow" className="num"><Value v={rates.data?.[a].borrow} loading={rates.isLoading}>{fmtPct(rates.data?.[a].borrow)} a year</Value></td><td><Link className="btn line sm" href="/app/lend">Save</Link> <Link className="btn line sm" href="/app/lend?do=borrow">Borrow</Link></td></tr>)}</tbody></table>
          <p className="note">Real Venus rates on BNB Chain mainnet, variable. This is interest. In our assessment it isn’t Shariah compliant.</p>
        </section>
      )}
      <section className="panel"><div className="sh"><h2>Bitcoin ETF</h2><StatusTag s="Planned" /></div><p>One unit would follow a fund that holds real bitcoin, run by a licensed manager. It needs an agreement with that manager first. Bitcoin’s price can fall a long way.</p></section>
      <section className="panel"><div className="sh"><h2>Tokenized stocks</h2><StatusTag s="Live prices" /></div><p>See what $5 or $10 would buy. Prices come from an oracle on BNB Chain, checked against a second source. Orders open with a licensed partner.</p><p><Link className="btn line sm" href="/app/stocks">See the prices</Link></p></section>
      <p className="note">Do you run a licensed fund? The <Link href="/app/manager">Manager desk</Link> is where you’d close the day and post the price.</p>
    </div>
  );
}
