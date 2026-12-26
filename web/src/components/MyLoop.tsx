"use client";
import { useState } from "react";
import { usePublicClient } from "wagmi";
import { MINE, useFill } from "@/lib/fill";
import { fmtPct } from "@/lib/format";
import { askQuote, inOther, leastFrom, nearlyAll, ONE_CLICK, oneClickAbi, type Play, repayFor, roomToSale, salePrice, sideOf, SWAP_FEE } from "@/lib/leverage";
import { useVenusRates } from "@/lib/live";
import { actPrice, back, type Change, changeLoop, endRule, fallToAct, letHelper, limitsFor, LOOP_AUTO, ruleFirst, setRule, timesWith, toTimes } from "@/lib/loopKeep";
import { maxTimes } from "@/lib/multiply";
import { usePrefs } from "@/lib/prefs";
import { LATE } from "@/lib/ranges";
import { coinsOf, dollars, useLoop } from "@/lib/useLoop";
import { useLoopAuto, useOneClick } from "@/lib/useOneClick";
import { type Choice, type Say, type Step, useTx } from "@/lib/useTx";
import { COMPTROLLER, comptrollerAbi, type LoopCoin, loopApy, ONE, toUsd, VENUS, vTokenAbi } from "@/lib/venus";
import { CHAIN } from "@/lib/wagmi";
import { doneByHand } from "@/lib/watch";
import { Icon } from "./icons";
import { Swipe } from "./Swipe";
import { TxNote } from "./TxNote";
import { Kv, Mine, Msg, StatusTag } from "./ui";
import { units, usd } from "./venusParts";

