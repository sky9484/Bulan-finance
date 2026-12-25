"use client";
import Link from "next/link";
import { useState } from "react";
import { useAccount } from "wagmi";
import { erc20Abi } from "@/lib/abi";
import { SHORT } from "@/lib/brand";
import { explorer } from "@/lib/deployment";
import { parseAmount } from "@/lib/format";
import { useAssets } from "@/lib/live";
import { usePress } from "@/lib/look";
import { usePrefs } from "@/lib/prefs";
import { atLeast, COINS, FEE_ROOM, inTwentyMinutes, PAIRS, partner, poolPrice, ROUTER, routerAbi, type CoinId, type Pool } from "@/lib/swap";
import { useSwap } from "@/lib/useSwap";
import { useTx, type Step } from "@/lib/useTx";
import { Icon } from "./icons";
import { Iso } from "./Marks";
import { approve, num, show, SwapBox } from "./SwapBox";
import { TxNote } from "./TxNote";
import { AmountField, Mine, Msg, Skel } from "./ui";

export function SwapScreen() {
  const s = useSwap(), assets = useAssets(), [start, setStart] = useState<string | null>(null);
  const bnb = assets.data?.quotes.find((q) => q.ticker === "BNB")?.price ?? null, pools = s.data?.pools ?? [];
  return (
    <div className="gap">
      <div className="g2 swapgrid">
        <section className="panel gap s swapbox" data-form data-guide="swap-form"><SwapBox /></section>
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
            <Link className="btn line full" href="/app/money"><Icon name="Add" />Add money</Link>
          </section>
        </div>
      </div>
      <Msg icon={<Icon name="Lock" />}>The swap goes from your wallet to PancakeSwap and back. {SHORT} never touches it and takes no fee.</Msg>
    </div>
  );
}

/** Puts money in a pool. The first person sets the price, so we start it at real prices. After that the pool sets it. */
function FillPool({ a, b, p, bnb, held, allowed, onDone }: { a: CoinId; b: CoinId; p?: Pool; bnb: number | null; held?: Record<CoinId, bigint>; allowed?: Record<CoinId, bigint>; onDone: () => void }) {
  const { address } = useAccount(), { slip } = usePrefs(), tx = useTx(), press = usePress();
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
      <button type="button" className="btn full" {...press(!!x && !!y && !short && !!held && !tx.busy, go)}>{p ? "Add to this pool" : "Start this pool"}</button>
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
