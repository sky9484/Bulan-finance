"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { LIVE } from "@/lib/sealed";
import { Art } from "@/lib/art";
import { day, openAsk } from "@/lib/ask";
import { SHORT } from "@/lib/brand";
import { deployment } from "@/lib/deployment";
import { usePrefs } from "@/lib/prefs";
import { atRate, HIGH, QUOTE_SIZES, THIN, type FixedMarket, type Kind, type Sort, yearly } from "@/lib/fixed";
import { ago, fmtAmount, fmtPct, fmtUsdCompact } from "@/lib/format";
import { useFixed, useFixedQuote, useFloating, useVenusRates } from "@/lib/live";
import { fundMeta, RUN_BY } from "@/lib/products";
import { useFunds } from "@/lib/useFunds";
import { loopApy } from "@/lib/venus";
import { Icon } from "./icons";
import { WhyTable } from "./landing/Why";
import { Iso } from "./Marks";
import { Flash } from "./motion";
import { WeekPicks } from "./WeekPicks";
import { Choice, Drawing, Kv, Msg, Skel, StatusTag, Tag } from "./ui";

const TABS = [["fixed", "Fixed"], ["floating", "Floating"], ["leveraged", "Leveraged"], ["pool", "Provide liquidity"], ["loop", "Multiply"], ["limit", "Limit orders"]] as const;
type Tab = (typeof TABS)[number][0];
const WHAT: Record<Tab, string> = {
  fixed: "You know your return on day one. Buy below full value today, get full value on the end date.",
  floating: "Lend a stablecoin and earn a rate that changes. Most let you leave any time.",
  leveraged: "Pay only for the yield, until the end date. You gain if the floating rate beats the fixed one. It ends worth nothing, so you can lose it all.",
  pool: "Put money in a market so others can trade. You earn part of the yield, trading fees and rewards.",
  loop: "Save, borrow against it, save again. It pays only when savings earn more than the loan costs.",
  limit: "Name the rate you want and wait for the market to reach it.",
};
const KINDS = [["all", "All"], ["stable", "Stablecoins"], ["rwa", "Real-world assets"], ["stock", "Stocks"], ["crypto", "Other crypto"]] as const;
const SORTS: [Sort, string][] = [["money", "Most money in it"], ["rate", "Highest rate"], ["soon", "Ends soonest"]];
const FEW = 8;
const money = (n: number, d = 2) => n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
/** Tokens can be tiny fractions of a coin, so small amounts keep more digits. */
const tokens = (n: number) => money(n, n >= 10 ? 2 : 5);

const signed = (n: number | null) => (n === null ? "—" : `${n < 0 ? "−" : "+"}${fmtPct(Math.abs(n), 0)}`);
const rateOf = (tab: Tab, m: FixedMarket) => (tab === "pool" ? m.pool : tab === "leveraged" ? m.yieldOnly : m.fixed);

const FOOT = {
  fixed: "Fixed means the rate can’t change. The asset behind it still can fail, and leaving early means selling at the price that day.",
  leveraged: "This is an example before trading costs, not a quote. The rate moves every day, and what you hold is worth nothing on the end date.",
  pool: "This is an example at today’s rate, not a quote. Fees and rewards change every day, and leaving early can cost you.",
};

