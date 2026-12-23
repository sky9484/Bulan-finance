"use client";
import { useState } from "react";
import { InterestNote, approveStep, ASSET_OPTIONS, plain, TestTokenButton, units, venusStep } from "@/components/venusParts";
import { LiveMarkets } from "@/components/LiveMarkets";
import { PageHead } from "@/components/PageHead";
import { TxNote } from "@/components/TxNote";
import { Icon } from "@/components/icons";
import { AmountField, Cert, Choice, Kv, Msg, Value } from "@/components/ui";
import { fmtPct, parseAmount } from "@/lib/format";
import { useVenusRates } from "@/lib/live";
import { useTx } from "@/lib/useTx";
import { useVenus } from "@/lib/useVenus";
import { fromUsd, ONE, VENUS_DECIMALS, type VenusAsset } from "@/lib/venus";

type Mode = "in" | "out";

export default function SavePage() {
  const [asset, setAsset] = useState<VenusAsset>("USDC");
  const [mode, setMode] = useState<Mode>("in");
  const [input, setInput] = useState("");
  const v = useVenus();
  const rates = useVenusRates();
  const tx = useTx();
  const m = v.markets[asset];
  const rate = rates.data?.[asset].supply;

  // Savings that back a loan can only leave as far as the limit allows.
  const free = !m.entered || v.debtUsd === 0n || m.factor === 0n ? m.supplied : fromUsd((v.availableUsd * ONE) / m.factor, m.price);
  const most = mode === "in" ? m.wallet : [m.supplied, free, m.cash].reduce((a, b) => (b < a ? b : a));
  const amount = parseAmount(input, VENUS_DECIMALS);
  const problem = !amount ? null : amount <= most ? null : mode === "in" ? `You have ${units(m.wallet)} ${asset} in your wallet.` : v.debtUsd > 0n && free < m.supplied ? `Your loan needs the rest as backing. You can take out up to ${units(most)} ${asset}.` : `You have ${units(m.supplied)} ${asset} saved.`;

  const change = (f: () => void) => { f(); setInput(""); tx.reset(); };
  const go = async () => {
    if (!amount) return;
    const steps = mode === "in"
      ? [...approveStep(m, amount), venusStep(asset, `Save ${units(amount)} ${asset}`, "mint", amount)]
      // Taking everything out goes by receipts, so no dust is left behind.
      : [amount === m.supplied ? venusStep(asset, "Take it all out", "redeem", m.receipts) : venusStep(asset, `Take out ${units(amount)} ${asset}`, "redeemUnderlying", amount)];
    if (await tx.runAll(steps)) setInput("");
    await v.refetch();
  };

  return (
    <div className="gap">
      <PageHead title="Save" />
      {v.isError && <Msg kind="err">Couldn’t read your savings from Venus. We’ll keep trying.</Msg>}
      <div className="g2">
        <div className="gap">
          <Cert>
            <p>Lent to Venus from your own wallet</p>
            <p className="big d num">{v.ready ? `${units(m.supplied)} ${asset}` : <Value v={null} loading={!v.isError} />}</p>
            <Kv rows={[
              [`${asset} pays today`, <Value key="r" v={rate} loading={rates.isLoading}>{fmtPct(rate)} a year, variable</Value>],
              ["Take it out", "Any time, while Venus has cash to pay"],
              ["Who can see it", "Everyone. Venus is public"],
              ["Who holds it", "Venus. The receipt sits in your wallet"],
            ]} />
            <p className="note">The rate is Venus’s real one on BNB Chain mainnet. Testnet markets are full of free test tokens, so your test savings earn close to nothing.</p>
          </Cert>
          <InterestNote />
        </div>
        <section className="panel gap s">
          <h2>{mode === "in" ? "Save more" : "Take money out"}</h2>
          <Choice label="Direction" value={mode} onChange={(x) => change(() => setMode(x))} options={[["in", "Put in"], ["out", "Take out"]] as const} />
          <Choice label="Token" value={asset} onChange={(x) => change(() => setAsset(x))} options={ASSET_OPTIONS} />
          <AmountField id="save-amt" label="Amount" unit={asset} value={input} onChange={(x) => { setInput(x); tx.reset(); }} onMax={() => setInput(plain(most))} disabled={!v.ready || tx.busy}
            hint={v.ready ? (mode === "in" ? `In your wallet: ${units(m.wallet)} ${asset}` : `You can take out: ${units(most)} ${asset}`) : "Reading your balance…"} />
          {problem && <Msg kind="err">{problem}</Msg>}
          <button className="btn full" disabled={!v.ready || !amount || !!problem || tx.busy} onClick={go}><Icon name="Save" />{tx.busy ? "Working…" : mode === "in" ? "Save it" : "Take it out"}</button>
          <TxNote state={tx.state} success={mode === "in" ? "Saved. The receipt is in your wallet." : "It’s back in your wallet."} />
          {mode === "in" && <p className="note">You approve this exact amount, never an unlimited one.</p>}
          {mode === "in" && v.ready && m.wallet === 0n && <TestTokenButton asset={asset} onDone={() => v.refetch()} />}
        </section>
      </div>
      <LiveMarkets />
    </div>
  );
}
