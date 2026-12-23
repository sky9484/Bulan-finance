"use client";
import { useState } from "react";
import { FaucetButton } from "@/components/FaucetButton";
import { PageHead } from "@/components/PageHead";
import { AmountField, Drawing, Kv, Msg, Skel, StatusTag } from "@/components/ui";
import { TestTokenButton } from "@/components/venusParts";
import { Art } from "@/lib/art";
import { ago } from "@/lib/format";
import { useQuote } from "@/lib/live";
import { MAX_QUOTE, MIN_QUOTE, parseQuoteAmount, routeById, ROUTES, type RouteId } from "@/lib/quotes";
import { useDebounced } from "@/lib/useDebounced";

export default function AddPage() {
  const [route, setRoute] = useState<RouteId>("sol-usdc");
  const [input, setInput] = useState("500");
  const amount = parseQuoteAmount(useDebounced(input.replace(/,/g, "").trim(), 500));
  const q = useQuote(route, amount);
  const r = routeById(route)!;
  const live = q.data?.status === "live" && q.data.route === route ? q.data : null;
  const bad = parseQuoteAmount(input.replace(/,/g, "").trim()) === null;
  const wait = q.isFetching && !live;
  const cell = (v?: string | null) => (bad ? "—" : wait ? <Skel /> : v ?? "unavailable");

  return (
    <div className="gap">
      <PageHead title="Add money" />
      <div className="g2">
        <section className="panel gap s">
          <div className="sh"><h2>From another chain</h2><StatusTag s="Live quotes" /></div>
          <div className="field"><span id="from-label">You have</span>
            <div className="chips" role="group" aria-labelledby="from-label">{ROUTES.map((x) => <button key={x.id} aria-pressed={x.id === route} onClick={() => setRoute(x.id)}>{x.symbol} on {x.chain}</button>)}</div>
          </div>
          <AmountField id="add-amt" label="Amount" unit={r.symbol} value={input} onChange={setInput} hint={`Whole amounts, from ${MIN_QUOTE} to ${MAX_QUOTE.toLocaleString("en-US")}`} />
          <Kv rows={[
            ["You’d get on BNB Chain", cell(live && `${live.amountOut} USDT`)],
            ["At least", cell(live && (live.minOut ? `${live.minOut} USDT` : "—"))],
            ["Takes about", cell(live && `${live.seconds} seconds`)],
            ["Route", "NEAR Intents"],
          ]} />
          {!bad && (q.isError || q.data?.status === "unavailable") && <Msg kind="err">{q.data?.status === "unavailable" ? q.data.error : "The quote service isn’t answering."} We’ll keep trying.</Msg>}
          <button className="btn full" disabled>Deposits open on mainnet</button>
          <p className="note">This is a real mainnet quote{live ? `, read ${ago(Date.parse(live.fetchedAt) / 1000)}` : ""}. NEAR Intents has no testnet, so we show quotes and never create a deposit address. No wallet address is sent to get them.</p>
        </section>
        <div className="gap">
          <section className="panel gap s">
            <h2>Free test tokens</h2>
            <p>They have no value. Funds use one kind of test USDT, and Venus uses its own test USDC and USDT.</p>
            <FaucetButton />
            <TestTokenButton asset="USDC" />
            <TestTokenButton asset="USDT" />
            <p className="note">You also need a little <a href="https://www.bnbchain.org/en/testnet-faucet" target="_blank" rel="noreferrer">test BNB</a> for network fees.</p>
          </section>
          <section className="panel gap s">
            <div className="sh"><h2>Make it private</h2><StatusTag s="Coming next" /></div>
            <Drawing svg={Art.step.seal()} />
            <p>Turn USDT into sealed USDT before you order, so your order never shows an amount.</p>
            <p className="note">The amount will show once, at that step.</p>
          </section>
        </div>
      </div>
    </div>
  );
}
