"use client";
import Link from "next/link";
import { useState } from "react";
import { useAccount } from "wagmi";
import { erc20Abi } from "@/lib/abi";
import { SHORT } from "@/lib/brand";
import { explorer } from "@/lib/deployment";
import { useFill } from "@/lib/fill";
import { fmtAmount, parseAmount } from "@/lib/format";
import { useAssets } from "@/lib/live";
import { usePrefs } from "@/lib/prefs";
import { atLeast, bestRoute, COIN_IDS, COINS, FEE_ROOM, HEAVY, inTwentyMinutes, PAIRS, partner, poolPrice, ROUTER, routerAbi, TOO_BIG, type CoinId, type Pool } from "@/lib/swap";
import { useSwap } from "@/lib/useSwap";
import { useTx, type Step } from "@/lib/useTx";
import { Icon } from "./icons";
import { Iso } from "./Marks";
import { TxNote } from "./TxNote";
import { AmountField, Kv, Mine, Msg, Skel } from "./ui";

const show = (v: bigint, c: CoinId, d = v > 0n && v < 10n ** BigInt(COINS[c].decimals) ? 6 : 2) => fmtAmount(v, COINS[c].decimals, d);
const plain = (v: bigint, c: CoinId) => fmtAmount(v, COINS[c].decimals, COINS[c].decimals).replace(/,/g, "").replace(/\.?0+$/, "");
const num = (n: number) => n.toLocaleString("en-US", { maximumSignificantDigits: 6 });
const approve = (c: CoinId, amount: bigint): Step => ({ label: `Approve ${show(amount, c)} ${c}`, call: { address: COINS[c].address, abi: erc20Abi, functionName: "approve", args: [ROUTER, amount] } });