const dayOf = (s: number) => new Date(s * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
/** Venus's own contract needs this once, before it may change a loop for you. */
export const letOneClick = (note: string): Step => ({ label: "Let Venus’s one-click contract act for you", note, call: { address: COMPTROLLER, abi: comptrollerAbi, functionName: "updateDelegate", args: [ONE_CLICK, true] } });

/** The loop you have open: how far it is from a sale, who keeps an eye on it, and every way to change or close it. */
export function MyLoop({ onAdd }: { onAdd: (c: Play) => void }) {
  const l = useLoop(), { v, usdc, worth, others, open } = l, one = useOneClick(), auto = useLoopAuto(), { rangeCost } = usePrefs(), tx = useTx(), client = usePublicClient({ chainId: CHAIN.id });
  const [more, setMore] = useState(false), [asked, setAsked] = useState<boolean | null>(null);
  useFill("/app/loop" + MINE, (f) => { if (f.act !== "adjust") return "[data-guide=loop-mine]"; setMore(true); return "[data-guide=loop-mine] .adjust"; });
  if (!v.ready || !open) return null;
  const coin = open === "USDC" ? null : open, m = coin ? v.coins[coin] : usdc, sale = Number(m.sale) / 1e18, has = coin ? worth(coin) : toUsd(usdc.supplied, usdc.price), debt = toUsd(usdc.debt, usdc.price), mine = has - debt;
  const sold = coin ? salePrice(v.debtUsd, others, m.supplied, m.sale) : null, room = roomToSale(m.price, sold), times = mine > 0n ? Number((has * 100n) / mine) / 100 : null;
  /** The rule counts only for the coin it names, and only while Venus still lets the helper act. */
  const rule = coin && auto.live && auto.rule!.coin === coin ? auto.rule! : null, limits = limitsFor(room), helper = coin && usdc.debt > 0n ? auto.helper : null, on = asked ?? !!rule, fall = rule && room !== null ? fallToAct(room, rule.act) : 0, acts = rule && sold !== null ? actPrice(sold, rule.act) : null;
  const run = (steps: Step[], words: Say) => doneByHand(async () => { const ok = await tx.runAll(steps, words); await Promise.all([v.refetch(), one.refetch(), auto.refetch()]); return ok; });
  /** What it says after "so": the size it gets back to, or, with other savings behind the loan, the distance. */
  const size = (goal: number) => back(others > 0n ? null : timesWith(goal, sale));

  const turn = async (yes: boolean) => {
    if (!helper || !coin || (yes && !limits)) return;
    setAsked(yes);
    await (yes
      ? run([...(auto.allowed ? [] : [letHelper(helper)]), setRule(helper, coin, limits!, rangeCost)], { title: "Turn on auto-rebalance", done: `Done. If ${coin} falls close to the price where Venus sells, Bulan makes your loan smaller.` })
      : run([endRule(helper)], { title: "Turn off auto-rebalance", done: "Done. From now on you watch it yourself." }));
    setAsked(null);
  };
  const change = async (c: Change, to: number, then: number | null) => {
    const next = coin ? limitsFor(then) : null, first = !!next && ruleFirst(!!rule, room, next);
    const choice: Choice | undefined = helper && coin && next ? {
      on: !!rule, name: LOOP_AUTO.name, yes: [LOOP_AUTO.yes, LOOP_AUTO.means(coin, fallToAct(then!, next.act), size(next.goal), rangeCost)], no: [LOOP_AUTO.no, LOOP_AUTO.byHand],
      first: first ? [setRule(helper, coin, next, rangeCost, true)] : [], without: rule ? [endRule(helper)] : [],
      steps: first ? [] : [...(auto.allowed ? [] : [letHelper(helper)]), setRule(helper, coin, next, rangeCost, !!rule)],
    } : undefined;
    const steps = [...(one.allowed ? [] : [letOneClick("Permission only. It acts only when you ask it to.")]), { ...changeLoop(open, c, { price: m.price, loanPrice: usdc.price }, askQuote), early: one.allowed }];
    if (await run(steps, { title: `Make your ${open} loop ${to.toFixed(1)}×`, done: `Done. Your loop is ${to.toFixed(1)}× now.`, choice })) setMore(false);
  };
  const close = async () => {
    const market = sideOf(open).vToken;
    /** Read again when it's time to sign, so the figures are the ones Venus will see. */
    const now = async (at: `0x${string}`) => { const [, tokens, owed, rate] = await client!.readContract({ address: at, abi: vTokenAbi, functionName: "getAccountSnapshot", args: [v.who!] }); return { saved: (tokens * rate) / ONE, owed, tokens }; };
    const last: Step = !coin
      ? { label: "Repay the loan from your savings", wait: "", call: async () => ({ address: ONE_CLICK, abi: oneClickAbi, functionName: "exitSingleAssetLeverage", args: [market, repayFor((await now(market)).owed)] }) }
      : usdc.debt === 0n
        ? { label: `Take your ${coin} out`, venus: true, wait: "", call: async () => ({ address: market, abi: vTokenAbi, functionName: "redeem", args: [(await now(market)).tokens] }) }
        : {
            label: `Sell the ${coin} and repay the loan`, wait: "Asking Venus for a price…",
            call: async () => {
              const [a, b] = await Promise.all([now(market), now(VENUS.USDC.vToken)]), sell = nearlyAll(a.saved), fair = inOther(sell, m.price, usdc.price), q = await askQuote(coin, "USDC", sell, fair), least = leastFrom(fair), owe = repayFor(b.owed);
              return { address: ONE_CLICK, abi: oneClickAbi, functionName: "exitLeverage", args: [market, sell, VENUS.USDC.vToken, owe < least ? owe : least, least, q.data] };
            },
          };
    const steps: Step[] = [...(one.allowed || (coin && usdc.debt === 0n) ? [] : [letOneClick("Permission only. It acts only when you ask it to.")]), last];
    await run(steps, { title: "Close your loop", done: coin ? (usdc.debt === 0n ? `Your ${coin} is in your wallet.` : "The loan is repaid. What’s left is in your wallet, in USDC.") : "The loan is repaid. Your own money is still saved on Venus." });
  };

  return (
    <section className="panel gap s" data-guide="loop-mine">
      <div className="sh"><h2>Your loop</h2><StatusTag s="Testnet" /></div>
      <ul className="posits"><li>
        <div className="posthead"><div><b className="d num">{times === null ? "" : `${times.toFixed(1)}× `}{open}</b><small>{usdc.debt === 0n ? "No loan left" : "With a USDC loan, on Venus"}</small></div><span className="tag on">Open</span></div>
        {coin && sold !== null && <SoldAt now={m.price} sold={sold} acts={acts} coin={coin} />}
        {rule && auto.look && (auto.look.why === "Ready" || auto.look.why === "TooLate") && <p className="spotline"><b>{auto.look.why === "Ready" ? "Bulan steps in." : "Too close for Bulan to help."}</b> {auto.look.why === "Ready" ? `${coin} is close to the price where Venus sells. You can also make the loop smaller yourself: press Adjust.` : "Venus lets nothing out any more. Press Adjust to make the loop smaller yourself, or close it."}</p>}
        <Kv rows={[
          [coin ? "You hold" : "Saved", <Mine key="h">{coin ? `${coinsOf(m.supplied, coin)} ${coin}, ${usd(has)}` : `${units(usdc.supplied)} USDC`}</Mine>],
          ["You owe", <Mine key="o">{units(usdc.debt)} USDC</Mine>],
          ["Yours, after the loan", <Mine key="y">{mine < 0n ? "−" : ""}{usd(mine < 0n ? -mine : mine)}</Mine>],
          acts !== null && (fall > 0 ? [`Bulan steps in if ${coin} falls`, <span key="s" className="actkey">{fall.toFixed(1)}%, to ${dollars(acts)}</span>] : ["Bulan steps in", <span key="s" className="actkey">Now. {coin} is under ${dollars(acts)}</span>]),
          !!coin && usdc.debt > 0n && [`Venus sells if ${coin} falls`, room === null ? "Your other savings cover it" : `${room.toFixed(1)}%, to $${dollars(sold!)}`],
        ]} />
        {coin && usdc.debt > 0n && one.ready && inOther(m.supplied, m.price, usdc.price) > one.stock.USDC && <Msg kind="warn">Venus’s test swap has only {units(one.stock.USDC)} USDC to buy with, so this may not close in one go.</Msg>}
        {helper && (rule || limits) && <Swipe on={on} set={(yes) => void turn(yes)} name={LOOP_AUTO.name} yes={LOOP_AUTO.yes} no={LOOP_AUTO.no} disabled={tx.busy || !auto.ready}>{on && rule ? `Then it sells some and pays back part of the loan, so ${size(rule.goal)}. Until ${dayOf(rule.until)}.${LATE}` : on ? "Waiting for your wallet." : LOOP_AUTO.byHand}</Swipe>}
        <div className="posbtns">
          {usdc.debt > 0n && mine > 0n && <button type="button" className="btn sm" aria-expanded={more} disabled={tx.busy} onClick={() => setMore(!more)}><Icon name={more ? "Close" : "Tune"} />{more ? "Close" : "Adjust"}</button>}
          <button type="button" className="btn line sm" disabled={tx.busy} onClick={() => onAdd(open)}>Add to it</button>
          <button type="button" className="btn line sm" disabled={tx.busy} onClick={close}>{tx.busy ? "Working…" : "Close it"}</button>
        </div>
        {more && times !== null && <AdjustLoop l={l} coin={open} times={times} busy={tx.busy} change={change} signs={(one.allowed ? 1 : 2) + (rule ? 1 : 0)} stock={one.stock} />}
      </li></ul>
      <TxNote state={tx.state} />
      <p className="note">{coin ? `Closing sells the ${coin}, repays the loan and sends what’s left to your wallet.` : "Closing repays the loan. Your own money stays saved."}</p>
    </section>
  );
}

/** Another size for the loop you have, with none of your own money going in: it borrows a little more, or sells some and pays back. */
function AdjustLoop({ l, coin, times, busy, change, signs, stock }: { l: ReturnType<typeof useLoop>; coin: Play; times: number; busy: boolean; change: (c: Change, to: number, then: number | null) => Promise<void>; /** Confirmations it takes. A loop that Bulan looks after needs one more, for the new size. */ signs: number; stock: Record<Play, bigint> }) {
  const { v, usdc, others } = l, same = coin === "USDC", m = same ? usdc : v.coins[coin as LoopCoin], now = Math.round(times * 10) / 10, top = Math.max(maxTimes(Number(m.factor) / 1e18), now), rates = useVenusRates(), r = rates.data?.USDC;
  const [to, setTo] = useState(now), has = toUsd(m.supplied, m.price), debt = toUsd(usdc.debt, usdc.price), c = to === now ? null : toTimes({ coin, has, debt, price: m.price, loanPrice: usdc.price }, to), up = c?.way === "more", n = c?.amount ?? 0n;
  const bought = up ? (same ? n : (inOther(n, usdc.price, m.price) * BigInt(1000 - SWAP_FEE * 10)) / 1000n) : 0n, brings = c && !up ? (same ? n : leastFrom(inOther(n, m.price, usdc.price))) : 0n;
  const saved = up ? m.supplied + bought : m.supplied - n, owed = up ? usdc.debt + n : usdc.debt - brings, cost = same ? 0n : (toUsd(n, up ? usdc.price : m.price) * BigInt(SWAP_FEE * 10)) / 1000n;
  const sold = same || !c ? null : salePrice(v.debtUsd - debt + toUsd(owed, usdc.price), others, saved, m.sale), room = roomToSale(m.price, sold), name = coin as LoopCoin, yearly = r && c ? loopApy(to, r.supply, r.borrow) : null;
  const short = c && !same && (up ? bought > stock[coin] : brings > stock.USDC);
  return (
    <div className="adjust" data-form>
      <div className="field">
        <label htmlFor="resize">{to.toFixed(1)} times your money{c ? "" : ", as it is now"}</label>
        <input id="resize" type="range" min={1.1} max={top} step={0.1} value={to} disabled={busy} onChange={(e) => setTo(Number(e.target.value))} aria-valuetext={`${to.toFixed(1)} times`} />
        <span className="ends"><span>1.1×, safer</span><span>Now {now.toFixed(1)}×</span><span>{top.toFixed(1)}×</span></span>
      </div>
      <Kv rows={[
        [up || !c ? "You borrow" : same ? "You repay from your savings" : "You sell", c ? (up || same ? `${units(n)} USDC more`.replace(up ? "" : " more", "") : `${coinsOf(n, name)} ${coin}`) : "—"],
        ["You’d owe", c ? `${units(owed)} USDC` : "—"],
        !same && ["Swap cost, once", c ? `About ${usd(cost)}` : `About ${SWAP_FEE}%`],
        !same && [`Venus sells if ${coin} falls`, c ? (room === null ? "Your other savings cover it" : `${room.toFixed(1)}%, to $${dollars(sold!)}`) : "—"],
        same && ["At today’s real rates", yearly === null ? "—" : `${yearly < 0 ? "Loses" : "Earns"} ${fmtPct(Math.abs(yearly))} a year`],
      ]} />
      {short && <Msg kind="err">Venus’s test swap hasn’t got enough {up ? coin : "USDC"} left for that. Try a smaller change.</Msg>}
      <button type="button" className="btn full" disabled={!c || busy || !!short} onClick={() => c && void change(c, to, room)}><Icon name="Loop" />{c ? `Make it ${to.toFixed(1)}×` : "Pick another size first"}</button>
      <p className="note">{c && !up && !same ? "None of your own money goes in. Anything left over from the sale comes to your wallet. " : "None of your own money goes in. "}You’ll sign {signs === 1 ? "once" : signs === 2 ? "twice" : `${signs} times`}. The change goes through Venus’s one-click contract.</p>
    </div>
  );
}

/** Today's price, the one where the lender sells, and between them the one where Bulan steps in. */
function SoldAt({ now, sold, acts, coin }: { now: bigint; sold: bigint; acts: bigint | null; coin: string }) {
  const at = 80, spot = (p: bigint) => Math.min(at, (Number(p) / Number(now)) * at), line = spot(sold);
  return (
    <div className="poswhere sold" role="img" aria-label={`${coin} costs $${dollars(now)}. Venus sells at $${dollars(sold)}.${acts ? ` Bulan steps in at $${dollars(acts)}.` : ""}`}>
      <em style={{ width: `${line}%` }} /><i style={{ left: `${line}%`, right: 0 }} />
      {acts && <u style={{ left: `${spot(acts)}%` }} />}
      <s style={{ left: `${line}%` }}><span>Sold at ${dollars(sold)}</span></s><b style={{ left: `${at}%` }}><span>Now ${dollars(now)}</span></b>
    </div>
  );
}
