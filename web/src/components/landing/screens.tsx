import type { CSSProperties, ReactNode } from "react";
import type { IsoName } from "@/lib/art";
import { SIDES } from "@/lib/products";
import { LIVE } from "@/lib/sealed";
import { Coin } from "../Coin";
import { Icon, type IconName } from "../icons";
import { Iso } from "../Marks";
import { Bar, Kv, Tag, type Status } from "../ui";

/*
 * Pictures of the app with sample balances, each with one small demonstration. Every one is marked "Sample", and screens that
 * don't work yet say so. The markup is always the finished picture: an animation only plays on the way to it, so nothing is
 * lost for someone who asked for less movement. On a computer each picture fills its frame exactly, so nothing is cut off.
 */
const Box = ({ label, value, unit }: { label: string; value: ReactNode; unit?: string }) => <div className="field"><span>{label}</span><div className="inp"><span className="fake">{value}</span>{unit && <b>{unit}</b>}</div></div>;
const Btn = ({ children, line }: { children: ReactNode; line?: boolean }) => <span className={`btn full${line ? " line" : ""}`}>{children}</span>;
const Chips = ({ all, on }: { all: string[]; on: number }) => <div className="chips">{all.map((c, i) => <span key={c} className={`chipish${i === on ? " on" : ""}`}>{c}</span>)}</div>;
/** The pointer: where it presses, as a share of the screen. */
const Hand = ({ x, y }: { x: number; y: number }) => <span className="hand" style={{ "--x": `${x}%`, "--y": `${y}%` } as CSSProperties}><Icon name="Cursor" /></span>;
/** Covered, then shown for a moment, then covered again: what signing to reveal does. */
const Peek = ({ w, children }: { w: number; children: string }) => <span className="glimpse"><Bar w={w} /><span className="num">{children}</span></span>;
/** One figure turning into another when something is moved. */
const Turn = ({ was, now }: { was: string; now: string }) => <span className="turnnum num"><span>{was}</span><span>{now}</span></span>;
/** The switch that hands a range or a loop to Bulan. */
const Auto = ({ children }: { children: string }) => <div className="autoline"><Coin size={34} /><span><b>Auto-rebalance is on</b><small>{children}</small></span><i /></div>;
/** Seven days of a rate, drawn small. */
const Week = ({ days }: { days: number[] }) => {
  const lo = Math.min(...days), hi = Math.max(...days), y = (v: number) => Math.round((34 - ((v - lo) / (hi - lo || 1)) * 26) * 10) / 10, d = days.map((v, i) => `${i ? "L" : "M"}${i * 30 + 4} ${y(v)}`).join("");
  return <svg className="week" viewBox="0 0 188 40" preserveAspectRatio="none" aria-hidden="true"><path className="under" d={`${d}V40H4Z`} /><path className="line" d={d} pathLength={1} /></svg>;
};

const CROWD = [6, 9, 8, 13, 17, 16, 23, 30, 36, 45, 58, 66, 80, 88, 94, 86, 90, 74, 63, 55, 44, 38, 29, 24, 18, 14, 11, 8, 9, 5];
const BARS = [[46, 60], [58, 52], [50, 66], [64, 58], [56, 74], [72, 66], [64, 80], [78, 70], [68, 62], [60, 78], [76, 88], [86, 80], [78, 94], [92, 86], [84, 104], [102, 94], [92, 112], [110, 104], [102, 122], [120, 112], [110, 130], [128, 122], [120, 140], [138, 132], [132, 144], [144, 136], [136, 148], [148, 140], [140, 150], [150, 146]];

