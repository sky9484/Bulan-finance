"use client";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Art } from "@/lib/art";
import { openAsk } from "@/lib/ask";
import { SHORT } from "@/lib/brand";
import { ago, fmtPct, fmtUsdCompact } from "@/lib/format";
import { useMultiply } from "@/lib/live";
import { usePrefs } from "@/lib/prefs";
import { breakEven, dropToSale, type Pair } from "@/lib/multiply";
import { loopApy } from "@/lib/venus";
import { Icon } from "./icons";
import { LoopPractice } from "./LoopPractice";
import { Iso } from "./Marks";
import { Flash } from "./motion";
import { Choice, Drawing, Kv, Msg, Skel, StatusTag } from "./ui";
import { InterestNote } from "./venusParts";

const PUT = 1000;
const money = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const signed = (n: number) => `${n < 0 ? "−" : ""}${fmtPct(Math.abs(n))}`;

function TryPair({ p }: { p: Pair }) {
  const [times, setTimes] = useState(Math.min(2, p.times));
  const rate = loopApy(times, p.earns, p.costs), year = (PUT * rate) / 100;
  const worse = times > 1 && rate < p.plain;
  return (
    <section className="panel gap s pick" aria-label={`Save ${p.save}, borrow ${p.borrow}`}>
      <div className="pickhead"><div><h2>{p.save} and {p.borrow}</h2><p>Save {p.save}, borrow {p.borrow}, on {p.where}</p></div><span className={`d num rateb ${rate < 0 ? "down" : ""}`}>{signed(rate)}<small>a year, after the loan</small></span></div>
      <div className="field">
        <label htmlFor="pairx">{times === 1 ? "No loan" : `${times.toFixed(1)} times your money`}</label>
        <input id="pairx" type="range" min={1} max={p.times} step={0.1} value={times} onChange={(e) => setTimes(Number(e.target.value))} aria-valuetext={`${times.toFixed(1)} times`} />
      </div>
      <div className="getback" aria-live="polite">
        <span>If today’s rates held for a year, ${money(PUT)} would {year < 0 ? "lose" : "earn"} about</span>
        <b className="d num">${money(Math.abs(year))}</b>
        <span className={worse ? "down" : ""}>With no loan, it would earn ${money((PUT * p.plain) / 100)}</span>
      </div>
      {worse && <Msg kind="warn" icon={<Icon name="Warning" />}><b>The loan costs more than it brings in.</b> You’d do better just holding {p.save}.</Msg>}
      <Kv rows={[
        [`${p.save} earns`, fmtPct(p.earns)],
        [`Borrowing ${p.borrow} costs`, fmtPct(p.costs)],
        times > 1 && ["You’d earn nothing if the loan cost", fmtPct(breakEven(p.earns, times))],
        times > 1 && [`${p.where} can sell if ${p.save} falls`, `${dropToSale(times, p.limit).toFixed(1)}%`],
        ["Left to borrow", fmtUsdCompact(p.room)],
      ]} />
      <button className="btn full" disabled>One-click Multiply opens on mainnet</button>
      <div className="twobtn"><a className="btn line sm" href={p.url} target="_blank" rel="noreferrer">{p.where}<Icon name="Out" /></a><button type="button" className="btn line sm" onClick={() => openAsk({ q: `How does Multiply work with ${p.save} and ${p.borrow}, and what could go wrong?` })}><Icon name="Ask" />Ask about it</button></div>
      <p className="note">Not counted: the cost of swapping {p.borrow} into {p.save}, and any rewards. Both rates change every day.</p>
    </section>
  );
}

