"use client";
import { type CSSProperties, useState } from "react";
import { erc20Abi } from "@/lib/abi";
import { fmtPct, parseAmount } from "@/lib/format";
import { askQuote, inOther, leastFrom, loanFor, ONE_CLICK, oneClickAbi, type Play, PLAYS, roomToSale, salePrice, sideOf, SWAP_FEE } from "@/lib/leverage";
import { useCoins, useVenusRates } from "@/lib/live";
import { usePress } from "@/lib/look";
import { back, endRule, fallToAct, letHelper, limitsFor, LOOP_AUTO, ruleFirst, setRule } from "@/lib/loopKeep";
import { afterMove, dropToSale, inDollars, maxTimes, ONE_BAD_DAY } from "@/lib/multiply";
import { usePrefs } from "@/lib/prefs";
import { coinsOf, dollars, useLoop } from "@/lib/useLoop";
import { useLoopAuto, useOneClick } from "@/lib/useOneClick";
import { type Choice as Ask, type Step, useTx } from "@/lib/useTx";
import { doneByHand } from "@/lib/watch";
import { COMPTROLLER, comptrollerAbi, loopApy, toUsd, VENUS, VENUS_DECIMALS } from "@/lib/venus";
import { FromTo } from "./FromTo";
import { Icon } from "./icons";
import { letOneClick } from "./MyLoop";
import { Swipe, SwipeLater } from "./Swipe";
import { TxNote } from "./TxNote";
import { AmountField, Choice, Kv, Mine, Msg, Skel, StatusTag } from "./ui";
import { plain, TestTokenButton, units, usd } from "./venusParts";

export type PlayForm = { coin: Play; times: number; text: string };
const money = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** What your own money becomes when the coin moves. The red part of the line is where the lender has already sold. */
export function IfItMoves({ coin, times, sale, price, put, extra = 10, who = "Venus" }: { coin: string; times: number; sale: number; price: number; put: number; extra?: number; who?: string }) {
  const [move, setMove] = useState(10), far = 70, drop = dropToSale(times, sale), mine = afterMove(times, move, sale), sold = price * (1 - drop / 100);
  return (
    <>
      <div className="field">
        <label htmlFor="ifmove">{move === 0 ? `If ${coin} stays at` : `If ${coin} ${move > 0 ? "rises" : "falls"} ${Math.abs(move)}%, to`} ${inDollars(price * (1 + move / 100))}</label>
        <input id="ifmove" className="risky" style={{ "--sold": `${(Math.max(0, far - drop) / (2 * far)) * 100}%` } as CSSProperties} type="range" min={-far} max={far} step={1} value={move} onChange={(e) => setMove(Number(e.target.value))} aria-valuetext={`${move}%${mine === null ? `, ${who} would have sold` : ""}`} />
        <span className="ends"><span>−{far}%</span><span>Today</span><span>+{far}%</span></span>
      </div>
      <div className="getback" aria-live="polite">
        {mine === null ? <><span>Before that, at ${inDollars(sold)}</span><b className="d">{who} sells your {coin}</b><span className="down">It repays the loan, and up to {extra}% on top is lost</span></>
          : <><span>${money(put)} of your own would become</span><b className="d num">${money(put * mine)}</b><span>With no loan, ${money(put * (1 + move / 100))}</span></>}
      </div>
      {drop < ONE_BAD_DAY && <p className="note down"><Icon name="Warning" />{coin} can fall {drop.toFixed(0)}% in a day. Fewer times is safer.</p>}
    </>
  );
}