export type Shot = { id: string; art: IsoName; tab: string; status: Status; href: string; text: string; view: () => ReactNode };
const portfolio: Shot = { id: "portfolio", art: "portfolio", tab: "Portfolio", status: "Testnet", href: "/app", text: "Everything you own on both sides, less what you owe, in one total.", view: () => (
  <div className="sv home">
    <Hand x={27} y={70} />
    <div className="cert pcert"><div className="in"><span className="turncoin"><Coin size={128} spin /></span><div><p>Your total</p><p className="big d"><Peek w={250}>$12,480.50</Peek></p></div>
      <div className="split"><i className="defi" style={{ flexGrow: 47 }} /><i className="tradfi" style={{ flexGrow: 45 }} /><i className="ready" style={{ flexGrow: 8 }} /></div>
      <dl className="rowx"><div><dt className="sidedot">{SIDES.defi.name}</dt><dd><Peek w={84}>$6,380.50</Peek></dd></div><div><dt className="sidedot tradfi">{SIDES.tradfi.name}</dt><dd><Peek w={84}>$6,100.00</Peek></dd></div><div><dt className="sidedot ready">Ready to use</dt><dd><Peek w={84}>$1,000.00</Peek></dd></div><div><dt>Owed</dt><dd className="num">$1,000.00</dd></div></dl></div></div>
    <div className="panel"><h2>What the public sees</h2><Kv rows={[["You’re in", "2 funds and the vault"], ["Your sealed amounts", <Bar key="a" w={84} />], ["Saved on Venus", "$4,000.00"], ["Your name", "Never on chain"]]} /></div>
    <div className="quick">{([["wallet", "Money", "Add it, or send it out"], ["funds", "Buy a fund", "From $0.98 a unit"], ["lend", "Lend and borrow", "Interest on your coins"], ["vault", "Pick a vault", "One share that grows"]] as const).map(([art, a, b], i) => <span key={a} className="panel" data-side={["", "tradfi", "defi", "defi"][i] || undefined}><b>{a}<small>{b}</small></b><Iso name={art} size={62} /></span>)}</div>
  </div>) };
const ask: Shot = { id: "ask", art: "ask", tab: "Ask Bulan", status: "Testnet", href: "/app", text: "Ask in your own words. It shows its sums, fills things in, and only you can approve.", view: () => (
  <div className="sv chat">
    <Hand x={83} y={83} />
    <div className="panel talk">
      <p className="mine2"><span className="typed">Which yield is better for 1,000 USDT?</span></p>
      <div className="its s1"><Iso name="ask" size={42} /><p>It depends on when you need it back. Here are both, for one year.</p></div>
      <div className="duo s1">{([["Fixed", "5.90%", "+59.00", "You know it on day one"], ["Floating", "2.48%", "+24.80", "Take it out any day"]] as const).map(([a, b, c, d], i) => <span key={a} data-on={i === 0 || undefined}><small>{a}</small><b className="num">{b}</b><em className="num">{c} USDT</em><small>{d}</small></span>)}</div>
      <p className="mine2 s2">Put it in the vault</p>
    </div>
    <div className="panel gap s s2 plan2"><Iso name="vault" size={70} /><h2>Put 1,000 USDT in the vault</h2><Kv rows={[["You get about", "995.02 shares"], ["Fee", "None"], ["Take it out", "Any time"]]} /><Btn>Check it, then sign</Btn><p className="note">Nothing moves until you approve it.</p></div>
  </div>) };
const sealed: Shot = { id: "sealed", art: "sealed", tab: "Private", status: LIVE ? "Testnet" : "Coming next", href: "/app/sealed", text: "Your amount is sealed in your browser. Only one total for everyone ever opens.", view: () => (
  <div className="sv priv">
    <Hand x={26} y={82} />
    <div className="cert pcert"><div className="in"><div><Iso name="sealed" size={74} /><p>Only you can read this</p><p className="big d"><Peek w={210}>2,500.00</Peek></p></div><Kv rows={[["What everyone else sees", <span key="c" className="cipher">0x8f3a…c41b</span>], ["Who can open it", "You, and who you allow"]]} /><span className="btn"><Icon name="Lock" />Seal and send</span></div></div>
    <div className="panel gap s"><h2>Money Market Fund, this batch</h2><div className="orders">{Array.from({ length: 8 }, (_, i) => <span key={i} data-me={i === 5 || undefined}><Icon name="Lock" /><i />{i === 5 && <small>Yours</small>}</span>)}</div>
      <div className="onetotal"><span>Everyone together</span><b className="d num"><Turn was="Sealed" now="42,000 USDT" /></b></div>
      <Kv rows={[["The manager gets", "One order, one payment"], ["You get", "Sealed fund units"]]} /></div>
  </div>) };