function Quote({ m, tab }: { m: FixedMarket; tab: keyof typeof FOOT }) {
  const [size, setSize] = useState<"100" | "1000" | "10000">("1000");
  const q = useFixedQuote(tab === "fixed" ? m.id : null, Number(size));
  const quote = tab === "fixed" && q.data?.status === "live" ? q.data : null;
  const gain = quote?.worth != null ? quote.worth - quote.pay : null;
  const real = quote ? yearly(quote.pay, quote.worth, m.days) : null;
  const rate = rateOf(tab, m);
  const held = tab === "fixed" ? null : atRate(Number(size), rate, m.days);
  const heldGain = held === null ? null : held - Number(size);
  const warn: ReactNode[] = [];
  if (tab === "leveraged") warn.push(<p key="all"><b>You can lose all of it.</b> If the floating rate falls, you get back less than you put in.</p>);
  if (gain !== null && gain < 0) warn.push(<p key="loss"><b>You’d get back less than you put in.</b> Getting into this market costs more than its rate pays.</p>);
  if (m.liquidity < THIN) warn.push(<p key="thin"><b>Very little money in it.</b> With {fmtUsdCompact(m.liquidity)} here, one big order moves the price.</p>);
  if (m.fixed >= HIGH) warn.push(<p key="high"><b>This rate is unusually high.</b> That usually means more risk. Find out why before you buy.</p>);
  const about = { fixed: "fixed-rate market", leveraged: "yield-only side of the market", pool: "liquidity pool" }[tab];
  return (
    <section className="panel gap s pick" aria-label={`${m.name}, ends ${day(m.ends)}`}>
      <div className="pickhead"><div><h2>{m.name}</h2><p>{m.by ? `By ${m.by}, on ${m.chain}` : `On ${m.chain}`}</p></div><span className="d num rateb"><Flash value={rate}>{tab === "leveraged" ? signed(rate) : fmtPct(rate)}</Flash><small>{tab === "fixed" ? "fixed, a year" : tab === "leveraged" ? "a year, if today’s rate holds" : "a year, at today’s rate"}</small></span></div>
      <Choice label="Put in" value={size} onChange={setSize} options={QUOTE_SIZES.map((s) => [String(s) as "100", `$${money(s, 0)}`] as const)} />
      {tab === "fixed" ? (
        <div className="getback" aria-live="polite">
          <span>{quote ? `Put in ${money(quote.pay, 0)} ${quote.token} today. On ${day(m.ends)}, you’d get about` : `On ${day(m.ends)}, you’d get about`}</span>
          <b className="d num">{quote ? `${tokens(quote.get)} ${quote.asset}` : q.isLoading ? <Skel w={190} /> : "—"}</b>
          {quote?.worth != null && <span className={gain! < 0 ? "down" : "up"}>Worth ${money(quote.worth)} at today’s price, {gain! < 0 ? "a loss" : "a gain"} of ${money(Math.abs(gain!))}</span>}
          {q.data?.status === "unavailable" && <span>{q.data.error}</span>}
          {q.isError && <span>No quote right now.</span>}
        </div>
      ) : (
        <div className="getback" aria-live="polite">
          <span>If today’s rate holds until {day(m.ends)}, ${money(Number(size), 0)} would become about</span>
          <b className="d num">{held === null ? "—" : `$${money(held)}`}</b>
          {heldGain !== null && <span className={heldGain < 0 ? "down" : "up"}>{heldGain < 0 ? "A loss" : "A gain"} of ${money(Math.abs(heldGain))}, before trading costs</span>}
        </div>
      )}
      {warn.length > 0 && <Msg kind="warn" icon={<Icon name="Warning" />}>{warn}</Msg>}
      <Kv rows={[
        tab === "fixed" && ["After all costs, a year", real !== null ? <span key="r" className={real < 0 ? "down" : ""}>{real < 0 ? "−" : ""}{fmtPct(Math.abs(real))}</span> : q.isLoading ? <Skel key="r" /> : "—"],
        tab === "leveraged" && ["$1 controls", m.times ? `$${money(m.times, 0)}` : "—"],
        tab !== "fixed" && ["Fixed rate now", fmtPct(m.fixed)],
        ["Floating rate now", fmtPct(m.floating)],
        tab === "pool" && ["Fees and rewards, a year", m.fees !== null && m.rewards !== null ? fmtPct(m.fees + m.rewards) : "—"],
        ["Ends", `${day(m.ends)}, in ${m.days} days`],
        ["Money in the market", fmtUsdCompact(m.liquidity)],
      ]} />
      <button className="btn full" disabled>Buying opens on mainnet</button>
      <div className="twobtn"><a className="btn line sm" href={m.url} target="_blank" rel="noreferrer">See the market<Icon name="Out" /></a><button type="button" className="btn line sm" onClick={() => openAsk({ q: `What is the ${m.name} ${about} on ${m.chain}, and what could go wrong?` })}><Icon name="Ask" />Ask about it</button></div>
      <p className="note">{FOOT[tab]}</p>
    </section>
  );
}

