"use client";
import Link from "next/link";
import { Fragment, useMemo, useState } from "react";
import { openAsk } from "@/lib/ask";
import { SHORT } from "@/lib/brand";
import { fmtUsdCompact } from "@/lib/format";
import { checkUse, COINS, rulingText, SC_CHECKED, SC_LIST, SC_RULES, statusAnswer, statusOf, USES, type Coin, type Use } from "@/lib/halal";
import { useCoins } from "@/lib/live";
import { CoinName } from "./CoinDot";
import { Icon } from "./icons";
import { Iso } from "./Marks";
import { Flash } from "./motion";
import { Choice, Msg, Skel, StatusTag, type Status } from "./ui";

const SHOW = [["all", "All"], ["ruled", "With a ruling"], ["none", "No ruling"]] as const;
type Show = (typeof SHOW)[number][0];
const FEW = 12;
const price = (n: number | null | undefined) => (n == null ? "—" : `$${n.toLocaleString("en-US", n < 1 ? { minimumFractionDigits: 4, maximumFractionDigits: 4 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
const SIDE: { name: string; text: string; href: string; status: Status }[] = [
  { name: "Shariah Income Fund", text: "A demo fund you can buy with test tokens.", href: "/app/funds/shariah-income", status: "Testnet" },
  { name: "Grow without a loan", text: "Fund payouts buy more units, so it adds up.", href: "/app/loop?side=shariah", status: "Planned" },
  { name: "Shariah Cash Vault", text: "The simple vault, without interest.", href: "/app/markets", status: "Planned" },
];

const Status = ({ c }: { c: Coin }) => <span className={`tag ${c.ruling ? "shariah" : ""}`}>{statusOf(c)}</span>;

function CoinCheck({ c }: { c: Coin }) {
  const [use, setUse] = useState<Use>("hold");
  const a = checkUse(c, use);
  return (
    <section className="panel gap s pick" aria-label={c.name}>
      <div className="pickhead"><CoinName sym={c.sym} size={44}><div><h2>{c.name}</h2>{c.name !== c.sym && <p>{c.sym}</p>}</div></CoinName><Status c={c} /></div>
      <p>{c.ruling ? <><b>Shariah Advisory Council, Securities Commission Malaysia.</b> {rulingText(c.ruling)}.</> : c.listed ? <>It’s on the Securities Commission Malaysia’s list of coins for trading, with no Shariah status beside it.</> : <>The Securities Commission Malaysia’s list doesn’t name it.</>}{c.note ? ` ${c.note}` : ""}</p>
      <div className="gap s uses"><h3>What would you do with it?</h3><Choice label="What would you do with it?" value={use} onChange={setUse} options={USES} /></div>
      <div className={`verdict ${a.tone}`} aria-live="polite">
        <Icon name={a.tone === "ruled" ? "Seal" : a.tone === "interest" ? "Warning" : "Info"} />
        <div><b>{a.title}</b>{a.why.map((w) => <p key={w}>{w}</p>)}</div>
      </div>
      <div className="twobtn"><a className="btn line sm" href={SC_LIST} target="_blank" rel="noreferrer">Official list<Icon name="Out" /></a><button type="button" className="btn line sm" onClick={() => openAsk({ q: `Is ${c.name} halal?`, a: statusAnswer(c) })}><Icon name="Ask" />Ask about it</button></div>
    </section>
  );
}

export function HalalScreen() {
  const { data } = useCoins();
  const [show, setShow] = useState<Show>("all");
  const [find, setFind] = useState("");
  const [all, setAll] = useState(false);
  const [sym, setSym] = useState("BTC");
  const rows = useMemo(() => {
    const want = find.trim().toLowerCase();
    return COINS.map((c) => {
      const q = data?.quotes.find((x) => x.ticker === c.sym);
      // A price list answers 0 when it doesn't know a coin's size.
      return { c, price: q?.price ?? null, size: q?.marketCap || null };
    })
      .filter(({ c }) => (show === "all" || (show === "ruled") === !!c.ruling) && (!want || `${c.sym} ${c.name}`.toLowerCase().includes(want)))
      .sort((a, b) => (b.size ?? -1) - (a.size ?? -1));
  }, [data, show, find]);
  const picked = COINS.find((c) => c.sym === sym)!;

  return (
    <div className="gap">
      <div className="g2 yieldgrid">
        <section className="panel">
          <div className="filters">
            <div className="chips" role="group" aria-label="Status">{SHOW.map(([k, t]) => <button key={k} type="button" aria-pressed={show === k} onClick={() => { setShow(k); setAll(false); }}>{t}</button>)}</div>
            <div className="two"><label><span>Find a coin</span><input type="search" value={find} onChange={(e) => { setFind(e.target.value); setAll(true); }} placeholder="BNB, Solana…" autoComplete="off" /></label></div>
          </div>
          <table className="stack markets halal">
            <thead><tr><th>Coin</th><th>Official status</th><th>Ruling</th><th>Price</th><th>Market size</th></tr></thead>
            <tbody>
              {(all ? rows : rows.slice(0, FEW)).map(({ c, price: p, size }) => (
                <tr key={c.sym} className={sym === c.sym ? "picked" : ""} onClick={() => setSym(c.sym)}>
                  <th scope="row"><button type="button" className="rowpick" aria-pressed={sym === c.sym}><CoinName sym={c.sym} size={32}><span>{c.sym}{c.name !== c.sym && <small>{c.name}</small>}</span></CoinName></button></th>
                  <td data-l="Official status"><Status c={c} /></td>
                  <td data-l="Ruling">{c.ruling ? rulingText(c.ruling).split(/(?<=,) /).map((t, i) => <Fragment key={t}>{i ? " " : ""}<span className="keep">{t}</span></Fragment>) : "—"}</td>
                  <td data-l="Price" className="num"><Flash value={p}>{data ? price(p) : <Skel w={60} />}</Flash></td>
                  <td data-l="Market size" className="num">{size ? fmtUsdCompact(size) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <p>No coin here matches. That says nothing about its status.</p>}
          {rows.length > FEW && <button type="button" className="btn line sm showall" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${rows.length}`}</button>}
          <p className="note">Status from the <a href={SC_LIST} target="_blank" rel="noreferrer">Securities Commission Malaysia</a>, checked {SC_CHECKED}. Prices from {data?.source ?? "CoinMarketCap"}.</p>
        </section>
        <div className="stay"><CoinCheck key={picked.sym} c={picked} /></div>
      </div>
      <section className="panel gap s">
        <h2>How this check works</h2>
        <ol className="does three">
          <li><b>Official rulings only</b><p>We show what the council decided, with the meeting and date. {SHORT} never gives its own ruling.</p></li>
          <li><b>No ruling isn’t a no</b><p>Since 30 March 2026, an exchange in Malaysia needs the council’s endorsement before it offers a new coin as Shariah-compliant.</p></li>
          <li><b>The coin, and what you do with it</b><p>A coin can have a ruling while lending it for interest doesn’t. So we check both.</p></li>
        </ol>
        <p className="note">Scholars and other countries can disagree. Read the council’s <a href={SC_RULES} target="_blank" rel="noreferrer">general rules on digital assets</a>. This isn’t religious or financial advice.</p>
      </section>
      <section className="panel gap s">
        <div className="sh"><h2>On the Shariah side of {SHORT}</h2><Iso name="shariah" size={40} /></div>
        <ul className="sides">{SIDE.map((s) => <li key={s.name}><Link href={s.href}><span><b>{s.name}</b><small>{s.text}</small></span><StatusTag s={s.status} /></Link></li>)}</ul>
        <Msg icon={<Icon name="Info" />}>The conventional side, with Yield, Multiply and Pools, stays one tap away. We keep the two apart and always say which is which.</Msg>
      </section>
    </div>
  );
}