const vaults: Shot = { id: "vaults", art: "vault", tab: "Vaults", status: "Testnet", href: "/app/vault", text: "Pick a coin, put it in, and hold one share that grows with interest.", view: () => (
  <div className="sv pick4">
    <Hand x={12} y={36} />
    <div className="four">{([["vault", "Stablecoin Vault", "USDT", "2.48%"], ["usdcvault", "USDC Vault", "USDC", "2.91%"], ["btcvault", "Bitcoin Vault", "BTC", "0.21%"], ["bnbvault", "BNB Vault", "BNB", "0.64%"]] as const).map(([art, a, b, c], i) => <span key={a} className="panel" data-on={i === 0 || undefined}><Iso name={art} size={76} /><b>{a}</b><small>{b}</small><em className="num">{c}</em><small>a year today</small></span>)}</div>
    <div className="panel buyrow"><Box label="Put in" value="1,000" unit="USDT" /><div className="field"><span>In a year, at today’s rate</span><p className="big2 d num"><Turn was="1,000.00" now="1,024.80" /></p></div><Btn><Icon name="Vault" />Put it in</Btn></div>
  </div>) };
const yields: Shot = { id: "yields", art: "yield", tab: "Yield", status: "Live rates", href: "/app/yield", text: "One fixed and one floating pick a week, chosen by rules anyone can read.", view: () => (
  <div className="sv picks">
    <Hand x={32} y={66} />
    {([["Fixed", "USDC, until 25 March 2027", "5.90%", [5.7, 5.8, 5.75, 5.86, 5.9, 5.88, 5.9], "You know your return on day one"], ["Floating", "USDT, leave any day", "2.48%", [2.6, 2.4, 2.5, 2.44, 2.52, 2.46, 2.48], "Moved 0.2 points in 7 days"]] as const).map(([a, b, c, d, e]) => <div key={a} className="panel weekpick"><span className="tag on">This week, {a.toLowerCase()}</span><p><b className="d num">{c}</b> a year</p><h2>{b}</h2><Week days={[...d]} /><p className="note">{e}</p></div>)}
    <div className="panel rules"><h2>Why these two</h2><ul>{["Dollar coins only", "Over $5 million in it", "Steady for 7 days", "Not paid mostly in rewards"].map((x) => <li key={x}><Icon name="Seal" />{x}</li>)}</ul><p className="note">The same rules for everyone. Not personal advice.</p></div>
  </div>) };
const pools: Shot = { id: "pools", art: "pools", tab: "Pools", status: "Live rates", href: "/app/pools", text: "Pick your own price range. Bulan can keep it in range while you’re away.", view: () => (
  <div className="sv half2">
    <Hand x={41} y={48} />
    <div className="panel gap s"><h2>BNB and USDT</h2>
      <div className="rangepic"><svg viewBox="0 0 300 100" preserveAspectRatio="none" aria-hidden="true">{CROWD.map((h, i) => <rect key={i} x={i * 10 + 1} y={100 - h} width="8" height={h} rx="1.5" />)}</svg><span className="kept"><i /><i /></span><span className="pricenow">Price now</span></div>
      <div className="rowx2"><Box label="From" value={<Turn was="480" now="580" />} unit="USDT" /><Box label="To" value={<Turn was="800" now="700" />} unit="USDT" /></div></div>
    <div className="panel gap s"><h2>What you’d do</h2><Kv rows={[["You put in", "0.5 BNB and 320 USDT"], ["You earn from", <Turn key="r" was="480 to 800" now="580 to 700" />], ["Your share of fees", <Turn key="f" was="1×" now="2.7×" />]]} /><Auto>It moves with the price</Auto><Btn><Icon name="Pools" />Add to the pool</Btn></div>
  </div>) };
const multiply: Shot = { id: "multiply", art: "loop", tab: "Multiply", status: "Testnet", href: "/app/loop", text: "Borrow to hold more, in one click. The risk is shown before you start.", view: () => (
  <div className="sv half2">
    <Hand x={22} y={46} />
    <div className="panel gap s"><h2>Hold more BTC</h2><Chips all={["BTC", "SOL", "BNB", "USDC"]} on={0} />
      <div className="field"><div className="sh"><span>How much</span><b><Turn was="1.4×" now="2.0×" /></b></div><div className="slide"><i /><b /></div></div>
      <Kv rows={[["You put in", "500 USDC"], ["Venus lends you", <Turn key="l" was="200 USDC" now="500 USDC" />], ["You hold", <Turn key="h" was="$700 of BTC" now="$1,000 of BTC" />]]} /></div>
    <div className="panel gap s"><h2>If BTC falls</h2><p className="big2 d"><Turn was="62%" now="33%" /></p><p className="note">How far it can drop before Venus starts to sell yours to repay the loan.</p><div className="meter"><i className="grow" style={{ width: "67%" }} /></div><Auto>It keeps the loop at 2.0×</Auto><Btn><Icon name="Loop" />Open the loop</Btn></div>
  </div>) };