function Markets({ tab, wanted }: { tab: "fixed" | "leveraged" | "pool"; wanted: string | null }) {
  const { data, isError } = useFixed();
  const [kind, setKind] = useState<"all" | Kind>("stable");
  const [chain, setChain] = useState("all");
  const [sort, setSort] = useState<Sort>("money");
  const [all, setAll] = useState(false);
  const [id, setId] = useState<string | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const markets = data?.markets;

  // A link or a search can ask for one market. Show it even if the filters would hide it.
  useEffect(() => {
    if (!wanted || !markets?.some((m) => m.id === wanted)) return;
    setId(wanted);
    panel.current?.scrollIntoView({ block: "center" });
  }, [wanted, markets]);

  const rows = useMemo(() => {
    const m = (markets ?? []).filter((x) => (kind === "all" || x.kinds.includes(kind)) && (chain === "all" || x.chain === chain) && rateOf(tab, x) !== null);
    return sort === "rate" ? [...m].sort((a, b) => rateOf(tab, b)! - rateOf(tab, a)!) : sort === "soon" ? [...m].sort((a, b) => a.days - b.days) : m;
  }, [markets, kind, chain, sort, tab]);
  const chains = useMemo(() => [...new Set((markets ?? []).map((m) => m.chain))].sort((a, b) => (a === "BNB" ? -1 : b === "BNB" ? 1 : a.localeCompare(b))), [markets]);
  const picked = markets?.find((m) => m.id === id) ?? rows[0];
  const shown = all ? rows : rows.slice(0, FEW);

  if (isError && !data) return <Msg kind="err">The fixed-rate markets aren’t answering, so there’s nothing to show. We’ll keep trying.</Msg>;
  const head = tab === "fixed" ? ["Market", "Fixed, a year", "Floating now", "Ends", "Money in it"] : tab === "leveraged" ? ["Market", "If today’s rate holds", "$1 controls", "Ends", "Money in it"] : ["Market", "Pays, a year", "With top rewards", "Ends", "Money in it"];
  return (
    <div className="g2 yieldgrid">
      <section className="panel">
        <div className="filters">
          <div className="chips" role="group" aria-label="Kind">{KINDS.map(([k, t]) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => { setKind(k); setAll(false); }}>{t}</button>)}</div>
          <div className="two">
            <label><span>Chain</span><select value={chain} onChange={(e) => { setChain(e.target.value); setAll(false); }}><option value="all">All chains</option>{chains.map((c) => <option key={c}>{c}</option>)}</select></label>
            <label><span>Sort by</span><select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>{SORTS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
          </div>
        </div>
        <table className="stack markets">
          <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>
            {shown.map((m) => {
              const cells = tab === "fixed" ? [fmtPct(m.fixed), fmtPct(m.floating)] : tab === "leveraged" ? [signed(m.yieldOnly), m.times ? `$${money(m.times, 0)}` : "—"] : [fmtPct(m.pool), fmtPct(m.poolMax)];
              return (
                <tr key={m.id} className={picked?.id === m.id ? "picked" : ""} onClick={() => setId(m.id)}>
                  <th scope="row"><button type="button" className="rowpick" aria-pressed={picked?.id === m.id}>{m.name}<small>{m.by ? `${m.by}, ${m.chain}` : m.chain}</small></button></th>
                  <td data-l={head[1]} className="num"><b className={tab === "leveraged" ? (m.yieldOnly! < 0 ? "down" : "up") : ""}><Flash value={rateOf(tab, m)}>{cells[0]}</Flash></b></td>
                  <td data-l={head[2]} className="num">{cells[1]}</td>
                  <td data-l="Ends">{day(m.ends)}</td>
                  <td data-l="Money in it" className="num">{fmtUsdCompact(m.liquidity)}{m.liquidity < THIN && <small className="thin">Thin</small>}</td>
                </tr>
              );
            })}
            {!data && [0, 1, 2, 3, 4].map((i) => <tr key={i}><th scope="row"><Skel w={130} /></th><td colSpan={4} /></tr>)}
          </tbody>
        </table>
        {data && !rows.length && <p>No market matches. Try another kind or chain.</p>}
        {rows.length > FEW && <button type="button" className="btn line sm showall" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${rows.length}`}</button>}
        <p className="note">Source: Pendle’s public market list{data ? `, read ${ago(Date.parse(data.fetchedAt) / 1000)}` : ""}. The kinds are the list’s own labels. {SHORT} doesn’t set these rates.</p>
      </section>
      <div ref={panel} className="stay">{picked ? <Quote key={picked.id} m={picked} tab={tab} /> : <section className="panel"><Skel w={200} /></section>}</div>
    </div>
  );
}

function Floating() {
  const { data, isError } = useFloating();
  const [chain, setChain] = useState("all");
  const [sort, setSort] = useState<"money" | "rate">("money");
  const [all, setAll] = useState(false);
  const chains = [...new Set((data?.pools ?? []).map((p) => p.chain))].sort((a, b) => (a === "BNB" ? -1 : b === "BNB" ? 1 : a.localeCompare(b)));
  const rows = (data?.pools ?? []).filter((p) => chain === "all" || p.chain === chain).sort((a, b) => (sort === "rate" ? b.rate - a.rate : b.money - a.money));
  if (isError && !data) return <Msg kind="err">DefiLlama isn’t answering, so there’s nothing to show. We’ll keep trying.</Msg>;
  return (
    <div className="gap">
      <div className="g2">
        <Link className="panel lift doorway" href="/app/vault"><span className="ico"><Icon name="Vault" /></span><span><b>Vaults</b><small>Pick a coin, and hold one share that grows. Works on testnet now.</small></span><Icon name="Out" /></Link>
        <Link className="panel lift doorway" href="/app/lend"><span className="ico"><Icon name="Save" /></span><span><b>Save on Venus</b><small>Lend USDC or USDT yourself. Works on testnet now.</small></span><Icon name="Out" /></Link>
      </div>
      <section className="panel">
        <div className="filters"><div className="two">
          <label><span>Chain</span><select value={chain} onChange={(e) => { setChain(e.target.value); setAll(false); }}><option value="all">All chains</option>{chains.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label><span>Sort by</span><select value={sort} onChange={(e) => setSort(e.target.value as "money" | "rate")}><option value="money">Most money in it</option><option value="rate">Highest rate</option></select></label>
        </div></div>
        <table className="stack">
          <thead><tr><th>Where</th><th>Chain</th><th>Pays now</th><th>30-day average</th><th>From rewards</th><th>Money in it</th></tr></thead>
          <tbody>
            {(all ? rows : rows.slice(0, 12)).map((p) => (
              <tr key={p.id}>
                <th scope="row"><a href={p.url} target="_blank" rel="noreferrer">{p.where} {p.symbol}</a>{(p.note || p.rwa) && <small className="under">{p.note}{p.note && p.rwa ? ". " : ""}{p.rwa ? "Real-world asset" : ""}</small>}</th>
                <td data-l="Chain">{p.chain}</td>
                <td data-l="Pays now" className="num"><b><Flash value={p.rate}>{fmtPct(p.rate)}</Flash></b></td>
                <td data-l="30-day average" className="num">{fmtPct(p.month)}</td>
                <td data-l="From rewards" className="num">{p.rewards > 0 ? fmtPct(p.rewards) : "None"}</td>
                <td data-l="Money in it" className="num">{fmtUsdCompact(p.money)}</td>
              </tr>
            ))}
            {!data && [0, 1, 2, 3, 4].map((i) => <tr key={i}><th scope="row"><Skel w={150} /></th><td colSpan={5} /></tr>)}
          </tbody>
        </table>
        {rows.length > 12 && <button type="button" className="btn line sm showall" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${rows.length}`}</button>}
        <p className="note">Real mainnet rates from DefiLlama{data ? `, read ${ago(Date.parse(data.fetchedAt) / 1000)}` : ""}. They change every day. Some need an identity check or a waiting time to leave.</p>
      </section>
    </div>
  );
}

