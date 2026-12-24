"use client";
import { type CSSProperties, useState } from "react";
import { usePublicClient } from "wagmi";
import { erc20Abi } from "@/lib/abi";
import { fmtAmount, fmtPct, parseAmount } from "@/lib/format";
import { askQuote, inOther, leastFrom, loanFor, nearlyAll, ONE_CLICK, oneClickAbi, type Play, PLAYS, repayFor, roomToSale, salePrice, sideOf, SWAP_FEE } from "@/lib/leverage";
import { useCoins, useVenusRates } from "@/lib/live";
import { afterMove, dropToSale, inDollars, maxTimes, ONE_BAD_DAY } from "@/lib/multiply";
import { useOneClick } from "@/lib/useOneClick";
import { useTx, type Step } from "@/lib/useTx";
import { useVenus } from "@/lib/useVenus";
import { COMPTROLLER, comptrollerAbi, LOOP_COINS, LOOP_IDS, type LoopCoin, loopApy, ONE, toUsd, VENUS, VENUS_ASSETS, VENUS_DECIMALS, vTokenAbi } from "@/lib/venus";
import { CHAIN } from "@/lib/wagmi";
import { FromTo } from "./FromTo";
import { Icon } from "./icons";
import { TxNote } from "./TxNote";
import { AmountField, Choice, Kv, Mine, Msg, Skel, StatusTag } from "./ui";
import { plain, TestTokenButton, units, usd } from "./venusParts";

