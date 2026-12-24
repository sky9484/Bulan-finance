"use client";
import Link from "next/link";
import { useState, type KeyboardEvent, type ReactNode } from "react";
import { NAV } from "@/lib/nav";
import { SIDES } from "@/lib/products";
import { Art } from "@/lib/art";
import { LIVE } from "@/lib/sealed";
import { Icon } from "../icons";
import { Wordmark } from "../Logo";
import { ProofCard } from "../ProofCard";
import { Bar, Drawing, Kv, Moonlight, StatusTag, Tag, type Status } from "../ui";

/* Pictures of the app with sample balances. Every one is marked "Sample", and unbuilt screens say Coming next. */
const Box = ({ label, value, unit }: { label: string; value: string; unit?: string }) => <div className="field"><span>{label}</span><div className="inp"><span className="fake">{value}</span>{unit && <b>{unit}</b>}</div></div>;
const Btn = ({ children, line }: { children: ReactNode; line?: boolean }) => <span className={`btn full${line ? " line" : ""}`}>{children}</span>;
const Table = ({ head, rows }: { head: string[]; rows: ReactNode[][] }) => (
  <table className="stack"><thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => (j ? <td key={j} data-l={head[j]}>{c}</td> : <th key={j} scope="row">{c}</th>))}</tr>)}</tbody></table>
);
const Order = ({ vault }: { vault?: boolean }) => (
  <>
    <div className="g2">
      <div className="cert pcert"><div className="in"><Moonlight />
        <div><p>{vault ? "Conventional. Lends USDT on Venus." : "Conventional. Malaysia. Licensed fund manager."}</p><p className="d h34">{vault ? "Your share" : "Your certificate"}</p></div>
        <dl className="rowx"><div><dt>{vault ? "Your shares" : "Your units"}</dt><dd><Bar w={120} /></dd></div><div><dt>Worth</dt><dd><Bar w={104} /></dd></div><div><dt>{vault ? "Share price" : "Unit price"}</dt><dd className="num">{vault ? "1.0050" : "1.0004"}</dd></div></dl>
        <span className="btn"><Icon name="Eye" />Sign to reveal</span></div></div>
      <div className="panel"><h2>{vault ? "Put USDT in, privately" : "Buy units, privately"}</h2><Box label="Amount" value="1,000" unit="USDT" /><Kv rows={[[vault ? "Shares, about" : "Units, about", vault ? "995.02" : "999.60"], ["Goes to", vault ? "Venus, in one deposit" : "The fund’s trustee"], ["The public sees", <Bar key="b" w={84} />]]} /><Btn><Icon name="Lock" />Seal and send</Btn></div>
    </div>
    <div className="panel"><div className="flow">{([["seal", "Sealed here", "Your browser covers the amount."], ["batch", "Kept with others", "Orders wait for the cut-off."], ["total", "Only the total opens", "One payment goes out."], ["units", vault ? "Shares arrive" : "Units arrive", "Still sealed."]] as const).map(([a, b, c]) => <div key={a}><Drawing svg={Art.step[a]()} /><b>{b}</b><p>{c}</p></div>)}</div></div>
  </>
);
type Screen = { id: string; tab: string; nav: string; status: Status; href: string; text: string; view: () => ReactNode };
const SCREENS: Screen[] = [
  { id: "portfolio", tab: "Portfolio", nav: "/app", status: "Testnet", href: "/app", text: "Everything you hold, in one place.", view: () => (
    <>
      <div className="g2">
        <div className="cert pcert"><div className="in"><Moonlight /><div><p>Your total</p><p className="big d"><Bar w={280} /></p></div>
          <dl className="rowx"><div><dt className="sidedot">{SIDES.defi.name}</dt><dd><Bar w={92} /></dd></div><div><dt className="sidedot tradfi">{SIDES.tradfi.name}</dt><dd><Bar w={92} /></dd></div><div><dt>Owed</dt><dd className="num">$1,000.00</dd></div></dl><span className="btn"><Icon name="Eye" />Sign to reveal</span></div></div>
        <div className="panel"><h2>What the public sees</h2><Kv rows={[["You’re in", "2 funds and the vault"], ["Your amounts there", <Bar key="a" w={84} />], ["Saved on Venus", "$4,000.00"], ["Owed on Venus", "$1,000.00"]]} /></div>
      </div>
      <div className="panel"><h2>What you hold</h2><Table head={["Holding", "Type", "Amount", "Seen by the public"]} rows={[["Money Market Fund", "Conventional", <Bar key="1" />, "That you hold it"], ["Shariah Income Fund", "Shariah", <Bar key="2" />, "That you hold it"], ["USDC saved on Venus", "Conventional", "4,000.00", "Everything"]]} /></div>
    </>) },
  { id: "order", tab: "Private order", nav: "/app/markets", status: LIVE ? "Testnet" : "Coming next", href: "/app/markets", text: "Pick an amount and seal it.", view: () => <Order /> },
  { id: "vault", tab: "Private vault", nav: "/app/vault", status: "Coming next", href: "/app/vault", text: "Earn on USDT with your share sealed.", view: () => <Order vault /> },
  { id: "certificates", tab: "Certificates", nav: "/app/certificates", status: LIVE ? "Testnet" : "Coming next", href: "/app/certificates", text: "Prove you hold enough without saying how much.", view: () => (
    <div className="g2"><div className="panel"><h2>Prove you hold enough</h2><p>You name a figure and a person. They get one answer, yes or no.</p><Box label="Fund" value="Money Market Fund" /><Box label="Holds at least" value="1,000" unit="USDT" /><Box label="Who can read the answer" value="Harbour Lettings" /><Btn><Icon name="Certificate" />Make the certificate</Btn></div><ProofCard /></div>) },
  { id: "borrow", tab: "Borrow", nav: "/app/lend?do=borrow", status: "Testnet", href: "/app/lend?do=borrow", text: "See your limit before you sign.", view: () => (
    <div className="g2"><div className="cert"><div className="in"><h2 className="h28">Your limit</h2><div className="meter"><i style={{ width: "33%" }} /></div><p><b>33.3% used.</b> At 100%, Venus can sell part of your savings to repay the loan.</p><Kv rows={[["Savings you can put up", "$4,000.00"], ["Most Venus lets you owe", "$3,000.00"], ["You owe", "$1,000.00"]]} /></div></div><div className="panel"><h2>Borrow</h2><Box label="Amount" value="200" unit="USDT" /><Kv rows={[["Limit used after", "40.0%"]]} /><Btn><Icon name="Borrow" />Borrow it</Btn><Btn line>Repay instead</Btn></div></div>) },
  { id: "access", tab: "Access", nav: "/app/access", status: LIVE ? "Testnet" : "Coming next", href: "/app/access", text: "Give an auditor a view with an end date.", view: () => (
    <div className="g2"><div className="panel"><h2>Who can read your amounts</h2><Table head={["Who", "What they see", "Until"]} rows={[["Fund managers", "Your units in their own fund", "While you hold units"], ["Auditor", "Money Market Fund", "31 January 2027"]]} /></div><div className="panel"><h2>Give someone a view</h2><Box label="Name or wallet address" value="Your accountant" /><Box label="Until" value="31 March 2027" /><Btn><Icon name="Key" />Give access</Btn></div></div>) },
  { id: "manager", tab: "Manager desk", nav: "/app/manager", status: "Coming next", href: "/app/manager", text: "Close the day and open only the total.", view: () => (
    <><div className="g2"><div className="cert"><div className="in"><h2 className="h28">Money Market Fund, today</h2><Kv rows={[["Sealed orders", "8"], ["Total", <Bar key="t" w={120} />], ["Goes to", "The trustee, in one payment"]]} /><Btn>Close the day and open the total</Btn></div></div><div className="panel"><h2>Post the unit price</h2><Kv rows={[["Last price", "1.0004"], ["Biggest jump allowed", "5%"], ["Signed by", "The manager’s own key"]]} /></div></div>
      <div className="panel"><h2>Who’s approved</h2><Table head={["Wallet", "Identity check", "Units"]} rows={[["0x7a31…c9e4", "Passed", "4,882.81"], ["0x19bd…02f7", "Passed", "12,400.00"]]} /></div></>) },
];