function Loops() {
  const venus = useVenusRates();
  const r = venus.data?.USDC;
  const two = r ? loopApy(2, r.supply, r.borrow) : null;
  return (
    <div className="g2 even">
      <section className="panel gap s">
        <div className="sh"><h2>Multiply on Venus</h2><StatusTag s="Testnet" /></div>
        <Drawing svg={Art.icon.loop()} className="next-art" />
        {r && two !== null ? <Msg kind={two < r.supply ? "warn" : ""} icon={<Icon name={two < r.supply ? "Warning" : "Info"} />}><b>{two < 0 ? `At twice your money, you’d lose ${fmtPct(-two)} a year today.` : `At twice your money, you’d earn ${fmtPct(two)} a year today.`}</b> Plain saving pays {fmtPct(r.supply)}.</Msg> : <p>{venus.isError ? "Venus’s rates are unavailable right now." : <Skel w={220} />}</p>}
        <p>We take the loan’s cost away first, so you see what’s left for you.</p>
        <p>You can also buy more BTC, SOL or BNB with a loan. That’s a bet on the price, not income.</p>
        <Link className="btn full" href="/app/loop"><Icon name="Loop" />Open Multiply</Link>
      </section>
      <section className="panel gap s">
        <div className="sh"><h2>Multiply a fixed rate</h2><StatusTag s="Coming next" /></div>
        <ol className="does">
          <li><b>Buy a fixed rate</b><p>Your return is set until the end date.</p></li>
          <li><b>Borrow against it</b><p>The loan costs a floating rate.</p></li>
          <li><b>Buy more, up to a limit</b><p>You keep the gap between the two, on more money.</p></li>
          <li><b>A stop you choose</b><p>If the loan starts to cost more than you earn, we warn you before the lender can sell.</p></li>
        </ol>
        <p className="note">It needs mainnet, an outside audit, and a lender that accepts fixed-rate tokens.</p>
      </section>
    </div>
  );
}