export type PlayForm = { coin: Play; times: number; text: string };
const DIGITS: Record<LoopCoin, number> = { BTC: 8, SOL: 4, BNB: 4 }, CRUMB = ONE / 10n;
const coinsOf = (v: bigint, c: LoopCoin) => fmtAmount(v, 18, DIGITS[c]), dollars = (p: bigint) => inDollars(Number(p) / 1e18);
const money = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Your whole Venus account, seen as a loop. Venus counts all your loans together, so we only ever run one loop at a time. */
function useLoop() {
  const v = useVenus(), usdc = v.markets.USDC, worth = (c: LoopCoin) => toUsd(v.coins[c].supplied, v.coins[c].price);
  const held = LOOP_IDS.filter((c) => worth(c) > CRUMB);
  /** What your dollar savings may back, in dollars, before Venus can sell anything. */
  const others = VENUS_ASSETS.reduce((t, a) => { const m = v.markets[a]; return t + (m.entered ? (toUsd(m.supplied, m.price) * m.sale) / ONE : 0n); }, 0n);
  const owes = toUsd(usdc.debt, usdc.price) > CRUMB, open = (held.length ? held[0] : owes && usdc.supplied > 0n ? "USDC" : null) as Play | null;
  return { v, usdc, worth, held, others, owes, open };
}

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
  const { coin, text } = play, { v, usdc, held, others, owes } = useLoop(), one = useOneClick(), tx = useTx(), rates = useVenusRates(), real = useCoins();
  const m = coin === "USDC" ? usdc : v.coins[coin], top = v.ready ? maxTimes(Number(m.factor) / 1e18) : 3.5, times = Math.min(play.times, top), ready = v.ready && one.ready;
  const amount = parseAmount(text, VENUS_DECIMALS), loan = amount ? loanFor(amount, times) : 0n, spend = (amount ?? 0n) + loan;
  const fair = coin !== "USDC" && ready ? inOther(spend, usdc.price, m.price) : 0n, gets = (fair * BigInt(Math.round((100 - SWAP_FEE) * 10))) / 1000n, cost = coin === "USDC" ? 0n : (toUsd(spend, usdc.price) * BigInt(SWAP_FEE * 10)) / 1000n;
  const sold = coin !== "USDC" && amount && ready ? salePrice(v.debtUsd + toUsd(loan, usdc.price), others, m.supplied + gets, m.sale) : null, room = roomToSale(m.price, sold);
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
      ...(one.allowed ? [] : [{ label: "Let Venus’s one-click contract act for you", note: "Permission only. It can borrow and take out on Venus for you, and only when you ask it to. You can take it back.", call: { address: COMPTROLLER, abi: comptrollerAbi, functionName: "updateDelegate", args: [ONE_CLICK, true] } } as Step]),
      coin === "USDC"
        ? { label: `Borrow ${units(loan)} USDC and save it all`, call: { address: ONE_CLICK, abi: oneClickAbi, functionName: "enterSingleAssetLeverage", args: [market, amount, loan] } }
        : { label: `Borrow ${units(loan)} USDC and buy ${coin}`, wait: "Asking Venus for a price…", call: async () => { const q = await askQuote("USDC", coin, spend, fair); return { address: ONE_CLICK, abi: oneClickAbi, functionName: "enterLeverageFromBorrow", args: [market, loanAt, amount, loan, leastFrom(fair), q.data] }; } },
    ];
    if (await tx.runAll(steps, { title: `Open a ${times.toFixed(1)}× ${coin} loop`, done: "Your loop is open." })) setPlay({ ...play, text: "" });
    await Promise.all([v.refetch(), one.refetch()]);
  };
  const takeBack = async () => { await tx.runAll([{ label: "Take back the permission", note: "Venus’s one-click contract can’t act for you after this.", call: { address: COMPTROLLER, abi: comptrollerAbi, functionName: "updateDelegate", args: [ONE_CLICK, false] } }], { done: "It can’t act for you any more." }); await one.refetch(); };

  return (
    <section className="panel gap s pick" aria-label="One-click Multiply, on testnet" data-form data-guide="loop-form">
      <div className="pickhead"><div><h2>{coin}/<wbr />USDC</h2><p>{coin === "USDC" ? "Save and borrow the same coin" : `Buy ${coin} with a USDC loan`}, on Venus’s testnet</p></div><StatusTag s="Testnet" /></div>
      {(v.isError || one.isError) && <Msg kind="err">Couldn’t read your position from Venus. We’ll keep trying.</Msg>}
      <Choice label="Coin" value={coin} onChange={(c) => edit({ coin: c })} options={PLAYS.map((p) => [p, p] as const)} />
      <AmountField id="loop-amt" label="Your own money" unit="USDC" value={text} onChange={(t) => edit({ text: t })} onMax={() => edit({ text: plain(usdc.wallet) })} disabled={!v.ready || tx.busy} hint={v.ready ? <Mine>In your wallet: {units(usdc.wallet)} USDC</Mine> : "Reading your balance…"} />
      <div className="field">
        <label htmlFor="times">{times.toFixed(1)} times your money</label>
        <input id="times" type="range" min={1.1} max={top} step={0.1} value={times} disabled={!v.ready || tx.busy} onChange={(e) => edit({ times: Number(e.target.value) })} aria-valuetext={`${times.toFixed(1)} times`} />
      </div>
      {!v.ready ? <Skel w={220} /> : coin !== "USDC" ? (
        <>
          <IfItMoves coin={coin} times={times} sale={Number(m.sale) / 1e18} price={here} put={amount ? Number(amount) / 1e6 : 100} />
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
      {problem && <Msg kind="err">{problem}</Msg>}
      <button className="btn full" disabled={!ready || !amount || !!problem || tx.busy} onClick={go}><Icon name="Loop" />{tx.busy ? "Working…" : "Open it"}</button>
      <TxNote state={tx.state} success="Done. Your loop is open." />
      {v.ready && usdc.wallet === 0n && <TestTokenButton asset="USDC" onDone={() => v.refetch()} />}
      <p className="note">You’ll sign {signs === 1 ? "once" : `${signs} times`}. The last one borrows, {coin === "USDC" ? "" : "buys "}and saves together, or does nothing at all.</p>
      {one.allowed && !held.length && !owes && <p className="note">Venus’s one-click contract may act for you. <button type="button" className="textbtn" disabled={tx.busy} onClick={takeBack}>Take that back</button></p>}
    </section>
  );
}

/** The loop you have open, and the way out of it. */
export function MyLoop({ onAdd }: { onAdd: (c: Play) => void }) {
  const { v, usdc, worth, others, open } = useLoop(), one = useOneClick(), tx = useTx(), client = usePublicClient({ chainId: CHAIN.id });
  if (!v.ready || !open) return null;
  const coin = open === "USDC" ? null : open, m = coin ? v.coins[coin] : usdc, has = coin ? worth(coin) : toUsd(usdc.supplied, usdc.price), debt = toUsd(usdc.debt, usdc.price), mine = has - debt;
  const sold = coin ? salePrice(v.debtUsd, others, m.supplied, m.sale) : null, room = roomToSale(m.price, sold), times = mine > 0n ? Number((has * 100n) / mine) / 100 : null;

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
    const steps: Step[] = [...(one.allowed || (coin && usdc.debt === 0n) ? [] : [{ label: "Let Venus’s one-click contract act for you", note: "Permission only. It acts only when you ask it to.", call: { address: COMPTROLLER, abi: comptrollerAbi, functionName: "updateDelegate", args: [ONE_CLICK, true] } } as Step]), last];
    await tx.runAll(steps, { title: "Close your loop", done: coin ? (usdc.debt === 0n ? `Your ${coin} is in your wallet.` : "The loan is repaid. What’s left is in your wallet, in USDC.") : "The loan is repaid. Your own money is still saved on Venus." });
    await Promise.all([v.refetch(), one.refetch()]);
  };

  return (
    <section className="panel gap s" data-guide="loop-mine">
      <div className="sh"><h2>Your loop</h2><StatusTag s="Testnet" /></div>
      <ul className="posits"><li>
        <div className="posthead"><div><b className="d num">{times === null ? "" : `${times.toFixed(1)}× `}{open}</b><small>{usdc.debt === 0n ? "No loan left" : "With a USDC loan, on Venus"}</small></div><span className="tag on">Open</span></div>
        {coin && sold !== null && <SoldAt now={m.price} sold={sold} coin={coin} />}
        <Kv rows={[
          [coin ? "You hold" : "Saved", <Mine key="h">{coin ? `${coinsOf(m.supplied, coin)} ${coin}, ${usd(has)}` : `${units(usdc.supplied)} USDC`}</Mine>],
          ["You owe", <Mine key="o">{units(usdc.debt)} USDC</Mine>],
          ["Yours, after the loan", <Mine key="y">{mine < 0n ? "−" : ""}{usd(mine < 0n ? -mine : mine)}</Mine>],
          !!coin && usdc.debt > 0n && [`Venus sells if ${coin} falls`, room === null ? "Your other savings cover it" : `${room.toFixed(1)}%, to $${dollars(sold!)}`],
        ]} />
        {coin && usdc.debt > 0n && one.ready && inOther(m.supplied, m.price, usdc.price) > one.stock.USDC && <Msg kind="warn">Venus’s test swap has only {units(one.stock.USDC)} USDC to buy with, so this may not close in one go.</Msg>}
        <div className="twobtn"><button type="button" className="btn line sm" disabled={tx.busy} onClick={() => onAdd(open)}>Add to it</button><button type="button" className="btn sm" disabled={tx.busy} onClick={close}>{tx.busy ? "Working…" : "Close it"}</button></div>
      </li></ul>
      <TxNote state={tx.state} />
      <p className="note">{coin ? `Closing sells the ${coin}, repays the loan and sends what’s left to your wallet.` : "Closing repays the loan. Your own money stays saved."}</p>
    </section>
  );
}

/** Today's price, and the one where the lender sells. */
function SoldAt({ now, sold, coin }: { now: bigint; sold: bigint; coin: string }) {
  const at = 80, line = Math.min(at, (Number(sold) / Number(now)) * at);
  return <div className="poswhere sold" role="img" aria-label={`${coin} costs $${dollars(now)}. Venus sells at $${dollars(sold)}.`}><em style={{ width: `${line}%` }} /><i style={{ left: `${line}%`, right: 0 }} /><s style={{ left: `${line}%` }}><span>Sold at ${dollars(sold)}</span></s><b style={{ left: `${at}%` }}><span>Now ${dollars(now)}</span></b></div>;
}
