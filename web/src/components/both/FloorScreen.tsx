"use client";
import Link from "next/link";
import { useState } from "react";
import { floorOf, YEARS } from "@/lib/floor";
import { fmtPct } from "@/lib/format";
import { useTreasuries } from "@/lib/live";
import { billsRate } from "@/lib/treasuries";
import { sendFill } from "@/lib/fill";
import { Icon } from "../icons";
import { Iso } from "../Marks";
import { AmountField, Choice, Msg, Skel, StatusTag } from "../ui";

const cash = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const KEEP = [["100", "All of it"], ["95", "95%"], ["90", "90%"]] as const;
const ENDS: Record<string, string> = { "-100": "Bitcoin goes to nothing", "-50": "Bitcoin halves", "0": "Bitcoin stays where it is", "50": "Bitcoin rises by half", "100": "Bitcoin doubles" };

/** Most of it grows slowly until it's whole again. The rest may go up or down. */
export function FloorScreen() {
  const bills = useTreasuries(), rate = billsRate(bills.data?.pools), [input, setInput] = useState("10000"), [years, setYears] = useState("2"), [keep, setKeep] = useState<(typeof KEEP)[number][0]>("100");
  const amount = Number(input.replace(/,/g, "")) || 0, f = rate === null ? null : floorOf(amount, Number(years), rate, Number(keep)), part = f && amount ? (f.slow / amount) * 100 : 0, by = new Date(Date.now() + Number(years) * 365 * 864e5).getFullYear();
  return (
    <div className="gap">
      <div className="g2 pairup">
        <section className="panel gap s" data-form data-guide="floor-form">
          <h2>Put a floor under it</h2>
          <p>Lose the bold part completely, and the slow part has still brought you back.</p>
          <AmountField id="floor-amt" label="How much" unit="USDT" value={input} onChange={setInput} />
          <div className="field"><span aria-hidden="true">Be back at the floor in</span><Choice label="Be back at the floor in" value={years} onChange={setYears} options={YEARS.map((y) => [String(y), `${y} ${y === 1 ? "year" : "years"}`] as const)} /></div>
          <div className="field"><span aria-hidden="true">Your floor</span><Choice label="Your floor" value={keep} onChange={setKeep} options={KEEP} /></div>
          <p className="note">The slow part counts on {rate === null ? "today’s rate" : fmtPct(rate)} a year. That’s what funds of short US government bills pay today.</p>
        </section>
        <div className="cert pcert" data-guide="floor-plan" aria-live="polite"><div className="in">
          <div className="fithead"><Iso name="floor" size={104} /><div><small>Your floor in {by}</small><h2 className="d num">{bills.isLoading ? <Skel w={140} /> : f ? `${f.back.toLocaleString("en-US", { maximumFractionDigits: 0 })} USDT` : bills.isError || rate === null ? "No rate right now" : "Type an amount"}</h2></div></div>
          {f && <>
            <div className="floorbar" role="img" aria-label={`${Math.round(part)}% slow, ${100 - Math.round(part)}% bold`}><i style={{ width: `${part}%` }} /><i /></div>
            <dl className="rowx"><div><dt><span className="sidedot tradfi">Slow</span></dt><dd className="num">{cash(f.slow)}</dd><p className="note">A government-bill fund</p></div><div><dt><span className="sidedot defi">Bold</span></dt><dd className="num">{cash(f.bold)}</dd><p className="note">Bitcoin</p></div></dl>
          </>}
          <p className="tags"><StatusTag s="Coming next" /></p>
        </div></div>
      </div>
      {f && <section className="panel gap s" data-guide="floor-ends">
        <h2>How it could end</h2>
        <table className="stack"><thead><tr><th scope="col">If in {by}</th><th scope="col">You’d have about</th><th scope="col">Against today</th></tr></thead>
          <tbody>{f.end.map((e) => <tr key={e.move}><th scope="row">{ENDS[e.move]}</th><td data-l="You’d have about" className="num"><b>{cash(e.total)}</b></td><td data-l="Against today" className="num">{Math.abs(e.total - amount) < 0.02 ? "The same" : `${e.total > amount ? "+" : "−"}${cash(Math.abs(e.total - amount))}`}</td></tr>)}</tbody></table>
        <p className="note">Bills could give all of it {fmtPct(rate!)} a year with nothing at risk in Bitcoin. A floor gives most of that up for a chance at more.</p>
      </section>}
      <div className="g2">
        <section className="panel gap s">
          <h2>Try both parts today</h2>
          <p>On testnet you do it in two steps, with test coins.</p>
          <ol className="does"><li><b>The slow part</b><p>Buy units of the <Link href="/app/funds/money-market" onClick={() => f && sendFill("/app/funds/money-market", { act: "buy", amount: String(f.slow) })}>Money Market Fund</Link>. It’s a demo, so its price isn’t the one in this sum.</p></li><li><b>The bold part</b><p>Put it in the <Link href="/app/vault?v=BTC">Bitcoin Vault</Link>.</p></li><li><b>One button for both</b><p>That comes with a licensed fund manager, because a fund with a floor needs one.</p></li></ol>
          <Msg icon={<Icon name="Info" />}>We never call this safe or fixed. Only a licensed manager may promise anything, and only in writing.</Msg>
        </section>
        <section className="panel gap s">
          <h2>It’s a plan, not a promise</h2>
          <ul className="does">{[["The rate can fall", "Bills are short, so the slow part’s rate changes. A lower one leaves you a little under the floor."], ["The fund can fail", "The floor is only as strong as whoever runs the slow part."], ["You must wait", "Take the slow part out early, and it hasn’t grown back yet."], ["Prices rise too", "The same amount in two years buys a little less."]].map(([b, x]) => <li key={b}><b>{b}</b><p>{x}</p></li>)}</ul>
        </section>
      </div>
    </div>
  );
}
