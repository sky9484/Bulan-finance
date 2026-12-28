"use client";
import { useState } from "react";
import { useAccount, usePublicClient } from "wagmi";
import { bring, MINE, useFill } from "@/lib/fill";
import { useHelper } from "@/lib/helpers";
import { handMove, helpedMove, startWatching, stopWatching, tryTrade } from "@/lib/moveRange";
import { isBnb, MANAGER, managerAbi, type Pair, pairName, pairPath, type Side, shownPrice, takeFees, takeOut, trade } from "@/lib/pool3";
import { usePrefs } from "@/lib/prefs";
import { fmtPrice, type Range } from "@/lib/range";
import { AUTO, between, held, LATE, NARROW, SPOT, spotOf, symOf, tally, toEdge, tooNarrow, WHY_NOT } from "@/lib/ranges";
import { atLeast, FEE_ROOM, inTwentyMinutes } from "@/lib/swap";
import { type MyRange, useMyRanges } from "@/lib/usePool3";
import { type Call, type Step, useTx } from "@/lib/useTx";
import { doneByHand } from "@/lib/watch";
import { CHAIN } from "@/lib/wagmi";
import { AdjustRange, costOf, othersIn } from "./AdjustRange";
import { CoinPair } from "./CoinDot";
import { Icon } from "./icons";
import { Swipe } from "./Swipe";
import { TxNote } from "./TxNote";
import { Kv, Mine, StatusTag } from "./ui";

