"use client";
import Link from "next/link";
import { useState } from "react";
import { explorer } from "@/lib/deployment";
import { shortAddr } from "@/lib/format";
import { usePools } from "@/lib/live";
import { pairsOf, twinOf } from "@/lib/pairs";
import { type Coin3, COINS3, FEES, pairName, pairOf, sameValue } from "@/lib/pool3";
import { fmtPrice, readPrice } from "@/lib/range";
import { useCoin3, useFeeLevels } from "@/lib/usePool3";
import { CoinDot } from "./CoinDot";
import { Icon } from "./icons";
import { PairView, useRealPrice } from "./PairScreen";
import { Msg, Skel } from "./ui";

/** Where people ask us to add a coin to the list. It opens a form on GitHub, and they press the last button there. */
const askToList = (c: Coin3) => `https://github.com/sky9484/splashz_treasury/issues/new?title=${encodeURIComponent(`Please list ${c.sym}`)}&body=${encodeURIComponent(`Coin: ${c.sym}\nContract on BNB testnet: ${c.address}\n\nWhat it is, and who runs it:\n`)}`;

/** Any two coins, one of four fees, your own range. If nobody has this pool yet, you open it. */
export function CreatePool() {
  const [first, setFirst] = useState<Coin3 | null>(null), [second, setSecond] = useState<Coin3 | null>(null), [fee, setFee] = useState<number | null>(null), [typed, setTyped] = useState("");
  const levels = useFeeLevels(first, second), live = usePools(), both = first && second ? pairOf(first, second, 500) : null, real = useRealPrice(both), alike = !!both && sameValue(both);
  // Start on a level that already has money at work, or on the usual one for this kind of pair.
  const best = levels.data?.filter((l) => l.open && l.liquidity > 0n).sort((x, y) => (x.liquidity < y.liquidity ? 1 : -1))[0]?.fee, level = fee ?? best ?? (alike ? 100 : 500);
  const pair = both ? { ...both, fee: level } : null, isNew = !!levels.data && !levels.data.find((l) => l.fee === level)?.open, start = readPrice(typed) ?? real ?? (alike ? 1 : null);
  const main = pair ? (pairsOf(live.data?.pools ?? []).find((r) => { const t = twinOf(r.a, r.b); return t && t.a === pair.a && t.b === pair.b; })?.pools ?? []) : [], odd = [first, second].filter((c): c is Coin3 => !!c && !c.known);
  const pick = (set: (c: Coin3 | null) => void) => (c: Coin3 | null) => { set(c); setFee(null); setTyped(""); };
  return (
    <div className="gap">
      <section className="panel gap s newpool" data-guide="pool-coins">
        <div className="sh"><h2>Create your own pool</h2><Link className="btn line sm" href="/app/pools"><Icon name="Back" />All pools</Link></div>
        <div className="twocoins">
          <CoinPicker label="First coin" value={first} not={second} onPick={pick(setFirst)} />
          <CoinPicker label="Second coin" value={second} not={first} onPick={pick(setSecond)} />
        </div>
        {odd.length > 0 && (
          <Msg kind="warn" icon={<Icon name="Warning" />}>
            <b>Bulan hasn’t checked {odd.map((c) => c.sym).join(" or ")}.</b> Anyone can make a coin and copy a name. A bad one can be impossible to sell. <span className="keep">{odd.map((c) => <a key={c.address} href={askToList(c)} target="_blank" rel="noreferrer">Ask us to list {c.sym}</a>)}</span>
          </Msg>
        )}
        {pair && (
          <div className="field">
            <span id="fees">Fee on each trade</span>
            <div className="feepick" role="group" aria-labelledby="fees">
              {FEES.map((f) => { const l = levels.data?.find((x) => x.fee === f.fee); return <button key={f.fee} type="button" aria-pressed={level === f.fee} onClick={() => setFee(f.fee)}><b className="num">{f.name}</b><span>{f.good}</span><small>{!levels.data ? <Skel w={60} /> : l?.open ? (l.liquidity > 0n ? "Open, with money in it" : "Open, but empty") : "Nobody has opened it"}</small></button>; })}
            </div>
          </div>
        )}
        {pair && isNew && (
          <div className="field">
            <label htmlFor="startat">One {pair.a.sym} starts at</label>
            <div className="inp"><input id="startat" inputMode="decimal" autoComplete="off" placeholder={start ? fmtPrice(start) : "0.00"} value={typed} onChange={(e) => setTyped(e.target.value)} /><b>{pair.b.sym}</b></div>
            <p className="note">{real ? `The market says ${fmtPrice(real)}. ` : ""}You’re the first, so you set the price. If it’s wrong, traders take the difference from you.</p>
          </div>
        )}
      </section>
      {pair && levels.data && start ? <PairView key={`${pairName(pair)}${level}${isNew ? start : ""}`} pools={main} pair={pair} start={start} /> : (
        <section className="panel"><ol className="does three"><li><b>Pick two coins</b><p>From the list, or paste a coin’s contract address.</p></li><li><b>Pick a fee and a range</b><p>You earn that fee on each trade while the price is in your range.</p></li><li><b>Put both coins in</b><p>One transaction from your wallet. The position is yours, and nobody else’s.</p></li></ol></section>
      )}
    </div>
  );
}

function CoinPicker({ label, value, not, onPick }: { label: string; value: Coin3 | null; not: Coin3 | null; onPick: (c: Coin3 | null) => void }) {
  const [text, setText] = useState(""), clean = text.trim(), found = useCoin3(clean), id = `coin-${label.split(" ")[0].toLowerCase()}`;
  const looks = /^0x[0-9a-fA-F]{40}$/.test(clean), got = looks ? found.data : undefined;
  return (
    <div className="field">
      <span id={id}>{label}</span>
      <div className="coinchips" role="group" aria-labelledby={id}>
        {Object.values(COINS3).map((c) => <button key={c.sym} type="button" aria-pressed={value?.address === c.address} disabled={not?.address === c.address} onClick={() => { setText(""); onPick(c); }}><CoinDot sym={c.sym} size={26} />{c.sym}</button>)}
      </div>
      <div className="inp t"><input aria-label={`${label}: contract address`} placeholder="Or paste a coin’s address, 0x…" autoComplete="off" spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} /></div>
      {clean !== "" && (
        <p className="note" role="status">
          {!looks ? "An address starts with 0x and has 42 characters." : found.isLoading ? "Reading it from BNB Chain…" : !got ? "There’s no coin at this address on BNB testnet." : got.address === not?.address ? "That’s the same coin. Pick another one." : (
            <span className="foundcoin"><b>{got.sym}</b> <a href={`${explorer}/address/${got.address}`} target="_blank" rel="noreferrer">{shortAddr(got.address)}</a>{value?.address === got.address ? " Picked" : <button type="button" className="btn sm" onClick={() => onPick(got)}>Use this coin</button>}</span>
          )}
        </p>
      )}
    </div>
  );
}