export function InsideApp() {
  const [at, setAt] = useState(0);
  const s = SCREENS[at];
  const move = (e: KeyboardEvent) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    const next = (at + step + SCREENS.length) % SCREENS.length;
    setAt(next);
    document.getElementById(`tab-${SCREENS[next].id}`)?.focus();
  };
  return (
    <>
      <div className="tabs" role="tablist" aria-label="App screens" onKeyDown={move}>
        {SCREENS.map((x, i) => <button key={x.id} id={`tab-${x.id}`} role="tab" aria-selected={i === at} aria-controls="stage" tabIndex={i === at ? 0 : -1} onClick={() => setAt(i)}>{x.tab}</button>)}
      </div>
      <div className="stage" id="stage" role="tabpanel" aria-labelledby={`tab-${s.id}`}>
        <div className="screen" inert aria-hidden="true">
          <div className="app">
            <div className="side"><span className="brand"><Wordmark size={34} /></span>{NAV.map((g) => <div key={g.title} data-side={g.side}><span className="navhead">{g.title}</span>{g.items.map((n) => <span key={n.href} className={`it${n.href === s.nav ? " on" : ""}`}><Icon name={n.icon} />{n.label}</span>)}</div>)}</div>
            <div className="page"><div className="top"><span className="d">{s.tab}</span><span className="searchbtn"><Icon name="Search" />Search or ask</span><span className="wal"><Icon name="Wallet" />0x7a31…c9e4</span></div><div className="mainp gap"><div className="intro"><p>{s.text}</p><span className="tags"><Tag>Sample</Tag></span></div>{s.view()}</div></div>
          </div>
        </div>
        <div className="stagefoot"><p><b>{s.tab}.</b> {s.text}</p><div><StatusTag s={s.status} /><Link className="btn" href={s.href}>Open this screen</Link></div></div>
      </div>
    </>
  );
}
