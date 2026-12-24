"use client";
import { useState } from "react";
import { approveStep, plain, TestTokenButton, units, venusStep } from "@/components/venusParts";
import { TxNote } from "@/components/TxNote";
import { Icon } from "@/components/icons";
import { AmountField, Kv, Msg, Skel, StatusTag } from "@/components/ui";
import { useFill } from "@/lib/fill";
import { fmtPct, parseAmount } from "@/lib/format";
import { useVenusRates } from "@/lib/live";
import { useTx, type Step } from "@/lib/useTx";
import { useVenus } from "@/lib/useVenus";
import { COMPTROLLER, comptrollerAbi, fromUsd, loopApy, loopPlan, ONE, unwindPlan, VENUS, VENUS_DECIMALS } from "@/lib/venus";

const ASSET = "USDC" as const; // same token both ways, so no swap and no price risk between two coins

/** The part that works today: a USDC loop on Venus, with test tokens. */
export function LoopPractice() {
  const [times, setTimes] = useState(2);
  const [input, setInput] = useState("");
  const [agree, setAgree] = useState(false);
  const v = useVenus();
  const rates = useVenusRates();
  const tx = useTx();
  useFill("/app/loop", (f) => { if (f.times) setTimes(f.times); setInput(f.amount ?? ""); tx.reset(); });
  const m = v.markets[ASSET];
  const r = rates.data?.[ASSET];

  const amount = parseAmount(input, VENUS_DECIMALS);
  const extra = amount ? (amount * BigInt(Math.round((times - 1) * 10))) / 10n : 0n;
  const room = amount ? fromUsd(v.availableUsd + v.idleUsd, m.price) + (amount * m.factor) / ONE : 0n;
  const plan = amount && v.ready ? loopPlan(room, extra, m.factor) : null;
  const signatures = plan ? (m.allowance >= amount! + extra ? 0 : 1) + 1 + (m.entered ? 0 : 1) + plan.length * 2 : null;
  const result = r ? loopApy(times, r.supply, r.borrow) : null;
  const worse = r && result !== null && times > 1 && result < r.supply;
  const problem = !amount ? null : amount > m.wallet ? `You have ${units(m.wallet)} ${ASSET} in your wallet.` : plan === null ? "That’s more than your limit allows. Try fewer rounds." : null;
  const undo = v.ready && m.debt > 0n ? unwindPlan(m.supplied, m.debt, fromUsd(v.availableUsd, m.price), m.factor) : null;

  const start = async () => {
    if (!amount || !plan) return;
    const steps: Step[] = [
      ...approveStep(m, amount + extra),
      venusStep(ASSET, `Save ${units(amount)} ${ASSET}`, "mint", amount),
      ...(m.entered ? [] : [{ label: "Use your savings as backing", venus: true, call: { address: COMPTROLLER, abi: comptrollerAbi, functionName: "enterMarkets", args: [[VENUS[ASSET].vToken]] } } as Step]),
      ...plan.flatMap((x) => [venusStep(ASSET, `Borrow ${units(x)} ${ASSET}`, "borrow", x), venusStep(ASSET, `Save ${units(x)} ${ASSET}`, "mint", x)]),
    ];
    if (await tx.runAll(steps, { title: `Open a ${times}× loop with ${units(amount)} ${ASSET}`, done: "Your loop is open." })) setInput("");
    await v.refetch();
  };
  const unwind = async () => {
    if (!undo) return;
    // Interest grows while you sign, so the last round takes out a touch more and repays exactly what is owed.
    const spare = m.debt / 1000n + 1n;
    let left = m.supplied;
    const steps: Step[] = [
      ...approveStep(m, m.debt + spare),
      ...undo.flatMap((x, i) => {
        const last = i === undo.length - 1;
        const take = last && x + spare <= left ? x + spare : x;
        left -= take;
        return [venusStep(ASSET, `Take out ${units(take)} ${ASSET}`, "redeemUnderlying", take), venusStep(ASSET, last ? "Repay what’s left" : `Repay ${units(x)} ${ASSET}`, "repayBorrow", last && take > x ? 2n ** 256n - 1n : x)];
      }),
    ];
    await tx.runAll(steps, { title: "Unwind the loop and repay it all", done: "Your loop is closed and the loan is repaid." });
    await v.refetch();
  };

  return (
    <div className="gap">
      {v.isError && <Msg kind="err">Couldn’t read your position from Venus. We’ll keep trying.</Msg>}
      <div className="g2">
        <section className="panel gap s" data-form>
          <div className="sh"><h2>Practise with test tokens</h2><StatusTag s="Testnet" /></div>
          <p>This one saves USDC and borrows USDC, so nothing is swapped. Each round adds savings and a loan.</p>
          <AmountField id="loop-amt" label="Your own money" unit={ASSET} value={input} onChange={(x) => { setInput(x); tx.reset(); }} onMax={() => setInput(plain(m.wallet))} disabled={!v.ready || tx.busy} hint={v.ready ? `In your wallet: ${units(m.wallet)} ${ASSET}` : "Reading your balance…"} />
          <div className="field">
            <label htmlFor="times">Total savings: {times} times your money</label>
            <input id="times" type="range" min={1.5} max={3} step={0.5} value={times} disabled={tx.busy} onChange={(e) => setTimes(Number(e.target.value))} aria-valuetext={`${times} times`} />
          </div>
          <Kv rows={[
            ["Savings after", amount ? `${units(m.supplied + amount + extra)} ${ASSET}` : "—"],
            ["Loan after", amount ? `${units(m.debt + extra)} ${ASSET}` : "—"],
            ["Times you’ll sign", signatures ?? "—"],
          ]} />
          {problem && <Msg kind="err">{problem}</Msg>}
          {worse && (
            <label className="sw"><span>I know this earns less than plain saving at today’s real rates. I’m trying it with test tokens.</span><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} /></label>
          )}
          <button className="btn full" disabled={!v.ready || !amount || !!problem || tx.busy || !r || (!!worse && !agree)} onClick={start}><Icon name="Loop" />{tx.busy ? "Working…" : "Start the loop"}</button>
          <TxNote state={tx.state} success="Done. Your loop is open." />
          {v.ready && m.wallet === 0n && m.supplied === 0n && <TestTokenButton asset={ASSET} onDone={() => v.refetch()} />}
        </section>
        <div className="gap">
          {r && result !== null ? (
            <Msg kind={worse ? "warn" : ""} icon={<Icon name={worse ? "Warning" : "Info"} />}>
              <b>{result < 0 ? `You’d lose ${fmtPct(Math.abs(result))} a year.` : `You’d earn ${fmtPct(result)} a year.`}</b>{" "}
              Saving {ASSET} earns {fmtPct(r.supply)} and borrowing it costs {fmtPct(r.borrow)}.{worse ? ` Plain saving pays more, at ${fmtPct(r.supply)}.` : ""}
            </Msg>
          ) : <Msg kind={rates.isError ? "err" : ""}>{rates.isError ? "Venus’s real rates are unavailable, so we can’t tell you if a loop pays. It’s off until they’re back." : <Skel w={220} />}</Msg>}
          <section className="panel">
            <h3>What each round does today</h3>
            {r ? [1, 1.5, 2, 2.5, 3].map((n) => {
              const y = loopApy(n, r.supply, r.borrow);
              return <div className="lbar" key={n}><span>{n === 1 ? "Save" : `${n}×`}</span><i className={y < 0 ? "neg" : ""} style={{ width: `${Math.min(100, Math.max(3, (Math.abs(y) / Math.max(r.supply, Math.abs(loopApy(3, r.supply, r.borrow)))) * 100))}%` }} /><b className="num">{y < 0 ? "−" : ""}{fmtPct(Math.abs(y))}</b></div>;
            }) : <Skel w={200} />}
            <p className="note">Many apps only show the higher number. We take the loan’s cost away first.</p>
          </section>
          {v.ready && m.debt > 0n && (
            <section className="panel gap s">
              <h3>Close your loop</h3>
              <Kv rows={[[`${ASSET} saved`, units(m.supplied)], [`${ASSET} owed`, units(m.debt)]]} />
              {undo ? <button className="btn line full" disabled={tx.busy} onClick={unwind}>Unwind and repay it all</button> : <Msg>Your savings can’t clear this loan alone. Repay some under Lend and borrow first.</Msg>}
              {undo && <p className="note">You’ll sign about {undo.length * 2 + 1} times. Your own money stays saved.</p>}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