function Pairs() {
  const { data, isError } = useMultiply();
  const [id, setId] = useState<string | null>(null);
  const pairs = data?.pairs ?? [];
  const picked = pairs.find((p) => p.id === id) ?? pairs[0];
  if (isError && !data) return <Msg kind="err">Venus and DefiLlama aren’t answering, so there’s nothing to show. We’ll keep trying.</Msg>;
  return (
    <div className="g2 yieldgrid">
      <section className="panel">
        <div className="sh"><h2>Pairs on BNB today</h2><StatusTag s="Live rates" /></div>
        <table className="stack markets">
          <thead><tr><th>Pair</th><th>Pays at most, a year</th><th>With no loan</th><th>Loan costs</th><th>Most times</th></tr></thead>
          <tbody>
            {pairs.map((p) => (
              <tr key={p.id} className={picked?.id === p.id ? "picked" : ""} onClick={() => setId(p.id)}>
                <th scope="row"><button type="button" className="rowpick" aria-pressed={picked?.id === p.id}>{p.save}/{p.borrow}<small>{p.where}</small></button></th>
                <td data-l="Pays at most, a year" className="num"><b className={p.result < p.plain ? "down" : "up"}><Flash value={p.result}>{signed(p.result)}</Flash></b>{p.result < p.plain && <small className="thin">Less than no loan</small>}</td>
                <td data-l="With no loan" className="num">{fmtPct(p.plain)}</td>
                <td data-l="Loan costs" className="num">{fmtPct(p.costs)}</td>
                <td data-l="Most times" className="num">{p.times.toFixed(1)}×</td>
              </tr>
            ))}
            {!data && [0, 1, 2, 3, 4].map((i) => <tr key={i}><th scope="row"><Skel w={130} /></th><td colSpan={4} /></tr>)}
          </tbody>
        </table>
        {!!data?.missing.length && <Msg kind="warn">{data.missing.join(" and ")} isn’t answering, so its pairs are missing.</Msg>}
        <p className="note">Real mainnet rates from Venus, Lista and DefiLlama{data ? `, read ${ago(Date.parse(data.fetchedAt) / 1000)}` : ""}. Many apps stop at the highest number. We show pairs that lose too. We stay under 90% of each lender’s limit, and never past five times.</p>
      </section>
      <div className="stay">{picked ? <TryPair key={picked.id} p={picked} /> : <section className="panel"><Skel w={200} /></section>}</div>
    </div>
  );
}

const NoLoan = () => (
  <div className="gap">
    <div className="g2 even">
      <section className="cert fund"><div className="in">
        <Iso name="shariah" size={92} /><span className="d h25">Grow without a loan</span><span className="note">Needs a licensed manager and its Shariah adviser.</span>
        <span className="tags"><StatusTag s="Planned" /></span>
        <ol className="does">
          <li><b>Your fund pays out</b><p>Say, from a Shariah money market fund or sukuk.</p></li>
          <li><b>It buys more units for you</b><p>By itself, each time the fund pays.</p></li>
          <li><b>The next payout is larger</b><p>You hold more units each time, so it adds up.</p></li>
        </ol>
      </div></section>
      <section className="panel gap s">
        <h2>Why it isn’t called Multiply</h2>
        <p>Multiply grows with a loan that charges interest. In our assessment, that isn’t Shariah compliant, so no loan pair is shown on this side.</p>
        <Kv rows={[["Borrows money", "No"], ["Can a lender sell your savings?", "No, there’s no lender"], ["Grows as fast as Multiply can", "No"], ["Can lose value", "Yes, if the fund’s price falls"]]} />
        <Msg icon={<Icon name="Info" />}>{SHORT} doesn’t decide what is Shariah compliant. This opens only after a licensed manager and its Shariah adviser approve it.</Msg>
      </section>
    </div>
  </div>
);

export function MultiplyScreen() {
  const prefs = usePrefs(), asked = useSearchParams().get("side");
  const [picked, setSide] = useState<"conv" | "shariah" | null>(asked === "shariah" || asked === "conv" ? asked : null);
  const side = picked ?? (prefs.side === "shariah" ? "shariah" : "conv");
  return (
    <div className="gap">
      <Choice label="Side" value={side} onChange={setSide} options={[["conv", "Conventional"], ["shariah", "Shariah"]] as const} />
      {side === "shariah" ? <NoLoan /> : (
        <>
          <Pairs />
          <LoopPractice />
          <div className="g2 even">
            <section className="panel gap s">
              <div className="sh"><h2>One click, then it runs itself</h2><StatusTag s="Coming next" /></div>
              <ol className="does">
                <li><b>One signature</b><p>Today you sign every step. Our own contract would do them all at once.</p></li>
                <li><b>Interest goes back to work</b><p>What you earn is saved again for you.</p></li>
                <li><b>A stop you choose</b><p>It closes the loan before the lender can sell your savings.</p></li>
              </ol>
              <p className="note">It needs a new contract, and an outside audit before real money goes in.</p>
            </section>
            <div className="gap"><InterestNote /><Drawing svg={Art.icon.loop()} /></div>
          </div>
        </>
      )}
    </div>
  );
}
