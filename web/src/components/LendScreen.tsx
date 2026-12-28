"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { FromTo } from "@/components/FromTo";
import { LiveMarkets } from "@/components/LiveMarkets";
import { CoinName } from "./CoinDot";
import { Iso } from "@/components/Marks";
import { TxNote } from "@/components/TxNote";
import { Icon } from "@/components/icons";
import { AmountField, Choice, Kv, Mine, Moonlight, Msg, Skel, StatusTag, Tag, Value } from "@/components/ui";
import { approveStep, ASSET_OPTIONS, InterestNote, plain, PriceNote, TestTokenButton, units, usd, venusStep } from "@/components/venusParts";
import { useFill } from "@/lib/fill";
import { fmtPct, parseAmount } from "@/lib/format";
import { useVenusRates } from "@/lib/live";
import { usePress } from "@/lib/look";
import { useTx, type Step } from "@/lib/useTx";
import { useVenus } from "@/lib/useVenus";
import { COMPTROLLER, comptrollerAbi, fromUsd, limitUsed, LOOP_IDS, ONE, toUsd, VENUS, VENUS_ASSETS, VENUS_DECIMALS, type VenusAsset } from "@/lib/venus";

/** We stop at 90% of Venus's limit. Past 100%, Venus can sell savings to repay the loan. */
const CAP = 90n;
const ACTS = [["save", "Save"], ["out", "Take out"], ["borrow", "Borrow"], ["repay", "Repay"]] as const;
type Act = (typeof ACTS)[number][0];
const WORDS: Record<Act, { title: string; button: string; done: string }> = {
  save: { title: "Save and earn interest", button: "Save it", done: "Saved. The receipt is in your wallet." },
  out: { title: "Take savings out", button: "Take it out", done: "It’s back in your wallet." },
  borrow: { title: "Borrow against your savings", button: "Borrow it", done: "Borrowed. It’s in your wallet." },
  repay: { title: "Pay your loan back", button: "Repay it", done: "Repaid." },
};

