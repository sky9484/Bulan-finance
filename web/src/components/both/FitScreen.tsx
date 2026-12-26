"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { type Ask, askIn, beside, type Care, type Fit, fitFor, type Leave, RULES_OF_FIT, SPANS, whyNot } from "@/lib/fit";
import { day, fmtAmount, fmtPct } from "@/lib/format";
import { usePrefs } from "@/lib/prefs";
import { useFunds } from "@/lib/useFunds";
import { useRates } from "@/lib/useRates";
import { Icon } from "../icons";
import { Iso } from "../Marks";
import { AmountField, Choice, Msg, Skel, StatusTag } from "../ui";

const cash = (n: number) => `${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDT`;
const Go = ({ to, className = "btn" }: { to: Fit["link"]; className?: string }) => (to.out || /^https/.test(to.href) ? <a className={className} href={to.href} target="_blank" rel="noopener noreferrer">{to.label}<Icon name="Out" /></a> : <Link className={className} href={to.href}>{to.label}</Link>);

/** Four answers in, one sum out. The rules are the same for everybody, and they're on the page. */
export function FitScreen() {
  const prefs = usePrefs(), { facts, bills, loading, isError } = useRates(), { funds } = useFunds();
  const [input, setInput] = useState("5000"), [days, setDays] = useState<string>("365"), [picked, setSide] = useState<Ask["side"] | null>(null), [leave, setLeave] = useState<Leave>("any"), [care, setCare] = useState<Care>("steady");
  const side = picked ?? (prefs.side === "shariah" ? "shariah" : "conv"), amount = Number(input.replace(/,/g, "")) || 0, ask: Ask = { amount, days: Number(days), side, leave, care }, a = fitFor(ask, facts, bills), plain = beside(ask, bills), span = (SPANS.find(([d]) => d === days)?.[1] ?? `${days} days`).toLowerCase();
  // The assistant links here with the same four answers after the #, so the page shows the sum it just talked about.
  useEffect(() => {
    const take = () => { const x = askIn(location.hash); if (x) { setInput(String(x.amount)); setDays(String(x.days)); setSide(x.side); setLeave(x.leave); setCare(x.care); } };
    take(); addEventListener("hashchange", take);
    return () => removeEventListener("hashchange", take);
  }, []);
  const fund = funds.find((f) => f.key === "shariah-income"), best = a.best, shows = side === "conv" && amount > 0 && !loading;
  return (
    <div className="gap">
      {isError && <Msg kind="err">The live rates aren’t answering right now. We’ll keep trying.</Msg>}
      <div className="g2 pairup">
        <section className="panel gap s" data-form data-guide="fit-form">
          <h2>Tell Bulan four things</h2>
          <AmountField id="fit-amt" label="How much" unit="USDT" value={input} onChange={setInput} />
          <div className="field"><span aria-hidden="true">For how long</span><Choice label="For how long" value={days} onChange={setDays} options={SPANS.some(([d]) => d === days) ? SPANS : [[days, `${days} days`] as const, ...SPANS]} /></div>
          <div className="field"><span aria-hidden="true">Which side</span><Choice label="Which side" value={side} onChange={setSide} options={[["conv", "Conventional"], ["shariah", "Shariah"]] as const} /></div>
          {side === "conv" && <>
            <div className="field"><span aria-hidden="true">Could you need it sooner?</span><Choice label="Could you need it sooner?" value={leave} onChange={setLeave} options={[["any", "Any day"], ["end", "It can wait"]] as const} /></div>
            <div className="field"><span aria-hidden="true">What matters more</span><Choice label="What matters more" value={care} onChange={setCare} options={[["steady", "Keep it steady"], ["more", "More, with risk"]] as const} /></div>
          </>}
          <p className="note">Nothing you type here leaves this page.</p>
        </section>
        <div className="gap">
          <div className="cert pcert" data-guide="fit-best" aria-live="polite"><div className="in">
            {side === "shariah" ? (
              <>
                <div className="fithead"><Iso name="shariah" size={92} /><div><small>The one on the Shariah side</small><h2 className="d">Shariah Income Fund</h2></div></div>
                <dl className="rowx"><div><dt>One unit costs</dt><dd className="num">{fund?.nav ? `${fmtAmount(fund.nav, 18, 4)} USDT` : <Skel />}</dd></div><div><dt>What it will add</dt><dd>Nobody knows</dd></div></dl>
                <p>A fund doesn’t pay a set rate, so there’s no honest sum to make. You gain when its unit price rises, and lose when it falls.</p>
                <p className="tags"><StatusTag s="Testnet" /></p><Link className="btn" href="/app/funds/shariah-income">Open the fund</Link>
              </>
            ) : loading ? <><Skel w={220} /><Skel w={160} /></> : !(amount > 0) ? <h2 className="d">Type an amount first</h2> : !best ? (
              <><h2 className="d">Nothing fits all four</h2><p>{isError ? "The rates aren’t in yet." : "Change one of your answers, and the sums run again."}</p></>
            ) : (
              <>
                <div className="fithead"><Iso name="fit" size={92} /><div><small>Closest to what you said</small><h2 className="d">{best.name}</h2></div></div>
                <dl className="rowx"><div><dt>Would add in {span}</dt><dd className="num big">{cash(best.earns)}</dd></div><div><dt>Rate a year</dt><dd className="num">{fmtPct(best.rate)}</dd></div></dl>
                <ul className="whyfits">{best.why.map((w) => <li key={w}><Icon name="Seal" />{w}</li>)}</ul>
                <p className="fitrisk"><b>What could go wrong</b>{best.wrong}</p>
                {best.until && <p className="note">Its rate ends on {day(best.until)}. After that, this sum counts {a.after === null ? "nothing" : `the Stablecoin Vault’s ${fmtPct(a.after)}`}, until you choose again.</p>}
                {best.id === "vault-USDC" && <p className="note">This one takes USDC. If you hold USDT, <Link href="/app/swap">swap it</Link> first.</p>}
                <Go to={best.link} />
              </>
            )}
          </div></div>
        </div>
      </div>
      <div className="g2">
        <div className="gap">
          {shows && (
            <section className="panel gap s" data-guide="fit-others">
              <h2>And the others</h2>
              {a.others.length ? a.others.map((x) => <div className="fitrow" key={x.id}><div><b>{x.name}</b><p className="note">{fmtPct(x.rate)} a year. {whyNot(x, best)}</p></div><span className="num">+{cash(x.earns)}</span></div>) : <p>There’s no other place that we can put a figure on right now.</p>}
            </section>
          )}
          <section className="panel gap s">
            <h2>How Bulan decides</h2>
            <ol className="does">{RULES_OF_FIT.map((r) => <li key={r}><p>{r}</p></li>)}</ol>
            <p className="note">Live rates from DefiLlama, Pendle and Venus. Nobody can pay to be first.</p>
          </section>
        </div>
        <div className="gap">
          {shows && (
            <section className="panel gap s" data-guide="fit-gated">
              <h2>If their manager says yes</h2>
              <p>These hold US government bills. Each manager decides who may buy, and checks you first.</p>
              {a.gated.length ? a.gated.map((x) => <div className="fitrow" key={x.id}><div><b>{x.name}</b><p className="note">{fmtPct(x.rate)} a year. {x.gate}.</p></div><span className="num">+{cash(x.earns)}</span></div>) : <><Skel w={200} /><Skel w={160} /></>}
              {plain && <p className="note">The middle of them pays {fmtPct(plain.rate)}, or +{cash(plain.earns)} in {span}.</p>}
              <Link className="btn line sm" href="/app/markets#treasuries">Compare them</Link>
            </section>
          )}
          <Msg icon={<Icon name="Info" />}>This is a sum, not advice. We aren’t a licensed adviser. Rates move every day, and a sum can’t know your debts, your job or your family.</Msg>
        </div>
      </div>
    </div>
  );
}
