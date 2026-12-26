"use client";
import { SHORT } from "@/lib/brand";
import Link from "next/link";
import { Fragment, useState } from "react";
import { useReadContracts } from "wagmi";
import { LiveStrip } from "@/components/LiveStrip";
import { Icon } from "@/components/icons";
import { Iso } from "@/components/Marks";
import { Choice, Kv, Mine, Msg, Skel, StatusTag, Tag } from "@/components/ui";
import { erc20Abi } from "@/lib/abi";
import { deployment, isDeployed } from "@/lib/deployment";
import { fmtAmount } from "@/lib/format";
import { usePrefs } from "@/lib/prefs";
import { fundMeta, RUN_BY, SHELF, type Shelf } from "@/lib/products";
import { useFunds } from "@/lib/useFunds";
import { Compare } from "@/components/Compare";
import { TreasuryShelf } from "@/components/TreasuryShelf";

const SHOW = [["all", "Everything"], ["conv", "Conventional"], ["shariah", "Shariah"]] as const;

export default function MarketsPage() {
  const prefs = usePrefs();
  const [picked, setShow] = useState<"all" | Shelf | null>(null);
  const show = picked ?? prefs.side;
  const { funds, isError } = useFunds();
  const supply = useReadContracts({ contracts: deployment.funds.map((f) => ({ address: f.share, abi: erc20Abi, functionName: "totalSupply" }) as const), query: { enabled: isDeployed } });
  return (
    <div className="gap">
      <LiveStrip />
      <Choice label="Show" value={show} onChange={setShow} options={SHOW} />
      {isError && <Msg kind="err">Couldn’t read the funds from BNB Chain. We’ll keep trying.</Msg>}
      {(["conv", "shariah"] as const).filter((x) => show === "all" || show === x).map((shelf) => (
        <Fragment key={shelf}><section>
          <h2 className="h28">{SHELF[shelf]}</h2>
          <div className="g3 fit" data-guide="funds">
            {deployment.funds.map((f, i) => ({ f, i, m: fundMeta(f.key) })).filter((x) => x.m.shelf === shelf).map(({ f, i, m }) => {
              const s = funds.find((x) => x.key === f.key);
              const total = supply.data?.[i]?.result;
              return (
                <Link key={f.key} className="cert fund" href={`/app/funds/${f.key}`}><div className="in">
                  <Iso name={m.emblem} size={92} />
                  <span className="d h25">{f.name}</span><span className="note">{m.later ? "You can try it on testnet. Real money waits for a licensed manager." : `${f.market}. ${RUN_BY}.`}</span>
                  <span className="tags"><StatusTag s="Testnet" /><Tag kind={m.shelf}>{m.kind}</Tag>{m.later && <Tag kind="next">Preview</Tag>}</span>
                  <Kv rows={[["Unit price", s?.nav ? fmtAmount(s.nav, 18, 4) : <Skel key="n" />], ["Fund total", total !== undefined && s?.nav ? `$${fmtAmount((total * s.nav) / 10n ** 18n, 18, 0)}` : "—"], ["Buying", s?.nav === undefined ? "—" : s.stale ? "Paused, price too old" : m.later ? "Test money only" : "Open"], ["Yours", s?.units !== undefined ? <Mine key="m">{fmtAmount(s.units, 18, 2)} units</Mine> : "—"]]} />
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
        {shelf === "conv" && <TreasuryShelf />}</Fragment>
      ))}
      <p className="note">A fund sits under Shariah only when its licensed manager and Shariah adviser say so. {SHORT} doesn’t decide. On testnet the funds and their prices are demos.</p>
      <Link className="panel lift doorway" href="/app/both/fit"><span className="ico"><Icon name="Tune" /></span><span><b>Not sure which one fits?</b><small>Say how much and for how long. Bulan does the sums on today’s rates.</small></span><Icon name="Next" /></Link>
      <section className="panel" data-guide="fits"><h2>Which one fits?</h2><Compare /></section>
      <div className="g2 even">
        <section className="panel gap s"><div className="sh"><h2>Bitcoin fund</h2><StatusTag s="Planned" /></div>
          <p>For people who hold bitcoin and want it to earn. A licensed manager would run it. We’re talking to one, and nothing is agreed yet.</p>
          <Kv rows={[["Target", "6% a year, not confirmed"], ["Your bitcoin stays in for", "1 year"], ["Opens", "Once the terms are in writing"]]} />
          <p className="note">First we need to know who pays if it earns less, which coin it pays in, and what leaving early costs. A target isn’t a promise, and bitcoin’s price can fall a long way.</p></section>
        <section className="panel gap s"><div className="sh"><h2>More funds we’d like here</h2><StatusTag s="Planned" /></div>
          <p>Each one needs a licensed manager, and a trustee who holds the money.</p>
          <Kv rows={[["Bitcoin ETF", "Follows bitcoin, with no wallet to look after"], ["USDC fund", "Dollars in, dollars out"], ["Ethereum and Solana funds", "Follow those coins"], ["Shariah funds", "A ringgit one first, with its own adviser"]]} /></section>
      </div>
      <section className="panel"><div className="sh"><h2>Tokenized stocks</h2><StatusTag s="Live prices" /></div><p>See what $5 or $10 would buy. Prices come from an oracle on BNB Chain, checked against a second source. Orders open with a licensed partner.</p><p><Link className="btn line sm" href="/app/stocks">See the prices</Link></p></section>
      {show !== "shariah" && (
        <section>
          <h2 className="h28">Looking for interest instead?</h2>
          <div className="g2">
            <Link className="panel lift doorway" href="/app/vault" data-side="defi"><span className="ico"><Icon name="Vault" /></span><span><b>Vaults</b><small>One share that grows with interest. No unit price to follow.</small></span><Icon name="Out" /></Link>
            <Link className="panel lift doorway" href="/app/lend" data-side="defi"><span className="ico"><Icon name="Save" /></span><span><b>Lend and borrow</b><small>Lend a coin yourself, or borrow against it.</small></span><Icon name="Out" /></Link>
          </div>
        </section>
      )}
      <p className="note">Do you run a licensed fund? The <Link href="/app/manager">Manager desk</Link> is where you’d close the day and post the price.</p>
    </div>
  );
}
