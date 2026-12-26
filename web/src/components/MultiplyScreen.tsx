"use client";
import { useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { openAsk } from "@/lib/ask";
import { SHORT } from "@/lib/brand";
import { useFill } from "@/lib/fill";
import { ago, fmtPct, fmtUsdCompact } from "@/lib/format";
import { useHelper } from "@/lib/helpers";
import { type Play, PLAYS } from "@/lib/leverage";
import { useMultiply } from "@/lib/live";
import { breakEven, dropToSale, hardToBuy, HOLD, inDollars, type Pair } from "@/lib/multiply";
import { usePrefs } from "@/lib/prefs";
import { RUNS } from "@/lib/ranges";
import { loopApy } from "@/lib/venus";
import { Icon } from "./icons";
import { Iso } from "./Marks";
import { Flash } from "./motion";
import { MyLoop } from "./MyLoop";
import { IfItMoves, OneClick, type PlayForm } from "./OneClick";
import { Choice, Kv, Msg, Skel, StatusTag } from "./ui";
import { InterestNote } from "./venusParts";

const PUT = 1000, REAL = "testnet";
const KINDS = [["moves", "Coins that move"], ["same", "Same kind of coin"]] as const;
type Shown = (typeof KINDS)[number][0];
const money = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const signed = (n: number) => `${n < 0 ? "−" : ""}${fmtPct(Math.abs(n))}`;
/** Say what the swap does to your money, in the words that fit. */
const swapWords = (p: Pair, asking = false) => (p.swap === null ? (asking ? <Skel w={96} /> : "Couldn’t check just now") : p.swap > 0.005 ? `${fmtPct(p.swap)} lost` : "Next to nothing");

const Ways = ({ p, onTry }: { p: Pair; onTry: () => void }) => (
  <>
    <button type="button" className="btn full" onClick={onTry}><Icon name="Loop" />Try it with test coins</button>
    <div className="twobtn"><a className="btn line sm" href={p.url} target="_blank" rel="noreferrer">{p.where}<Icon name="Out" /></a><button type="button" className="btn line sm" onClick={() => openAsk({ q: `How does Multiply work with ${p.save} and ${p.borrow}, and what could go wrong?` })}><Icon name="Ask" />Ask about it</button></div>
  </>
);

/** Buying a coin whose price moves. It costs money to hold, and only pays if the price rises. */
function TryMove({ p, asking, onTry }: { p: Pair; asking: boolean; onTry: () => void }) {
  const [times, setTimes] = useState(Math.min(HOLD, p.times));
  const rate = loopApy(times, p.earns, p.costs), drop = dropToSale(times, p.sale);
  return (
    <section className="panel gap s pick" aria-label={`Buy ${p.save} with a ${p.borrow} loan`}>
      <div className="pickhead"><div><h2>{p.save}/<wbr />{p.borrow}</h2><p>Buy {p.save} with a {p.borrow} loan, on {p.where}</p></div><span className={`d num rateb ${rate < 0 ? "down" : ""}`}>{signed(rate)}<small>a year to hold it, before the price moves</small></span></div>
      <div className="field">
        <label htmlFor="pairx">{times.toFixed(1)} times your money</label>
        <input id="pairx" type="range" min={1.1} max={p.times} step={0.1} value={times} onChange={(e) => setTimes(Number(e.target.value))} aria-valuetext={`${times.toFixed(1)} times`} />
      </div>
      <IfItMoves coin={p.save} times={times} sale={p.sale} price={p.price!} put={PUT} extra={p.extra} who={p.where} />
      <Kv rows={[
        [`${p.where} sells if ${p.save} falls`, `${drop.toFixed(1)}%, to $${inDollars(p.price! * (1 - drop / 100))}`],
        [`Borrowing ${p.borrow} costs`, `${fmtPct(p.costs)} a year`],
        [`Saving ${p.save} earns`, `${fmtPct(p.earns)} a year`],
        ["Swapping into it, once", swapWords(p, asking)],
        ["Left to borrow", fmtUsdCompact(p.room)],
      ]} />
      <Msg icon={<Icon name="Info" />}><b>This isn’t income.</b> You gain only if {p.save} rises by more than the loan costs. Nothing closes it for you before {p.where} sells.</Msg>
      <Ways p={p} onTry={onTry} />
    </section>
  );
}

/** Two coins of the same kind: the savings earn more than the loan costs, or they don't. */
function TrySame({ p, onTry }: { p: Pair; onTry: () => void }) {
  const [times, setTimes] = useState(Math.min(2, p.times));
  const rate = loopApy(times, p.earns, p.costs), entry = (PUT * (times - 1) * Math.max(0, p.swap ?? 0)) / 100, year = (PUT * rate) / 100 - entry;
  const worse = times > 1 && year < (PUT * p.plain) / 100, trap = hardToBuy(p);
  return (
    <section className="panel gap s pick" aria-label={`Save ${p.save}, borrow ${p.borrow}`}>
      <div className="pickhead"><div><h2>{p.save}/<wbr />{p.borrow}</h2><p>Save {p.save}, borrow {p.borrow}, on {p.where}</p></div><span className={`d num rateb ${rate < 0 ? "down" : ""}`}>{signed(rate)}<small>a year, after the loan</small></span></div>
      {trap && <Msg kind="err"><b>Don’t buy this one on BNB today.</b> Hardly anyone trades {p.save} here. Turning $1,000.00 of {p.borrow} into it loses about ${money((PUT * p.swap!) / 100)}.</Msg>}
      <div className="field">
        <label htmlFor="pairx">{times === 1 ? "No loan" : `${times.toFixed(1)} times your money`}</label>
        <input id="pairx" type="range" min={1} max={p.times} step={0.1} value={times} onChange={(e) => setTimes(Number(e.target.value))} aria-valuetext={`${times.toFixed(1)} times`} />
      </div>
      <div className="getback" aria-live="polite">
        <span>If today’s rates held for a year, ${money(PUT)} would {year < 0 ? "lose" : "earn"} about</span>
        <b className="d num">${money(Math.abs(year))}</b>
        <span className={worse ? "down" : ""}>With no loan, it would earn ${money((PUT * p.plain) / 100)}</span>
      </div>
      {worse && !trap && <Msg kind="warn" icon={<Icon name="Warning" />}><b>The loan costs more than it brings in.</b> You’d do better just holding {p.save}.</Msg>}
      <Kv rows={[
        [`${p.save} earns`, fmtPct(p.earns)],
        [`Borrowing ${p.borrow} costs`, fmtPct(p.costs)],
        ["Swapping into it, once", swapWords(p)],
        times > 1 && ["You’d earn nothing if the loan cost", fmtPct(breakEven(p.earns, times))],
        times > 1 && [`${p.where} can sell if ${p.save} falls`, `${dropToSale(times, p.sale).toFixed(1)}%`],
        ["Left to borrow", fmtUsdCompact(p.room)],
      ]} />
      <Ways p={p} onTry={onTry} />
      <p className="note">{p.swap === null ? "We couldn’t check the swap, so its cost isn’t counted." : "The swap is counted. Rewards aren’t."}{p.group ? ` You first join Venus’s ${p.group} group, which allows more between coins of the same kind.` : ""} Both rates change every day.</p>
    </section>
  );
}

function Pairs({ shown, setShown, id, setId }: { shown: Shown; setShown: (s: Shown) => void; id: string; setId: (id: string) => void }) {
  const { data, isError, asking } = useMultiply();
  // The swap costs decide the order of the second list and its warnings, so it waits for them.
  const rows = shown === "same" && asking ? undefined : data?.pairs.filter((p) => (p.kind === "moves") === (shown === "moves"));
  const pick = (p: Pair) => ({ className: id === p.id ? "picked" : "", onClick: () => setId(p.id) });
  const name = (p: Pair) => <th scope="row"><button type="button" className="rowpick" aria-pressed={id === p.id}>{p.save}/{p.borrow}<small>{p.where}</small></button></th>;
  if (isError && !data) return <Msg kind="err">Venus and DefiLlama aren’t answering, so there’s nothing to show. We’ll keep trying.</Msg>;
  return (
    <section className="panel" data-guide="loop-list">
      <div className="sh"><h2>Pairs on mainnet</h2><StatusTag s="Live rates" /></div>
      <div className="filters"><Choice label="Kind of pair" value={shown} onChange={setShown} options={KINDS} /></div>
      <table className="stack markets">
        <thead>{shown === "moves" ? <tr><th>Pair</th><th>To hold, a year</th><th>Sold if it falls</th><th>Most times</th><th>Left to borrow</th></tr> : <tr><th>Pair</th><th>Pays at most, a year</th><th>With no loan</th><th>Going in loses</th><th>Most times</th></tr>}</thead>
        <tbody>
          {rows?.map((p) => shown === "moves" ? (
            <tr key={p.id} {...pick(p)}>
              {name(p)}
              <td data-l="To hold, a year" className="num"><b className={p.result < 0 ? "down" : "up"}><Flash value={p.result}>{signed(p.result)}</Flash></b></td>
              <td data-l="Sold if it falls" className="num">{dropToSale(HOLD, p.sale).toFixed(1)}%</td>
              <td data-l="Most times" className="num">{p.times.toFixed(1)}×</td>
              <td data-l="Left to borrow" className="num">{fmtUsdCompact(p.room)}</td>
            </tr>
          ) : (
            <tr key={p.id} {...pick(p)}>
              {name(p)}
              <td data-l="Pays at most, a year" className="num"><b className={hardToBuy(p) ? "gone" : p.result < p.plain ? "down" : "up"}><Flash value={p.result}>{signed(p.result)}</Flash></b>{!hardToBuy(p) && p.result < p.plain && <small className="thin">Less than no loan</small>}</td>
              <td data-l="With no loan" className="num">{fmtPct(p.plain)}</td>
              <td data-l="Going in loses" className="num">{p.swap === null ? "—" : <span className={hardToBuy(p) ? "down" : ""}>{fmtPct(Math.max(0, p.swap))}</span>}</td>
              <td data-l="Most times" className="num">{p.times.toFixed(1)}×</td>
            </tr>
          ))}
          {!rows && [0, 1, 2, 3, 4].map((i) => <tr key={i}><th scope="row"><Skel w={130} /></th><td colSpan={4} /></tr>)}
        </tbody>
      </table>
      {rows?.length === 0 && <Msg>Nothing here right now.</Msg>}
      {!!data?.missing.length && <Msg kind="warn">{data.missing.join(" and ")} {data.missing.length > 1 ? "aren’t" : "isn’t"} answering, so some pairs are missing.</Msg>}
      <p className="note">Real mainnet rates from Venus, Lista and DefiLlama{data ? `, read ${ago(Date.parse(data.fetchedAt) / 1000)}` : ""}. {shown === "moves" ? "The first two figures are at two times your money." : "Many apps stop at the highest rate. We also ask what $1,000 loses in the swap, and put the bad ones last."} We stay under 90% of each lender’s limit.</p>
    </section>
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

function Loops() {
  const { data, asking } = useMultiply(), helper = useHelper("loops"), panel = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState<Shown>("moves"), [id, setId] = useState(REAL), [play, setPlay] = useState<PlayForm>({ coin: "BTC", times: 2, text: "" });
  const picked = data?.pairs.find((p) => p.id === id);
  /** On a phone the panel is under the list, so picking something brings you to it. */
  const show = (next: string) => { setId(next); if (window.innerWidth <= 1080) requestAnimationFrame(() => panel.current?.scrollIntoView({ block: "start", behavior: "smooth" })); };
  const tryCoin = (coin: Play) => { setPlay((p) => ({ ...p, coin })); show(REAL); };
  useFill("/app/loop", (f) => { setId(REAL); setPlay((p) => ({ coin: PLAYS.find((c) => c === f.coin) ?? "USDC", times: f.times ?? p.times, text: f.amount ?? "" })); });
  const testCoin = (p: Pair): Play => (p.kind !== "moves" ? "USDC" : p.save === "SOL" ? "SOL" : p.save === "BNB" ? "BNB" : "BTC");
  return (
    <>
      <div className="g2 yieldgrid">
        <div className="gap">
          <button type="button" className="tryrow" aria-pressed={id === REAL} data-guide="loop-try" onClick={() => show(REAL)}><Iso name="loop" size={56} /><span><b>One click, for real</b><small>BTC, SOL or BNB, with free test coins</small></span><StatusTag s="Testnet" /></button>
          <MyLoop onAdd={tryCoin} />
          <Pairs shown={shown} setShown={setShown} id={id} setId={show} />
        </div>
        <div className="stay" ref={panel}>
          {!picked ? <OneClick play={play} setPlay={setPlay} /> : picked.kind === "moves" ? <TryMove key={picked.id} p={picked} asking={asking} onTry={() => tryCoin(testCoin(picked))} /> : <TrySame key={picked.id} p={picked} onTry={() => tryCoin(testCoin(picked))} />}
        </div>
      </div>
      <div className="g2 even">
        <section className="panel gap s">
          <h2>What one click does</h2>
          <ol className="does">
            <li><b>It borrows</b><p>Venus lends the whole amount at once.</p></li>
            <li><b>It buys</b><p>At your price or better. If not, the whole thing is undone.</p></li>
            <li><b>It saves</b><p>What you bought backs the loan until you close it.</p></li>
            <li><b>It changes size, or closes</b><p>In one go too. Closing sells the coin, repays the loan and sends you the rest.</p></li>
          </ol>
        </section>
        <div className="gap">
          <section className="panel gap s">
            <div className="sh"><h2>It can look after itself</h2><StatusTag s={helper ? "Testnet" : "Coming next"} /></div>
            <p>With auto-rebalance on, {SHORT} steps in when half the distance to a sale is gone. It sells some of the coin and pays back part of the loan, so your loop is the size you chose again.</p>
            <Kv rows={[["Can it borrow more?", "No"], ["Can it send your coins to anyone?", "No"], ["Can you turn it off?", "At any time"], helper && !RUNS && ["Is it on day and night?", "Not yet, so it can be late"], ["Before real money", "An outside audit first"]]} />
          </section>
          <InterestNote />
        </div>
      </div>
    </>
  );
}

export function MultiplyScreen() {
  const prefs = usePrefs(), asked = useSearchParams().get("side");
  const [picked, setSide] = useState<"conv" | "shariah" | null>(asked === "shariah" || asked === "conv" ? asked : null);
  const side = picked ?? (prefs.side === "shariah" ? "shariah" : "conv");
  return (
    <div className="gap">
      <Choice label="Side" value={side} onChange={setSide} options={[["conv", "Conventional"], ["shariah", "Shariah"]] as const} />
      {side === "shariah" ? <NoLoan /> : <Loops />}
    </div>
  );
}