const Limits = () => (
  <div className="g2 even">
    <section className="panel gap s">
      <div className="sh"><h2>Limit orders</h2><StatusTag s="Coming next" /></div>
      <ol className="does">
        <li><b>Name your rate</b><p>“Buy when sUSDe pays 6% fixed.”</p></li>
        <li><b>Your money stays put</b><p>It sits in your wallet until the order fills.</p></li>
        <li><b>Sealed until it fills</b><p>Nobody sees your price and trades ahead of you.</p></li>
      </ol>
    </section>
    <section className="panel gap s">
      <div className="sh"><h2>Buy, sell and rewards</h2><StatusTag s="Coming next" /></div>
      <ol className="does">
        <li><b>Sell before the end date</b><p>See the price first, and what leaving early costs.</p></li>
        <li><b>All your rewards in one list</b><p>From every market you’re in, with one claim.</p></li>
      </ol>
      <p><Link className="btn line sm" href="/app/tools">See planned alerts</Link></p>
    </section>
  </div>
);

function ShariahSide() {
  const { funds } = useFunds();
  const fund = deployment.funds.find((f) => fundMeta(f.key).shelf === "shariah");
  const s = funds.find((f) => f.key === fund?.key);
  return (
    <div className="gap">
      <div className="g2 even">
        {fund && (
          <Link className="cert fund" href={`/app/funds/${fund.key}`}><div className="in">
            <Iso name="shariah" size={92} /><span className="d h25">{fund.name}</span><span className="note">{fund.market}. {RUN_BY}.</span>
            <span className="tags"><StatusTag s="Testnet" /><Tag kind="shariah">Shariah</Tag></span>
            <Kv rows={[["Unit price", s?.nav ? fmtAmount(s.nav, 18, 4) : <Skel key="n" />], ["How you earn", "The unit price rises"], ["Buying", s?.nav === undefined ? "—" : s.stale ? "Paused, price too old" : "Open"]]} />
          </div></Link>
        )}
        <div className="cert fund"><div className="in">
          <Iso name="shariah" size={92} /><span className="d h25">Shariah Cash Vault</span><span className="note">Needs a licensed manager.</span>
          <span className="tags"><StatusTag s="Planned" /></span>
          <Kv rows={[["It would hold", "Shariah money market units"], ["How you’d earn", "Fund profit, not interest"], ["Buying", "Not open"]]} />
        </div></div>
      </div>
      <Msg icon={<Icon name="Info" />}>None of the fixed or floating markets on the conventional side carries a Shariah label, so none is shown here. A product joins this side only when its licensed manager and Shariah adviser say so. {SHORT} doesn’t decide.</Msg>
    </div>
  );
}