const TRADE = 10n ** 16n;
/** From here on, a move is worth thinking about. */
const DEAR = 0.01;
const same = (x: Pair, y: Pair) => x.a.address === y.a.address && x.b.address === y.b.address;
const dayOf = (s: number) => new Date(s * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/** One line at the top of a pool's page for someone with money in it, and a way straight to that money. */
export function MineHere({ pair }: { pair: Pair }) {
  const { address } = useAccount(), all = (useMyRanges().data?.all ?? []).filter((h) => same(h.pair, pair)), spots = all.map(spotOf);
  if (!address || !all.length) return null;
  return <p className="minehere" data-spot={spots.includes("out") ? "out" : spots.includes("edge") ? "edge" : "in"}><span><b>{all.length === 1 ? "You have a range here." : `You have ${all.length} ranges here.`}</b> {tally(spots)}</span><button type="button" className="btn line sm" onClick={() => bring("[data-guide=pool-mine]")}>{all.length === 1 ? "See it" : "See them"}</button></p>;
}

/** What this wallet has in price ranges: whether each one earns, what it holds, and every way to change it or take it out. */
export function MyRanges({ only }: { only?: Pair }) {
  const { address } = useAccount(), { slip, rangeCost } = usePrefs(), s = useMyRanges(), helper = useHelper("ranges"), tx = useTx(), client = usePublicClient({ chainId: CHAIN.id });
  const [open, setOpen] = useState<bigint | null>(null), [asked, setAsked] = useState<{ id: bigint; on: boolean } | null>(null);
  useFill((only ? pairPath(only) : "/app/pools") + MINE, (f) => { if (!f.id) return "[data-guide=pool-mine]"; if (f.act !== "adjust") return `[data-range="${f.id}"]`; setOpen(BigInt(f.id)); return "[data-guide=pool-mine] .adjust"; });
  const all = (s.data?.all ?? []).filter((h) => !only || same(h.pair, only)), allowed = !!s.data?.allowed;
  if (!address || !all.length) return null;
  const run = (steps: Step[], title: string, done: string) => doneByHand(async () => { const ok = await tx.runAll(steps, { title, done }); await s.refetch(); return !!ok; });
  const bundle = (args: () => `0x${string}`[]): Step["call"] => async () => ({ address: MANAGER, abi: managerAbi, functionName: "multicall", args: [args()] }) as unknown as Call;
  /** The helper does it in one go, unless that would cost more than they allow it to. By hand there's no such limit, only a warning. */
  const byHelper = (h: MyRange, to?: Range) => (helper && costOf(h, to) * 10_000 <= rangeCost ? helper : null);
  const moving = (h: MyRange, to?: Range) => { const it = byHelper(h, to); return it ? helpedMove(it, h, allowed, rangeCost, to) : handMove({ client: client as never, me: address, h, pool: h.pool, slip: Math.max(slip, 100), soon: inTwentyMinutes, cost: costOf(h, to), to, others: othersIn(h) }); };
  const move = async (h: MyRange, to?: Range) => {
    const ok = await run(moving(h, to), `Move your ${pairName(h.pair)} range`, to ? "Done. It’s at the prices you picked." : "Done. It’s around today’s price again, and it earns.");
    if (ok) setOpen(null);
    return ok;
  };
  const auto = async (h: MyRange, on: boolean) => {
    setAsked({ id: h.id, on });
    await (on ? run(startWatching(helper!, h.id, allowed, rangeCost), "Turn on auto-rebalance", "Done. If the price leaves your range, Bulan moves it back around the price.") : run(stopWatching(helper!, h.id), "Turn off auto-rebalance", "Done. From now on you move it yourself."));
    setAsked(null);
  };
  /** Somebody has to trade before a fee arrives, and on testnet nobody does. */
  const test = (h: MyRange) => {
    const from: Side = isBnb(h.pair.a) ? "a" : "b";
    return run([{ label: "Make a test trade", wait: "", call: async () => { const until = inTwentyMinutes(); return trade(h.pair, from, address, TRADE, atLeast(await tryTrade(client as never, h.pair, from, address, TRADE, until), slip), until) as unknown as Call; } }], "Make a test trade", "Done. Look at the fees again.");
  };
  const tryable = all.find((h) => h.inRange && (isBnb(h.pair.a) || isBnb(h.pair.b)));
  return (
    <section className="panel gap s" data-guide="pool-mine">
      <div className="sh"><h2>{only ? "Yours in this pool" : "Your ranges"}</h2><StatusTag s="Testnet" /></div>
      <ul className="posits wide">
        {all.map((h) => {
          const spot = spotOf(h), price = shownPrice(h.pair, h.now), fees = h.feeA > 0n || h.feeB > 0n, gap = toEdge(h, price), cost = spot === "in" ? 0 : costOf(h), { a, b } = h.pair, on = asked?.id === h.id ? asked.on : !!h.rule, more = open === h.id;
          return (
            <li key={String(h.id)} data-range={String(h.id)} data-spot={spot}>
              <div className="posthead"><CoinPair a={a.sym} b={b.sym} known={[a.known, b.known]} /><div><b>{pairName(h.pair)}</b><small className="num">{between(h.range, b.sym)}</small></div><span className={`tag spot ${spot}`}>{SPOT[spot].tag}</span></div>
              <Where r={h.range} now={price} unit={b.sym} />
              {spot !== "in" && <p className="spotline">{SPOT[spot].line}{spot === "edge" && gap < 100 ? ` It’s ${gap.toFixed(gap < 1 ? 2 : 1)}% away.` : ""}</p>}
              {h.waits && <p className="spotline"><b>{h.waits.cost !== undefined ? "Bulan is waiting." : "Bulan will move it."}</b> {h.waits.cost !== undefined ? `A move would cost about ${h.waits.cost.toFixed(1)}% now, and your limit is ${h.rule!.maxLoss / 100}%. That happens when a pool has little money in it.` : WHY_NOT[h.waits.why]}</p>}
              {!h.waits && cost >= DEAR && <p className="spotline"><b>Think before you move it.</b> This pool has little money in it, so a move costs about {(cost * 100).toFixed(1)}%. Taking it all out costs only the network fee.</p>}
              <Kv rows={[
                ["In it now", <Mine key="i">{held(h.pair, h.a, h.b)}</Mine>],
                ["Fees to collect", <Mine key="f">{fees ? held(h.pair, h.feeA, h.feeB) : "None yet"}</Mine>],
              ]} />
              {helper && !on && tooNarrow(h.range, rangeCost) ? <p className="spotline">{NARROW}</p> : helper && <Swipe on={on} set={(v) => void auto(h, v)} name={AUTO.name} yes={AUTO.yes} no={AUTO.no} disabled={tx.busy}>{on && h.rule ? `Bulan moves it back around the price if it leaves. Until ${dayOf(h.rule.until)}, and never for more than ${h.rule.maxLoss / 100}% a move.${LATE}` : AUTO.byHand}</Swipe>}
              <div className="posbtns">
                {spot !== "in" && <button className="btn sm" disabled={tx.busy} onClick={() => void move(h)}><Icon name="Undo" />Move it to today’s price</button>}
                <button className={spot === "in" ? "btn sm" : "btn line sm"} aria-expanded={more} disabled={tx.busy} onClick={() => setOpen(more ? null : h.id)}><Icon name={more ? "Close" : "Tune"} />{more ? "Close" : "Adjust"}</button>
                <button className="btn line sm" disabled={!fees || tx.busy} onClick={() => run([{ label: "Collect your fees", wait: "", call: bundle(() => takeFees(address, h)) }], "Collect your fees", "The fees are in your wallet.")}>Collect fees</button>
                <button className="btn line sm" disabled={tx.busy} onClick={() => run([{ label: "Take it all out", wait: "", call: bundle(() => takeOut({ me: address, h, now: h.now, slip: slip / 100, until: inTwentyMinutes() })) }], `Take everything out of ${pairName(h.pair)}`, "It’s all back in your wallet, fees included.")}>Take it all out</button>
              </div>
              {more && <AdjustRange key={String(h.id)} me={address} h={h} busy={tx.busy} run={run} move={(to) => move(h, to)} signs={(to) => { const n = moving(h, to).length; return n === 1 ? "Once" : `${n} times`; }} />}
            </li>
          );
        })}
      </ul>
      <TxNote state={tx.state} />
      {tryable && <div className="postrade"><p><b>Nobody trades here on their own.</b> Sell 0.01 {symOf(isBnb(tryable.pair.a) ? tryable.pair.a : tryable.pair.b)} through the {pairName(tryable.pair)} pool and watch a fee arrive.</p><button className="btn line sm" disabled={tx.busy || (s.data?.bnb ?? 0n) < TRADE + FEE_ROOM} onClick={() => test(tryable)}><Icon name="Swap" />Make a test trade</button></div>}
    </section>
  );
}

/** Where today's price is, compared with a range. The last tenth at each end is a different colour: that's when Bulan speaks up. */
function Where({ r, now, unit }: { r: Range; now: number; unit: string }) {
  const lo = r.lo <= 0 ? now / 3 : r.lo, hi = r.hi === Infinity ? now * 3 : r.hi, wide = (hi - lo) * 2, from = (lo + hi) / 2 - wide / 2, at = Math.min(97, Math.max(3, ((now - from) / wide) * 100));
  return <div className="poswhere" role="img" aria-label={`Today’s price is ${fmtPrice(now)} ${unit}, ${now >= r.lo && now <= r.hi ? "inside" : "outside"} this range.`}><i /><b style={{ left: `${at}%` }} data-end={at < 14 ? "lo" : at > 86 ? "hi" : undefined}><span>Now {fmtPrice(now)}</span></b></div>;
}
