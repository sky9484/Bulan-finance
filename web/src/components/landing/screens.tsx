import type { CSSProperties, ReactNode } from "react";
import type { IsoName } from "@/lib/art";
import { SIDES } from "@/lib/products";
import { LIVE } from "@/lib/sealed";
import { Icon, type IconName } from "../icons";
import { Iso } from "../Marks";
import { Bar, Kv, Moonlight, Tag, type Status } from "../ui";

/*
 * Pictures of the app with sample balances, each with one small demonstration. Every one is marked "Sample", and screens that
 * don't work yet say so. The markup is always the finished picture: an animation only plays on the way to it, so nothing is
 * lost for someone who asked for less movement.
 */
const Box = ({ label, value, unit }: { label: string; value: ReactNode; unit?: string }) => <div className="field"><span>{label}</span><div className="inp"><span className="fake">{value}</span>{unit && <b>{unit}</b>}</div></div>;
const Btn = ({ children, line }: { children: ReactNode; line?: boolean }) => <span className={`btn full${line ? " line" : ""}`}>{children}</span>;
const Chips = ({ all, on }: { all: string[]; on: number }) => <div className="chips">{all.map((c, i) => <span key={c} className={`chipish${i === on ? " on" : ""}`}>{c}</span>)}</div>;
const Table = ({ head, rows }: { head: string[]; rows: ReactNode[][] }) => (
  <table className="stack"><thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => (j ? <td key={j} data-l={head[j]}>{c}</td> : <th key={j} scope="row">{c}</th>))}</tr>)}</tbody></table>
);
/** The pointer: where it presses, as a share of the screen. */
const Hand = ({ x, y }: { x: number; y: number }) => <span className="hand" style={{ "--x": `${x}%`, "--y": `${y}%` } as CSSProperties}><Icon name="Cursor" /></span>;
/** Covered, then shown for a moment, then covered again: what signing to reveal does. */
const Peek = ({ w, children }: { w: number; children: string }) => <span className="glimpse"><Bar w={w} /><span className="num">{children}</span></span>;
/** One figure turning into another when something is moved. */
const Turn = ({ was, now }: { was: string; now: string }) => <span className="turnnum num"><span>{was}</span><span>{now}</span></span>;

const CROWD = [6, 9, 8, 13, 17, 16, 23, 30, 36, 45, 58, 66, 80, 88, 94, 86, 90, 74, 63, 55, 44, 38, 29, 24, 18, 14, 11, 8, 9, 5];
const BARS = [[46, 60], [58, 52], [50, 66], [64, 58], [56, 74], [72, 66], [64, 80], [78, 70], [68, 62], [60, 78], [76, 88], [86, 80], [78, 94], [92, 86], [84, 104], [102, 94], [92, 112], [110, 104], [102, 122], [120, 112], [110, 130], [128, 122], [120, 140], [138, 132], [132, 144], [144, 136], [136, 148], [148, 140], [140, 150], [150, 146]];

export type Shot = { id: string; art: IsoName; tab: string; status: Status; href: string; text: string; view: () => ReactNode };
const portfolio: Shot = { id: "portfolio", art: "portfolio", tab: "Portfolio", status: "Testnet", href: "/app", text: "Everything you hold, in one place. Amounts stay covered until you sign.", view: () => (
  <>
    <Hand x={24} y={47} />
    <div className="g2">
      <div className="cert pcert"><div className="in"><Moonlight /><div><p>Your total</p><p className="big d"><Peek w={270}>$12,480.50</Peek></p></div>
        <dl className="rowx"><div><dt className="sidedot">{SIDES.defi.name}</dt><dd><Peek w={92}>$7,380.50</Peek></dd></div><div><dt className="sidedot tradfi">{SIDES.tradfi.name}</dt><dd><Peek w={92}>$6,100.00</Peek></dd></div><div><dt>Owed</dt><dd className="num">$1,000.00</dd></div></dl><span className="btn tap"><Icon name="Eye" /><span className="glimpse"><span>Sign to reveal</span><span className="num">Only you can see this</span></span></span></div></div>
      <div className="panel"><h2>What the public sees</h2><Kv rows={[["You’re in", "2 funds and the vault"], ["Your amounts there", <Bar key="a" w={84} />], ["Saved on Venus", "$4,000.00"], ["Owed on Venus", "$1,000.00"]]} /></div>
    </div>
    <div className="panel"><h2>What you hold</h2><Table head={["Holding", "Type", "Amount", "Seen by the public"]} rows={[["Money Market Fund", "Conventional", <Bar key="1" />, "That you hold it"], ["Shariah Income Fund", "Shariah", <Bar key="2" />, "That you hold it"], ["USDC saved on Venus", "Conventional", "4,000.00", "Everything"]]} /></div>
  </>) };