export function YieldScreen() {
  const params = useSearchParams(), router = useRouter();
  const wanted = params.get("m");
  const prefs = usePrefs();
  const [chosen, setSide] = useState<"conv" | "shariah" | null>(null);
  const side = chosen ?? (prefs.side === "shariah" ? "shariah" : "conv");
  const [tab, setTab] = useState<Tab>("fixed");
  const asked = params.get("tab");
  useEffect(() => {
    if (wanted) { setSide("conv"); setTab("fixed"); }
    else if (TABS.some(([t]) => t === asked)) { setSide("conv"); setTab(asked as Tab); }
  }, [wanted, asked]);
  return (
    <div className="gap">
      <Choice label="Side" value={side} onChange={setSide} options={[["conv", "Conventional"], ["shariah", "Shariah"]] as const} />
      {side === "shariah" ? <ShariahSide /> : (
        <>
          <WeekPicks onFixed={(id) => router.push(`/app/yield?m=${id}`, { scroll: false })} />
          <div>
            <div className="ways" role="group" aria-label="Ways to earn" data-guide="yield-ways">{TABS.map(([t, label]) => <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)}>{label}{t === "limit" && <small>Next</small>}</button>)}</div>
            <p className="wayline">{WHAT[tab]}</p>
          </div>
          {tab === "floating" ? <Floating /> : tab === "loop" ? <Loops /> : tab === "limit" ? <Limits /> : <Markets key={tab} tab={tab} wanted={tab === "fixed" ? wanted : null} />}
        </>
      )}
      <section className="panel why"><h2>Why look here and not on each app?</h2>
        <ul className="reasons">
          <li><Icon name="Eye" /><span><b>What you’d get back, first</b>We quote the real amount after fees. If you’d lose money getting in, we say so.</span></li>
          <li><Icon name="Merge" /><span><b>One list, nine chains</b>Fixed rates, floating rates and funds side by side, with Shariah kept apart.</span></li>
          <li><Icon name="Lock" /><span><b>Your amounts, sealed</b>{LIVE ? "For USDT and fund units, so nobody can follow your money." : "Coming next for USDT and fund units, so nobody can follow your money."}</span></li>
        </ul>
        <WhyTable />
      </section>
    </div>
  );
}
