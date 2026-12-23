"use client";
import Link from "next/link";
import { useState } from "react";
import { approveStep, ASSET_OPTIONS, InterestNote, plain, PriceNote, units, usd, venusStep } from "@/components/venusParts";
import { PageHead } from "@/components/PageHead";
import { TxNote } from "@/components/TxNote";
import { Icon } from "@/components/icons";
import { AmountField, Cert, Choice, Kv, Msg, Value } from "@/components/ui";
import { fmtPct, parseAmount } from "@/lib/format";
import { useVenusRates } from "@/lib/live";
import { useTx, type Step } from "@/lib/useTx";
import { useVenus } from "@/lib/useVenus";
import { COMPTROLLER, comptrollerAbi, fromUsd, limitUsed, toUsd, VENUS, VENUS_ASSETS, VENUS_DECIMALS, type VenusAsset } from "@/lib/venus";

type Mode = "borrow" | "repay";
/** We stop at 90% of Venus's limit. Past 100%, Venus can sell savings to repay the loan. */
const CAP = 90n;

export default function BorrowPage() {
  const [asset, setAsset] = useState<VenusAsset>("USDT");
  const [mode, setMode] = useState<Mode>("borrow");
  const [input, setInput] = useState("");
  const v = useVenus();
  const rates = useVenusRates();
  const tx = useTx();
  const m = v.markets[asset];
  const rate = rates.data?.[asset].borrow;

  const limit = v.limitUsd + v.idleUsd;
  const roomUsd = (limit * CAP) / 100n > v.debtUsd ? (limit * CAP) / 100n - v.debtUsd : 0n;
  const room = fromUsd(roomUsd, m.price);
  const canBorrow = room < m.cash ? room : m.cash;
  const canRepay = m.debt < m.wallet ? m.debt : m.wallet;
  const most = mode === "borrow" ? canBorrow : canRepay;
  const amount = parseAmount(input, VENUS_DECIMALS);
  const after = amount && v.ready ? limitUsed(mode === "borrow" ? v.debtUsd + toUsd(amount, m.price) : v.debtUsd - toUsd(amount < m.debt ? amount : m.debt, m.price), limit) : null;
  const problem = !amount || amount <= most ? null
    : mode === "borrow" ? `We stop at ${CAP}% of your limit, which is ${units(most)} ${asset} more.`
    : m.debt < amount ? `You owe ${units(m.debt)} ${asset}.` : `You have ${units(m.wallet)} ${asset} in your wallet.`;
  const used = limitUsed(v.debtUsd, limit);

  const change = (f: () => void) => { f(); setInput(""); tx.reset(); };
  const go = async () => {
    if (!amount) return;
    let steps: Step[];
    if (mode === "borrow") {
      const idle = VENUS_ASSETS.filter((a) => v.markets[a].supplied > 0n && !v.markets[a].entered);
      steps = [
        ...(idle.length ? [{ label: "Use your savings as backing", venus: true, call: { address: COMPTROLLER, abi: comptrollerAbi, functionName: "enterMarkets", args: [idle.map((a) => VENUS[a].vToken)] } } as Step] : []),
        venusStep(asset, `Borrow ${units(amount)} ${asset}`, "borrow", amount),
      ];
    } else {
      // Interest grows every block. To clear a loan, approve a touch more and let Venus take exactly what is owed.
      const all = amount === m.debt;
      const extra = m.debt / 1000n + 1n;
      const cover = all ? (m.debt + extra > m.wallet ? m.wallet : m.debt + extra) : amount;
      steps = [...approveStep(m, cover), venusStep(asset, all ? "Repay the whole loan" : `Repay ${units(amount)} ${asset}`, "repayBorrow", all && cover > m.debt ? 2n ** 256n - 1n : amount)];
    }
    if (await tx.runAll(steps)) setInput("");
    await v.refetch();
  };

  return (
    <div className="gap">
      <PageHead title="Borrow" />
      {v.isError && <Msg kind="err">Couldn’t read your loan from Venus. We’ll keep trying.</Msg>}
      <div className="g2">
        <div className="gap">
          <Cert>
            <h2 className="h28">Your limit</h2>
            <div className="meter" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={used ?? 0} aria-label="Limit used"><i style={{ width: `${Math.min(100, used ?? 0)}%` }} /></div>
            <p>{v.ready ? <><b className="num">{used === null ? "No limit yet." : `${used.toFixed(1)}% used.`}</b> {used === null ? "Save first, then borrow against it." : "At 100%, Venus can sell part of your savings to repay the loan."}</> : <Value v={null} loading={!v.isError} />}</p>
            <Kv rows={[
              ["Savings you can put up", v.ready ? usd(v.savedUsd) : "—"],
              ["Most Venus lets you owe", v.ready ? usd(limit) : "—"],
              ["You owe", v.ready ? usd(v.debtUsd) : "—"],
              ...VENUS_ASSETS.filter((a) => v.markets[a].debt > 0n).map((a): [string, string] => [`In ${a}`, units(v.markets[a].debt)]),
              [`${asset} costs today`, <Value key="r" v={rate} loading={rates.isLoading}>{fmtPct(rate)} a year, variable</Value>],
            ]} />
            <PriceNote markets={VENUS_ASSETS.map((a) => v.markets[a])} />
          </Cert>
          <InterestNote />
        </div>
        <section className="panel gap s">
          <h2>{mode === "borrow" ? "Borrow" : "Repay"}</h2>
          <Choice label="Direction" value={mode} onChange={(x) => change(() => setMode(x))} options={[["borrow", "Borrow"], ["repay", "Repay"]] as const} />
          <Choice label="Token" value={asset} onChange={(x) => change(() => setAsset(x))} options={ASSET_OPTIONS} />
          {v.ready && mode === "borrow" && v.savedUsd === 0n ? (
            <Msg>You need savings first. <Link href="/app/save">Save some USDC</Link>, then come back.</Msg>
          ) : (
            <>
              <AmountField id="bor-amt" label="Amount" unit={asset} value={input} onChange={(x) => { setInput(x); tx.reset(); }} onMax={() => setInput(plain(most))} disabled={!v.ready || tx.busy}
                hint={v.ready ? (mode === "borrow" ? `You can borrow: ${units(most)} ${asset}` : `You owe ${units(m.debt)} and have ${units(m.wallet)} ${asset}`) : "Reading your limit…"} />
              <Kv rows={[
                ["Limit used after", after === null ? "—" : `${Math.max(0, after).toFixed(1)}%`],
                mode === "borrow" && ["Cost in a year at today’s rate", amount && rate !== undefined ? `${((Number(amount) / 1e6) * (rate / 100)).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${asset}` : "—"],
              ]} />
              {problem && <Msg kind="err">{problem}</Msg>}
              <button className="btn full" disabled={!v.ready || !amount || !!problem || tx.busy} onClick={go}><Icon name="Borrow" />{tx.busy ? "Working…" : mode === "borrow" ? "Borrow it" : "Repay it"}</button>
            </>
          )}
          <TxNote state={tx.state} success={mode === "borrow" ? "Borrowed. It’s in your wallet." : "Repaid."} />
          <p className="note">You can’t borrow against fund units yet. That needs a lender who accepts them.</p>
        </section>
      </div>
    </div>
  );
}