export function SwapScreen() {
  const { address } = useAccount(), { slip } = usePrefs(), s = useSwap(), assets = useAssets(), tx = useTx();
  const [from, setFrom] = useState<CoinId>("tBNB"), [to, setTo] = useState<CoinId>("BUSD"), [input, setInput] = useState("");
  const [start, setStart] = useState<string | null>(null);
  const bnb = assets.data?.quotes.find((q) => q.ticker === "BNB")?.price ?? null;
  const pools = s.data?.pools ?? [], held = s.data?.held[from] ?? 0n, amount = parseAmount(input, COINS[from].decimals);
  const most = from === "tBNB" ? (held > FEE_ROOM ? held - FEE_ROOM : 0n) : held;
  const route = amount ? bestRoute(pools, from, to, amount) : null;
  const linked = !!bestRoute(pools, from, to, 10n ** BigInt(COINS[from].decimals - 3));
  const floor = route ? atLeast(route.out, slip) : 0n;
  const problem = !amount ? null : amount > most ? `You have ${show(held, from)} ${from}${from === "tBNB" ? ", and a little stays for the network fee" : ""}.` : route && route.impact > TOO_BIG ? "That’s too much for this small test pool. Try less." : null;
  const each = route && amount ? (Number(route.out) / 10 ** COINS[to].decimals) / (Number(amount) / 10 ** COINS[from].decimals) : null;
  const pick = (side: "from" | "to", c: CoinId) => {
    if (side === "from") { if (c === to) setTo(from); setFrom(c); setInput(""); } else { if (c === from) { setFrom(to); setInput(""); } setTo(c); }
  };

  useFill("/app/swap", (f) => { const a = COIN_IDS.find((c) => c === f.coin), b = COIN_IDS.find((c) => c === f.into); if (a && b && a !== b) { setFrom(a); setTo(b); } setInput(f.amount ?? ""); tx.reset(); });

  const swap = async () => {
    if (!route || !amount || !address || floor === 0n) return;
    const path = route.path.map((c) => COINS[c].address), by = inTwentyMinutes(), label = `Swap ${show(amount, from)} ${from} for ${to}`, note = `You get at least ${show(floor, to)} ${to}, or nothing happens.`;
    const at = { address: ROUTER, abi: routerAbi } as const;
    const go: Step = from === "tBNB"
      ? { label, note, call: { ...at, functionName: "swapExactETHForTokens", args: [floor, path, address, by], value: amount } as unknown as Step["call"] }
      : to === "tBNB"
        ? { label, note, call: { ...at, functionName: "swapExactTokensForETH", args: [amount, floor, path, address, by] } }
        : { label, note, call: { ...at, functionName: "swapExactTokensForTokens", args: [amount, floor, path, address, by] } };
    if (await tx.runAll([...(from !== "tBNB" && (s.data?.allowed[from] ?? 0n) < amount ? [approve(from, amount)] : []), go], { title: label, done: `Swapped. Your ${to} is in your wallet.` })) setInput("");
    void s.refetch();
  };

  return (
    <div className="gap">
      <div className="g2 swapgrid">
        <section className="panel gap s swapbox" data-form data-guide="swap-form">
          <CoinField id="swap-in" label="You pay" coin={from} onCoin={(c) => pick("from", c)}>
            <AmountField id="swap-in" label="You pay" unit={from} value={input} onChange={setInput} onMax={() => setInput(plain(most, from))} hint={<>In your wallet: <Mine>{s.data ? show(held, from) : <Skel w={50} />}</Mine> {from}</>} />
          </CoinField>
          <button type="button" className="swapturn" aria-label="Swap the two coins around" title="Swap the two coins around" onClick={() => { setFrom(to); setTo(from); setInput(route ? plain(route.out, to) : ""); }}><Icon name="Swap" /></button>
          <CoinField id="swap-out" label="You get, about" coin={to} onCoin={(c) => pick("to", c)}>
            <div className="field"><span className="fl">You get, about</span><div className="inp out" id="swap-out" aria-live="polite"><output>{route ? show(route.out, to) : "0.00"}</output><b>{to}</b></div></div>
          </CoinField>
          {!!amount && s.data && !linked && <Msg kind="warn" icon={<Icon name="Warning" />}>No pool joins {from} and {to} yet. Start one below, or pick another coin.</Msg>}
          {problem && <Msg kind="err">{problem}</Msg>}
          <Kv rows={[
            ["Price", each ? `1 ${from} = ${num(each)} ${to}` : "—"],
            ["You get at least", route ? `${show(floor, to)} ${to}` : "—"],
            ["Fee and price effect", route ? <span key="i" className={route.impact > HEAVY ? "dn" : ""}>{route.impact.toFixed(2)}%</span> : "—"],
            ["Path", route ? route.path.join(" → ") : "—"],
          ]} />
          <button type="button" className="btn full" disabled={!route || !!problem || tx.busy || !address || floor === 0n} onClick={swap}>{amount ? (route ? "Check and swap" : "No path yet") : "Enter an amount"}</button>
          <TxNote state={tx.state} success={`Swapped. Your ${to} is in your wallet.`} />
          <p className="note">If the price slips by more than {slip / 100}% before it lands, nothing happens. Change that in <Link href="/app/settings">Settings</Link>.</p>
        </section>
        <div className="gap">
          <section className="panel gap s">
            <div className="sethead"><Iso name="pools" size={48} /><h2>The pools behind it</h2></div>
            <ul className="poollist">
              {PAIRS.map(([a, b]) => {
                const p = pools.find((x) => x.a === a && x.b === b), key = `${a}/${b}`, price = p && poolPrice(p);
                const real = COINS[a].like === COINS[b].like ? 1 : bnb;
                return (
                  <li key={key}>
                    <div><b>{a} and {b}</b>{s.isLoading ? <Skel w={140} /> : p ? <small className="num">{show(p.ra, a)} {a}, {show(p.rb, b)} {b}</small> : <small>Nobody has started it yet</small>}
                      {p && price && <small className="num">1 {a} = {num(price)} {b} here{real ? `. Really about ${num(real)}` : ""}</small>}</div>
                    {!s.isLoading && <button type="button" className="linkish" aria-expanded={start === key} aria-label={`${p ? "Add to" : "Start"} the ${a} and ${b} pool`} onClick={() => setStart(start === key ? null : key)}>{p ? "Add to it" : "Start it"}</button>}
                    {p && p.mine > 0n && <TakeOut p={p} onDone={() => void s.refetch()} />}
                    {start === key && <FillPool a={a} b={b} p={p} bnb={bnb} held={s.data?.held} allowed={s.data?.allowed} onDone={() => { setStart(null); void s.refetch(); }} />}
                  </li>
                );
              })}
            </ul>
            <p className="note">These are PancakeSwap’s own testnet contracts. Test prices drift far from real ones because the coins have no value.</p>
          </section>
          <section className="panel gap s">
            <h2>Need test coins?</h2>
            <p>tUSDT and USDC are free, and tBNB comes from the BNB faucet.</p>
            <Link className="btn line full" href="/app/add"><Icon name="Add" />Add money</Link>
          </section>
        </div>
      </div>
      <Msg icon={<Icon name="Lock" />}>The swap goes from your wallet to PancakeSwap and back. {SHORT} never touches it and takes no fee.</Msg>
    </div>
  );
}

function CoinField({ id, label, coin, onCoin, children }: { id: string; label: string; coin: CoinId; onCoin: (c: CoinId) => void; children: React.ReactNode }) {
  return (
    <div className="coinfield">
      {children}
      <div className="coinpick" role="group" aria-label={`${label}: coin`} data-for={id}>{COIN_IDS.map((c) => <button key={c} type="button" aria-pressed={c === coin} title={COINS[c].what} onClick={() => onCoin(c)}>{c}</button>)}</div>
    </div>
  );
}