/** The part that works today: open a loop with test coins, in one transaction, through Venus's own contract. */
export function OneClick({ play, setPlay }: { play: PlayForm; setPlay: (p: PlayForm) => void }) {
  const { coin, text } = play, { v, usdc, held, others, owes } = useLoop(), one = useOneClick(), auto = useLoopAuto(), { autoMove, rangeCost } = usePrefs(), tx = useTx(), press = usePress(), rates = useVenusRates(), real = useCoins(), [picked, setPicked] = useState<boolean | null>(null), on = picked ?? autoMove;
  const m = coin === "USDC" ? usdc : v.coins[coin], top = v.ready ? maxTimes(Number(m.factor) / 1e18) : 3.5, times = Math.min(play.times, top), ready = v.ready && one.ready;
  const amount = parseAmount(text, VENUS_DECIMALS), loan = amount ? loanFor(amount, times) : 0n, spend = (amount ?? 0n) + loan;
  const fair = coin !== "USDC" && ready ? inOther(spend, usdc.price, m.price) : 0n, gets = (fair * BigInt(Math.round((100 - SWAP_FEE) * 10))) / 1000n, cost = coin === "USDC" ? 0n : (toUsd(spend, usdc.price) * BigInt(SWAP_FEE * 10)) / 1000n;
  const sold = coin !== "USDC" && amount && ready ? salePrice(v.debtUsd + toUsd(loan, usdc.price), others, m.supplied + gets, m.sale) : null, room = roomToSale(m.price, sold);
  /** The rule for the loop as it will be, with what's already in it. Nothing to keep when no price fall can lead to a sale. */
  const then = coin === "USDC" || !v.ready ? null : amount ? room : dropToSale(times, Number(m.sale) / 1e18), next = limitsFor(then), rule = auto.live && auto.rule!.coin === coin ? auto.rule! : null;
  const has = toUsd(m.supplied + gets, m.price), left = has - v.debtUsd - toUsd(loan, usdc.price), means = coin !== "USDC" && next ? LOOP_AUTO.means(coin, fallToAct(then!, next.act), back(others > 0n ? null : amount && left > 0n ? Number(has) / Number(left) : times), rangeCost) : "";
  const signs = 1 + (one.allowed ? 0 : 1) + (amount && one.allowance >= amount ? 0 : 1);
  const r = rates.data?.USDC, yearly = r ? loopApy(times, r.supply, r.borrow) : null;
  const truth = coin === "USDC" ? null : (real.data?.quotes.find((q) => q.ticker === coin)?.price ?? null), here = Number(m.price) / 1e18;
  const other = held.find((c) => c !== coin);
  const clash = !v.ready ? null : other ? `Close your ${other} loop first. Venus counts all your loans together, so one loop at a time keeps it clear.` : coin !== "USDC" && !held.length && owes ? `You already owe ${units(usdc.debt)} USDC on Venus. Repay it first, so this loan stays easy to follow.` : null;
  const problem = clash ?? (!amount || !ready ? null : amount > usdc.wallet ? `You have ${units(usdc.wallet)} USDC in your wallet.` : coin !== "USDC" && gets > one.stock[coin] ? `Venus’s test swap has only ${coinsOf(one.stock[coin], coin)} ${coin} left to sell. Try less${coin === "BTC" ? "" : ", or try BTC"}.` : null);
  const edit = (p: Partial<PlayForm>) => { setPlay({ ...play, ...p }); tx.reset(); };

  const go = async () => {
    if (!amount) return;
    const market = sideOf(coin).vToken, loanAt = VENUS.USDC.vToken;
    const steps: Step[] = [
      ...(one.allowance >= amount ? [] : [{ label: `Approve ${units(amount)} USDC`, call: { address: VENUS.USDC.underlying, abi: erc20Abi, functionName: "approve", args: [ONE_CLICK, amount] } } as Step]),
      ...(one.allowed ? [] : [letOneClick("Permission only. It can borrow and take out on Venus for you, and only when you ask it to. You can take it back.")]),
      coin === "USDC"
        ? { label: `Borrow ${units(loan)} USDC and save it all`, call: { address: ONE_CLICK, abi: oneClickAbi, functionName: "enterSingleAssetLeverage", args: [market, amount, loan] } }
        : { label: `Borrow ${units(loan)} USDC and buy ${coin}`, wait: "Asking Venus for a price…", early: one.allowed && one.allowance >= amount, call: async () => { const q = await askQuote("USDC", coin, spend, fair); return { address: ONE_CLICK, abi: oneClickAbi, functionName: "enterLeverageFromBorrow", args: [market, loanAt, amount, loan, leastFrom(fair), q.data] }; } },
    ];
    // Asked again in the window. A rule from an earlier loop mustn't act on this one, so it's changed or ended before this one opens.
    const first = !!next && ruleFirst(!!rule, held.includes(coin as never) ? roomToSale(m.price, salePrice(v.debtUsd, others, m.supplied, m.sale)) : null, next);
    const choice: Ask | undefined = auto.helper && coin !== "USDC" && next ? {
      on, name: LOOP_AUTO.name, yes: [LOOP_AUTO.yes, means], no: [LOOP_AUTO.no, LOOP_AUTO.byHand], picked: setPicked, done: `Your loop is open. If ${coin} falls close to a sale, Bulan makes the loan smaller.`,
      first: first ? [setRule(auto.helper, coin, next, rangeCost, true)] : [], without: rule ? [endRule(auto.helper)] : [],
      steps: first ? [] : [...(auto.allowed ? [] : [letHelper(auto.helper)]), setRule(auto.helper, coin, next, rangeCost, !!rule)],
    } : undefined;
    if (await doneByHand(async () => { const ok = await tx.runAll(steps, { title: `Open a ${times.toFixed(1)}× ${coin} loop`, done: "Your loop is open.", choice }); await Promise.all([v.refetch(), one.refetch(), auto.refetch()]); return ok; })) setPlay({ ...play, text: "" });
  };
  const takeBack = async () => { await tx.runAll([{ label: "Take back the permission", note: "Venus’s one-click contract can’t act for you after this.", call: { address: COMPTROLLER, abi: comptrollerAbi, functionName: "updateDelegate", args: [ONE_CLICK, false] } }], { done: "It can’t act for you any more." }); await one.refetch(); };

  return (
    <section className="panel gap s pick" aria-label="One-click Multiply, on testnet" data-form data-guide="loop-form">
      <div className="pickhead"><div><h2>{coin}/<wbr />USDC</h2><p>{coin === "USDC" ? "Save and borrow the same coin" : `Buy ${coin} with a USDC loan`}, on Venus’s testnet</p></div><StatusTag s="Testnet" /></div>
      {(v.isError || one.isError) && <Msg kind="err">Couldn’t read your position from Venus. We’ll keep trying.</Msg>}
      <Choice label="Coin" value={coin} onChange={(c) => edit({ coin: c })} options={PLAYS.map((p) => [p, p] as const)} />
      <AmountField id="loop-amt" label="Your own money" unit="USDC" value={text} onChange={(t) => edit({ text: t })} onPart={(p) => edit({ text: plain((usdc.wallet * BigInt(p)) / 100n) })} disabled={!v.ready || tx.busy} hint={v.ready ? <Mine>In your wallet: {units(usdc.wallet)} USDC</Mine> : "Reading your balance…"} />
      <div className="field">
        <label htmlFor="times">{times.toFixed(1)} times your money</label>
        <input id="times" type="range" min={1.1} max={top} step={0.1} value={times} disabled={!v.ready || tx.busy} onChange={(e) => edit({ times: Number(e.target.value) })} aria-valuetext={`${times.toFixed(1)} times`} />
      </div>
      {!v.ready ? <Skel w={220} /> : coin !== "USDC" ? (
        <>
          <IfItMoves coin={coin} times={times} sale={Number(m.sale) / 1e18} price={here} put={amount ? Number(amount) / 1e6 : 100} />
          {truth !== null && Math.abs(here / truth - 1) > 0.03 && <p className="note">{coin} costs {inDollars(here)} here because Venus sets its own price on testnet. The real one is {inDollars(truth)}.</p>}
          <Kv rows={[
            ["You’d hold", amount ? `${coinsOf(m.supplied + gets, coin)} ${coin}` : "—"],
            ["You’d owe", amount ? `${units(usdc.debt + loan)} USDC` : "—"],
            ["Swap cost, once", amount ? `About ${usd(cost)}` : `About ${SWAP_FEE}%`],
            [`Venus sells if ${coin} falls`, amount ? (room === null ? "Your other savings cover it" : `${room.toFixed(1)}%, to $${dollars(sold!)}`) : `${dropToSale(times, Number(m.sale) / 1e18).toFixed(1)}%`],
          ]} />
          {truth !== null && Math.abs(here / truth - 1) > 0.05 && <p className="note">Venus’s testnet says {coin} costs ${inDollars(here)}. Really, it’s ${inDollars(truth)}.</p>}
        </>
      ) : (
        <>
          <Kv rows={[["You’d save", amount ? `${units(usdc.supplied + spend)} USDC` : "—"], ["You’d owe", amount ? `${units(usdc.debt + loan)} USDC` : "—"], ["A price fall", "Can’t hurt it. Both sides are USDC"]]} />
          {yearly !== null && r && <Msg kind={yearly < r.supply ? "warn" : ""} icon={<Icon name={yearly < r.supply ? "Warning" : "Info"} />}><b>{yearly < 0 ? `At today’s real rates this loses ${fmtPct(-yearly)} a year.` : `At today’s real rates this earns ${fmtPct(yearly)} a year.`}</b> Plain saving earns {fmtPct(r.supply)}.</Msg>}
        </>
      )}
      <FromTo to="loop" name="Venus" />
      {coin !== "USDC" && (auto.helper ? next && <Swipe on={on} set={setPicked} name={LOOP_AUTO.name} yes={LOOP_AUTO.yes} no={LOOP_AUTO.no} disabled={tx.busy} guide="loop-auto">{on ? means : LOOP_AUTO.byHand}</Swipe> : <SwipeLater guide="loop-auto">Until then, Bulan tells you when your loan is close to its limit.</SwipeLater>)}
      {problem && <Msg kind="err">{problem}</Msg>}
      <button className="btn full" {...press(!!ready && !!amount && !problem && !tx.busy, go)}><Icon name="Loop" />{tx.busy ? "Working…" : "Open it"}</button>
      <TxNote state={tx.state} success="Done. Your loop is open." />
      {v.ready && usdc.wallet === 0n && <TestTokenButton asset="USDC" onDone={() => v.refetch()} />}
      <p className="note">You’ll sign {signs === 1 ? "once" : `${signs} times`}. The last one borrows, {coin === "USDC" ? "" : "buys "}and saves together, or does nothing at all.</p>
      {one.allowed && !held.length && !owes && <p className="note">Venus’s one-click contract may act for you. <button type="button" className="textbtn" disabled={tx.busy} onClick={takeBack}>Take that back</button></p>}
    </section>
  );
}