/** Saving and borrowing are two halves of one position on Venus, so they share one screen. */
export function LendScreen() {
  const asked = useSearchParams().get("do");
  const [act, setAct] = useState<Act>(ACTS.some(([a]) => a === asked) ? (asked as Act) : "save");
  const [asset, setAsset] = useState<VenusAsset>(asked === "borrow" || asked === "repay" ? "USDT" : "USDC");
  const [input, setInput] = useState("");
  const v = useVenus();
  const rates = useVenusRates();
  const tx = useTx(), press = usePress();
  const m = v.markets[asset];
  const loan = act === "borrow" || act === "repay";
  const coins = LOOP_IDS.reduce((t, c) => { const worth = toUsd(v.coins[c].supplied, v.coins[c].price); return worth > 10n ** 16n ? t + worth : t; }, 0n);

  // Savings that back a loan can only leave as far as the limit allows.
  const free = !m.entered || v.debtUsd === 0n || m.factor === 0n ? m.supplied : fromUsd((v.availableUsd * ONE) / m.factor, m.price);
  const limit = v.limitUsd + v.idleUsd;
  const roomUsd = (limit * CAP) / 100n > v.debtUsd ? (limit * CAP) / 100n - v.debtUsd : 0n;
  const least = (...xs: bigint[]) => xs.reduce((a, b) => (b < a ? b : a));
  const most = { save: m.wallet, out: least(m.supplied, free, m.cash), borrow: least(fromUsd(roomUsd, m.price), m.cash), repay: least(m.debt, m.wallet) }[act];
  const amount = parseAmount(input, VENUS_DECIMALS);
  const problem = !amount || amount <= most ? null : {
    save: `You have ${units(m.wallet)} ${asset} in your wallet.`,
    out: v.debtUsd > 0n && free < m.supplied ? `Your loan needs the rest as backing. You can take out up to ${units(most)} ${asset}.` : `You have ${units(m.supplied)} ${asset} saved.`,
    borrow: `We stop at ${CAP}% of your limit, which is ${units(most)} ${asset} more.`,
    repay: m.debt < amount ? `You owe ${units(m.debt)} ${asset}.` : `You have ${units(m.wallet)} ${asset} in your wallet.`,
  }[act];
  const used = limitUsed(v.debtUsd, limit);
  const after = loan && amount && v.ready ? limitUsed(act === "borrow" ? v.debtUsd + toUsd(amount, m.price) : v.debtUsd - toUsd(least(amount, m.debt), m.price), limit) : null;
  const rate = rates.data?.[asset][loan ? "borrow" : "supply"];
  const year = amount && rate !== undefined ? `${((Number(amount) / 1e6) * (rate / 100)).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${asset}` : "—";

  const change = (f: () => void) => { f(); setInput(""); tx.reset(); };
  useFill("/app/lend", (f) => { const a = ACTS.find(([x]) => x === f.act)?.[0]; if (a) setAct(a); if (f.coin === "USDC" || f.coin === "USDT") setAsset(f.coin); setInput(f.amount ?? ""); tx.reset(); });
  const go = async () => {
    if (!amount) return;
    let steps: Step[];
    if (act === "save") steps = [...approveStep(m, amount), venusStep(asset, `Save ${units(amount)} ${asset}`, "mint", amount)];
    // Taking everything out goes by receipts, so no dust is left behind.
    else if (act === "out") steps = [amount === m.supplied ? venusStep(asset, `Take out all your ${asset}`, "redeem", m.receipts) : venusStep(asset, `Take out ${units(amount)} ${asset}`, "redeemUnderlying", amount)];
    else if (act === "borrow") {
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
    if (await tx.runAll(steps, { done: WORDS[act].done })) setInput("");
    await v.refetch();
  };

  return (
    <div className="gap">
      {v.isError && <Msg kind="err">Couldn’t read your savings and loan from Venus. We’ll keep trying.</Msg>}
      <div className="g2">
        <div className="gap">
          <div className="cert pcert"><div className="in">
            <Moonlight />
            <div className="sethead"><Iso name="lend" size={76} /><div><p>Saved, less owed</p><p className="big d num">{v.ready ? <Mine>{usd(v.savedUsd - v.debtUsd < 0n ? v.debtUsd - v.savedUsd : v.savedUsd - v.debtUsd)}</Mine> : v.isError ? "unavailable" : <Skel w={200} />}</p></div></div>
            <dl className="rowx">
              <div><dt>Saved</dt><dd className="num">{v.ready ? <Mine>{usd(v.savedUsd)}</Mine> : "—"}</dd></div>
              <div><dt>You owe</dt><dd className="num">{v.ready ? <Mine>{usd(v.debtUsd)}</Mine> : "—"}</dd></div>
              <div><dt>You could borrow</dt><dd className="num">{v.ready ? <Mine>{usd(roomUsd)}</Mine> : "—"}</dd></div>
            </dl>
            <div className="gap s">
              <div className="meter" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(used ?? 0)} aria-label="Borrowing limit used"><i style={{ width: `${Math.min(100, used ?? 0)}%` }} /></div>
              <p>{v.ready ? <><b className="num">{used === null ? "No borrowing limit yet." : `${used.toFixed(1)}% of your limit used.`}</b> {used === null ? "Save first, then borrow against it." : "At 100%, Venus can sell part of your savings to repay the loan."}</> : <Value v={null} loading={!v.isError} />}</p>
            </div>
            <p className="tags"><StatusTag s="Testnet" /><Tag>Conventional</Tag><Tag>On Venus, in public</Tag></p>
          </div></div>
          <section className="panel" data-guide="lend-rates">
            <h2>Rates and what’s yours</h2>
            <table className="stack">
              <thead><tr><th>Coin</th><th>Saving pays</th><th>Borrowing costs</th><th>Saved</th><th>You owe</th></tr></thead>
              <tbody>{VENUS_ASSETS.map((a) => (
                <tr key={a}>
                  <th scope="row"><CoinName sym={a} /></th>
                  <td data-l="Saving pays" className="num"><Value v={rates.data?.[a].supply} loading={rates.isLoading}>{fmtPct(rates.data?.[a].supply)} a year</Value></td>
                  <td data-l="Borrowing costs" className="num"><Value v={rates.data?.[a].borrow} loading={rates.isLoading}>{fmtPct(rates.data?.[a].borrow)} a year</Value></td>
                  <td data-l="Saved" className="num">{v.ready ? <Mine>{units(v.markets[a].supplied)}</Mine> : "—"}</td>
                  <td data-l="You owe" className="num">{v.ready ? <Mine>{units(v.markets[a].debt)}</Mine> : "—"}</td>
                </tr>
              ))}</tbody>
            </table>
            {v.ready && coins > 0n && <p className="note">Saved also counts {usd(coins)} of {LOOP_IDS.filter((c) => v.coins[c].supplied > 0n).join(" and ")} from <Link href="/app/loop?side=conv">Multiply</Link>. It backs the same loans.</p>}
            <PriceNote markets={VENUS_ASSETS.map((a) => v.markets[a])} />
            <p className="note">Rates are variable, and are Venus’s real ones on BNB Chain mainnet. Testnet markets are full of free test tokens, so your test savings earn close to nothing.</p>
          </section>
          <InterestNote />
        </div>
        <section className="panel gap s stay" data-form data-guide="lend-form">
          <h2>{WORDS[act].title}</h2>
          <Choice label="What to do" value={act} onChange={(x) => change(() => { setAct(x); if (x === "repay" && v.markets[asset].debt === 0n) setAsset(VENUS_ASSETS.find((a) => v.markets[a].debt > 0n) ?? asset); })} options={ACTS} />
          <Choice label="Coin" value={asset} onChange={(x) => change(() => setAsset(x))} options={ASSET_OPTIONS} />
          {v.ready && act === "borrow" && v.savedUsd === 0n ? (
            <Msg>You need savings first. <button type="button" className="linkish" onClick={() => change(() => { setAct("save"); setAsset("USDC"); })}>Save some USDC</button>, then come back.</Msg>
          ) : (
            <>
              <AmountField id="lend-amt" label="Amount" unit={asset} value={input} onChange={(x) => { setInput(x); tx.reset(); }} onPart={(p) => setInput(plain((most * BigInt(p)) / 100n))} disabled={!v.ready || tx.busy}
                hint={!v.ready ? "Reading your balance…" : <Mine>{{ save: `In your wallet: ${units(m.wallet)} ${asset}`, out: `You can take out: ${units(most)} ${asset}`, borrow: `You can borrow: ${units(most)} ${asset}`, repay: `You owe ${units(m.debt)} and have ${units(m.wallet)} ${asset}` }[act]}</Mine>} />
              <Kv rows={[
                act === "save" && ["Interest in a year, at today’s rate", year],
                act === "borrow" && ["Cost in a year, at today’s rate", year],
                loan && ["Limit used after", after === null ? "—" : after > 100 ? "More than all of it" : `${Math.max(0, after).toFixed(1)}%`],
                !loan && ["Take it out", "Any time, while Venus has cash"],
              ]} />
              <FromTo to="lend" name="Venus" back={act === "out" || act === "borrow"} />
              {problem && <Msg kind="err">{problem}</Msg>}
              <button className="btn full" {...press(!!v.ready && !!amount && !problem && !tx.busy, go)}><Icon name={loan ? "Borrow" : "Save"} />{tx.busy ? "Working…" : WORDS[act].button}</button>
            </>
          )}
          <TxNote state={tx.state} success={WORDS[act].done} />
          {(act === "save" || act === "repay") && <p className="note">You approve this exact amount, never an unlimited one.</p>}
          {act === "save" && v.ready && m.wallet === 0n && <TestTokenButton asset={asset} onDone={() => v.refetch()} />}
          {loan && <p className="note">You can’t borrow against fund units yet. That needs a lender who accepts them.</p>}
        </section>
      </div>
      <LiveMarkets />
    </div>
  );
}