const multiply: Shot = { id: "multiply", art: "loop", tab: "Multiply", status: "Testnet", href: "/app/loop", text: "Borrow to hold more, in one click. The risk is shown before you start.", view: () => (
  <>
    <Hand x={20} y={41} />
    <div className="g2">
      <div className="panel gap s"><h2>Hold more BTC</h2><Chips all={["BTC", "SOL", "BNB", "USDC"]} on={0} />
        <div className="field"><div className="sh"><span>How much</span><b><Turn was="1.4×" now="2.0×" /></b></div><div className="slide"><i /><b /></div></div>
        <Kv rows={[["You put in", "500 USDC"], ["Venus lends you", <Turn key="l" was="200 USDC" now="500 USDC" />], ["You hold", <Turn key="h" was="$700 of BTC" now="$1,000 of BTC" />]]} /><Btn><Icon name="Loop" />Open the loop</Btn></div>
      <div className="cert"><div className="in"><h2 className="h28">If BTC falls</h2><p className="big d"><Turn was="62%" now="33%" /></p><p>That’s how far it can drop before Venus starts to sell yours to repay the loan.</p><div className="meter"><i className="grow" style={{ width: "67%" }} /></div><Kv rows={[["Loan costs, a year", "4.1%"], ["Saving earns, a year", "0.3%"]]} /></div></div>
    </div>
  </>) };
const pools: Shot = { id: "pools", art: "pools", tab: "Pools", status: "Live rates", href: "/app/pools", text: "Pick your own price range, by hand or by typing it.", view: () => (
  <>
    <Hand x={41} y={55} />
    <div className="g2">
      <div className="panel gap s"><h2>BNB and USDT</h2>
        <div className="rangepic"><svg viewBox="0 0 300 100" preserveAspectRatio="none" aria-hidden="true">{CROWD.map((h, i) => <rect key={i} x={i * 10 + 1} y={100 - h} width="8" height={h} rx="1.5" />)}</svg><span className="kept"><i /><i /></span><span className="pricenow">Price now</span></div>
        <div className="rowx2"><Box label="From" value={<Turn was="480" now="580" />} unit="USDT" /><Box label="To" value={<Turn was="800" now="700" />} unit="USDT" /></div></div>
      <div className="panel gap s"><h2>What you’d do</h2><Kv rows={[["You put in", "0.5 BNB and 320 USDT"], ["You earn while one BNB costs", <Turn key="r" was="480 to 800" now="580 to 700" />], ["Your share of the fees", <Turn key="f" was="1×" now="2.7×" />], ["If the price leaves", "You stop earning"]]} /><Btn><Icon name="Pools" />Add to the pool</Btn></div>
    </div>
  </>) };
const funds: Shot = { id: "funds", art: "funds", tab: "Funds and bonds", status: "Testnet", href: "/app/markets", text: "Conventional or Shariah, each with its unit price and its risks.", view: () => (
  <>
    <Hand x={35} y={9} />
    <Chips all={["Everything", "Conventional", "Shariah"]} on={0} />
    <div className="trio3">{([["money", "Money Market Fund", "Conventional", "1.0004"], ["bond", "Government Bond Fund", "Conventional", "0.9853"], ["shariah", "Shariah Income Fund", "Shariah", "1.0254"]] as const).map(([art, name, kind, price]) => (
      <div key={art} className={`panel gap s fundshot${kind === "Shariah" ? "" : " dims"}`}><Iso name={art} size={74} /><h2>{name}</h2><Kv rows={[["Kind", kind], ["Unit price", price]]} /></div>))}</div>
    <div className="panel buyrow"><Box label="Buy for" value="1,000" unit="USDT" /><div className="field"><span>Who can see it</span><Chips all={["Private", "Public"]} on={LIVE ? 0 : 1} /></div><Btn><Icon name="Lock" />{LIVE ? "Seal and send" : "Buy units"}</Btn></div>
  </>) };