const funds: Shot = { id: "funds", art: "funds", tab: "Funds and bonds", status: "Testnet", href: "/app/markets", text: "Conventional or Shariah, each with its unit price and its risks.", view: () => (
  <div className="sv pick3">
    <Hand x={35} y={8} />
    <Chips all={["Everything", "Conventional", "Shariah"]} on={0} />
    <div className="trio3">{([["money", "Money Market Fund", "Conventional", "1.0004", "Rarely, by little"], ["bond", "Government Bond Fund", "Conventional", "0.9853", "Yes, with rates"], ["shariah", "Shariah Income Fund", "Shariah", "1.0254", "Yes, with sukuk prices"]] as const).map(([art, name, kind, price, falls]) => (
      <div key={art} className={`panel gap s fundshot${kind === "Shariah" ? "" : " dims"}`}><Iso name={art} size={70} /><h2>{name}<small>{kind}</small></h2><Kv rows={[["Unit price", price], ["Can it fall?", falls]]} /></div>))}</div>
    <div className="panel buyrow"><Box label="Buy for" value="1,000" unit="USDT" /><div className="field"><span>Who can see it</span><Chips all={["Private", "Public"]} on={LIVE ? 0 : 1} /></div><Btn><Icon name="Lock" />{LIVE ? "Seal and send" : "Buy units"}</Btn></div>
  </div>) };
const stocks: Shot = { id: "stocks", art: "stocks", tab: "Stocks", status: "Live prices", href: "/app/stocks", text: "Candles, lines and your own drawings. The assistant can read the chart with you.", view: () => (
  <div className="sv chart2">
    <Hand x={52} y={32} />
    <div className="panel gap s chartshot"><div className="sh"><h2>A sample stock</h2><Chips all={["1D", "1W", "1M", "1Y"]} on={2} /></div>
      <div className="mockrow"><div className="toolcol">{(["Cursor", "Line", "Level", "Box", "Measure", "Text"] as IconName[]).map((t, i) => <span key={t} className={i === 1 ? "on" : undefined}><Icon name={t} /></span>)}</div>
        <svg viewBox="0 0 654 210" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">{[40, 90, 140, 190].map((y) => <path key={y} d={`M0 ${y}H654`} className="gridline" />)}{BARS.map(([o, c], i) => { const up = c > o, x = 14 + i * 21, y = 205 - Math.max(o, c) * 1.3; return <g key={i} className={up ? "rise" : "fall"}><path d={`M${x + 6} ${y - 9}V${y + Math.abs(c - o) * 1.3 + 9}`} /><rect x={x} y={y} width="12" height={Math.abs(c - o) * 1.3} rx="1.5" /></g>; })}<path className="drawn" pathLength={1} d="M16 158L634 8" /></svg></div></div>
    <div className="panel gap s reads"><h2>What the chart says</h2><ul>{["Rising for 30 days", "Above its 20-day average", "Three prices agree within 1%"].map((x, i) => <li key={x} className={i ? "s2" : "s1"}><Icon name="Seal" />{x}</li>)}</ul><p className="note">It describes. It never tells you to buy or sell.</p></div>
  </div>) };

/** In the same order as the app's own menu, in the same three groups. */
export const SHOTS: { title: string; side?: "defi" | "tradfi"; items: Shot[] }[] = [
  { title: "Your wallet", items: [portfolio, sealed, ask] },
  { title: SIDES.defi.name, side: "defi", items: [vaults, yields, pools, multiply] },
  { title: SIDES.tradfi.name, side: "tradfi", items: [funds, stocks] },
];
export const SampleTag = () => <span className="tags"><Tag>Sample</Tag></span>;