/** Puts money in a pool. The first person sets the price, so we start it at real prices. After that the pool sets it. */
function FillPool({ a, b, p, bnb, held, allowed, onDone }: { a: CoinId; b: CoinId; p?: Pool; bnb: number | null; held?: Record<CoinId, bigint>; allowed?: Record<CoinId, bigint>; onDone: () => void }) {
  const { address } = useAccount(), { slip } = usePrefs(), tx = useTx();
  const [input, setInput] = useState(a === "tBNB" ? "0.02" : "500");
  const x = parseAmount(input, COINS[a].decimals), y = x ? partner(a, b, x, bnb, p) : null;
  // Someone may trade between your click and the block, so an open pool needs a little room.
  const low = (v: bigint) => (p ? atLeast(v, slip) : v);
  const short = held && x && y ? ([[a, x], [b, y]] as const).find(([c, v]) => held[c] < v + (c === "tBNB" ? FEE_ROOM : 0n)) : null;
  const go = async () => {
    if (!x || !y || !address || !allowed) return;
    const by = inTwentyMinutes(), at = { address: ROUTER, abi: routerAbi } as const, label = `${p ? "Add to" : "Start"} the ${a} and ${b} pool`, note = `Puts in ${show(x, a)} ${a} and ${show(y, b)} ${b}. You can take your share out later.`;
    const last: Step = a === "tBNB"
      ? { label, note, call: { ...at, functionName: "addLiquidityETH", args: [COINS[b].address, y, low(y), low(x), address, by], value: x } as unknown as Step["call"] }
      : { label, note, call: { ...at, functionName: "addLiquidity", args: [COINS[a].address, COINS[b].address, x, y, low(x), low(y), address, by] } };
    const ok = ([[a, x], [b, y]] as const).filter(([c, v]) => c !== "tBNB" && allowed[c] < v).map(([c, v]) => approve(c, v));
    if (await tx.runAll([...ok, last], { title: label, done: p ? "Added. Your share is on this page." : "The pool is open. Anyone can swap through it now." })) onDone();
  };
  return (
    <div className="startpool gap s">
      <AmountField id={`start-${a}-${b}`} label={`Your ${a}`} unit={a} value={input} onChange={setInput} hint={y ? `With ${show(y, b)} ${b}, ${p ? "at this pool’s price" : "at real prices"}` : x ? "Waiting for BNB’s real price" : "Enter an amount"} />
      {short && <Msg kind="warn">You have <Mine>{show(held![short[0]], short[0])}</Mine> {short[0]}, and this needs {show(short[1], short[0])}.</Msg>}
      <button type="button" className="btn full" disabled={!x || !y || !!short || !held || tx.busy} onClick={go}>{p ? "Add to this pool" : "Start this pool"}</button>
      <TxNote state={tx.state} />
    </div>
  );
}

function TakeOut({ p, onDone }: { p: Pool; onDone: () => void }) {
  const { address } = useAccount(), tx = useTx(), { slip } = usePrefs();
  const mineA = p.supply ? (p.ra * p.mine) / p.supply : 0n, mineB = p.supply ? (p.rb * p.mine) / p.supply : 0n;
  const go = async () => {
    if (!address) return;
    const by = inTwentyMinutes(), at = { address: ROUTER, abi: routerAbi } as const, label = `Take your share out of ${p.a} and ${p.b}`, note = `About ${show(mineA, p.a)} ${p.a} and ${show(mineB, p.b)} ${p.b} come back to you.`;
    const [la, lb] = [atLeast(mineA, slip), atLeast(mineB, slip)];
    const last: Step = p.a === "tBNB"
      ? { label, note, call: { ...at, functionName: "removeLiquidityETH", args: [COINS[p.b].address, p.mine, lb, la, address, by] } }
      : { label, note, call: { ...at, functionName: "removeLiquidity", args: [COINS[p.a].address, COINS[p.b].address, p.mine, la, lb, address, by] } };
    const ok: Step[] = p.allowance < p.mine ? [{ label: "Approve your pool share", call: { address: p.address, abi: erc20Abi, functionName: "approve", args: [ROUTER, p.mine] } }] : [];
    if (await tx.runAll([...ok, last], { title: label, done: "Your share is back in your wallet." })) onDone();
  };
  return (
    <div className="startpool gap s">
      <p>Your share: <Mine>{show(mineA, p.a)}</Mine> {p.a} and <Mine>{show(mineB, p.b)}</Mine> {p.b}. <a href={`${explorer}/address/${p.address}`} target="_blank" rel="noreferrer">See the pool</a></p>
      <button type="button" className="btn line sm full" disabled={tx.busy} onClick={go}>Take my share out</button>
      <TxNote state={tx.state} success="Your share is back in your wallet." />
    </div>
  );
}