const stocks: Shot = { id: "stocks", art: "stocks", tab: "Stocks", status: "Live prices", href: "/app/stocks", text: "Candles, lines and your own drawings. The assistant can read the chart with you.", view: () => (
  <>
    <Hand x={72} y={28} />
    <div className="panel gap s chartshot"><div className="sh"><h2>A sample stock</h2><Chips all={["1D", "1W", "1M", "1Y"]} on={2} /></div>
      <div className="mockrow"><div className="toolcol">{(["Cursor", "Line", "Level", "Box", "Measure", "Text"] as IconName[]).map((t, i) => <span key={t} className={i === 1 ? "on" : undefined}><Icon name={t} /></span>)}</div>
        <svg viewBox="0 0 654 210" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">{[40, 90, 140, 190].map((y) => <path key={y} d={`M0 ${y}H654`} className="gridline" />)}{BARS.map(([o, c], i) => { const up = c > o, x = 14 + i * 21, y = 205 - Math.max(o, c) * 1.3; return <g key={i} className={up ? "rise" : "fall"}><path d={`M${x + 6} ${y - 9}V${y + Math.abs(c - o) * 1.3 + 9}`} /><rect x={x} y={y} width="12" height={Math.abs(c - o) * 1.3} rx="1.5" /></g>; })}<path className="drawn" pathLength={1} d="M16 158L634 8" /></svg></div></div>
  </>) };
const ask: Shot = { id: "ask", art: "ask", tab: "Ask Bulan", status: "Testnet", href: "/app", text: "Ask in your own words. It fills things in, and only you can approve them.", view: () => (
  <>
    <Hand x={86} y={75} />
    <div className="panel talk">
      <p className="mine2"><span className="typed">Put 200 USDT in the vault</span></p>
      <div className="its s1"><Iso name="ask" size={44} /><p>I’ve filled it in for you. Nothing moves until you approve it.</p></div>
      <div className="plan s2"><Iso name="vault" size={56} /><div><b>Put 200 USDT in the Stablecoin Vault</b><small>You get about 199.0 shares. Take it out any time.</small></div><span className="btn line sm">Cancel</span><span className="btn sm">Check it</span></div>
      <Chips all={["What can go wrong?", "Show me fixed rates", "Is BNB halal?"]} on={-1} />
    </div>
  </>) };
const access: Shot = { id: "access", art: "access", tab: "Access", status: LIVE ? "Testnet" : "Coming next", href: "/app/access", text: "Give an auditor a view with an end date.", view: () => (
  <><Hand x={76} y={62} /><div className="g2"><div className="panel"><h2>Who can read your amounts</h2><Table head={["Who", "What they see", "Until"]} rows={[["Fund managers", "Your units in their own fund", "While you hold units"], ["Auditor", "Money Market Fund", "31 January 2027"], [<span key="n" className="s2">Your accountant</span>, <span key="w" className="s2">Shariah Income Fund</span>, <span key="u" className="s2">31 March 2027</span>]]} /></div><div className="panel gap s"><h2>Give someone a view</h2><Box label="Name or wallet address" value="Your accountant" /><Box label="Until" value="31 March 2027" /><Btn><Icon name="Key" />Give access</Btn></div></div></>) };
const manager: Shot = { id: "manager", art: "manager", tab: "Manager desk", status: "Testnet", href: "/app/manager", text: "Sign the day’s price, and open only one total.", view: () => (
  <><Hand x={24} y={42} /><div className="g2"><div className="cert"><div className="in"><h2 className="h28">Money Market Fund, today</h2><Kv rows={[["Sealed orders", "8"], ["Total", <Peek key="t" w={120}>42,000 USDT</Peek>], ["Goes to", "The trustee, in one payment"]]} /><Btn>Open the total</Btn></div></div><div className="panel"><h2>Post the unit price</h2><Kv rows={[["Last price", "1.0004"], ["Biggest jump allowed", "5%"], ["Signed in", "The manager’s own wallet"]]} /></div></div>
    <div className="panel"><h2>Unit prices</h2><Table head={["Fund", "Price", "Buying"]} rows={[["Shariah Income Fund", "1.0254", "Open"], ["Money Market Fund", "1.0004", "Open"], ["Government Bond Fund", "0.9853", "Open"]]} /></div></>) };

/** In the same order as the app's own menu, in fewer groups. */
export const SHOTS: { title: string; side?: "defi" | "tradfi"; items: Shot[] }[] = [
  { title: "Your wallet", items: [portfolio, ask] },
  { title: SIDES.defi.name, side: "defi", items: [multiply, pools] },
  { title: SIDES.tradfi.name, side: "tradfi", items: [funds, stocks] },
  { title: "Private", items: [access, manager] },
];
export const SampleTag = () => <span className="tags"><Tag>Sample</Tag></span>;
