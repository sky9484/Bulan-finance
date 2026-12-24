"use client";
import Link from "next/link";
import { useState } from "react";
import { useAccount } from "wagmi";
import { SHORT } from "@/lib/brand";
import { explorer } from "@/lib/deployment";
import { ago, fmtAmount } from "@/lib/format";
import { FREE_FEES } from "@/lib/free";
import { useQuote } from "@/lib/live";
import { useProfile } from "@/lib/profile";
import { shortSol } from "@/lib/solana";
import { MAX_QUOTE, MIN_QUOTE, parseQuoteAmount, routeById, ROUTES, type RouteId } from "@/lib/quotes";
import { useDebounced } from "@/lib/useDebounced";
import { useInside } from "@/lib/useDoor";
import { useSwap } from "@/lib/useSwap";
import { useVenus } from "@/lib/useVenus";
import { askSignIn } from "@/lib/look";
import { CopyButton } from "./CopyButton";
import { FaucetButton } from "./FaucetButton";
import { Icon } from "./icons";
import type { IsoName } from "@/lib/art";
import { Iso } from "./Marks";
import { SendOut } from "./SendOut";
import { AmountField, Kv, Mine, Msg, Skel, StatusTag } from "./ui";
import { TestTokenButton, units } from "./venusParts";

/** Your wallet is the account. This page shows its address, what's in it, and every way to fill it. */
export function AddScreen() {
  const { address } = useAccount(), s = useSwap(), v = useVenus(), inside = useInside();
  const held = s.data?.held;
  const fresh = () => { void s.refetch(); void v.refetch(); };
  const rows: [IsoName, string, string, string | null, React.ReactNode][] = [
    ["add", "tBNB", "Pays network fees", held ? fmtAmount(held.tBNB, 18, 4) : null, <a key="f" className="btn line full" href="https://www.bnbchain.org/en/testnet-faucet" target="_blank" rel="noreferrer"><Icon name="Drop" />Get test BNB</a>],
    ["vault", "tUSDT", "Buys funds and the Stablecoin Vault", held ? fmtAmount(held.tUSDT) : null, <FaucetButton key="f" onDone={fresh} />],
    ["lend", "USDC", "For lending and Multiply", held ? units(held.USDC) : null, <TestTokenButton key="f" asset="USDC" onDone={fresh} />],
    ["lend", "USDT", "For lending and borrowing", v.ready ? units(v.markets.USDT.wallet) : null, <TestTokenButton key="f" asset="USDT" onDone={fresh} />],
  ];
  return (
    <div className="gap">
      <div className="g2">
        <section className="panel gap s">
          <div className="sh"><h2>Your wallet</h2><StatusTag s="Testnet" /></div>
          <p>This is your account here. Send BNB testnet coins to it from anywhere.</p>
          {address ? <div className="addr" data-guide="address"><code>{address}</code><CopyButton text={address} said="Address copied" /><a className="btn line sm" href={`${explorer}/address/${address}`} target="_blank" rel="noreferrer">BscScan</a></div>
            : <div className="addr" data-guide="address"><p>Your address shows here once you sign in.</p><button type="button" className="btn sm" onClick={askSignIn}><Icon name="Wallet" />Sign in</button></div>}
          <Msg icon={<Icon name="Wallet" />}>{!address ? <>Your own wallet is your account here. {SHORT} never holds your money.</> : inside ? <>This wallet opens when you sign in. What’s in it is what you can use here, and a backup lets you use it anywhere else.</> : <>There’s no second wallet to fill inside {SHORT}. What’s in MetaMask is what you can use here.</>}</Msg>
          <ul className="held" data-guide="get">
            {rows.map(([art, name, what, amount, get]) => (
              <li key={name}><Iso name={art} size={40} /><div><b>{name}</b><small>{what}</small></div><span className="amt">{amount === null ? <Skel /> : <Mine>{amount}</Mine>}</span><div className="get">{get}</div></li>
            ))}
          </ul>
          {held?.tBNB === 0n && <p className="note">{inside && FREE_FEES ? "You can start without test BNB. The window shows when a fee is paid for you." : "BNB’s faucet only gives to a wallet that already holds a little real BNB. If yours doesn’t, send it some test BNB from another wallet."}</p>}
          <p className="note">These are test coins with no value. Need a different one? <Link href="/app/swap">Swap it</Link>.</p>
        </section>
        <OtherChains />
      </div>
      <SendOut held={{ tBNB: held?.tBNB, tUSDT: held?.tUSDT, USDC: held?.USDC, USDT: v.ready ? v.markets.USDT.wallet : undefined }} onDone={fresh} />
    </div>
  );
}

function OtherChains() {
  const [route, setRoute] = useState<RouteId>("sol-usdc");
  const [input, setInput] = useState("500");
  const amount = parseQuoteAmount(useDebounced(input.replace(/,/g, "").trim(), 500));
  const q = useQuote(route, amount), { sol } = useProfile();
  const r = routeById(route)!;
  const live = q.data?.status === "live" && q.data.route === route ? q.data : null;
  const bad = parseQuoteAmount(input.replace(/,/g, "").trim()) === null;
  const wait = q.isFetching && !live;
  const cell = (x?: string | null) => (bad ? "—" : wait ? <Skel /> : x ?? "unavailable");
  return (
    <section className="panel gap s" data-guide="chains">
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
        r.chain === "Solana" ? ["If it can’t finish", sol ? `Goes back to ${shortSol(sol.address)}` : <Link key="l" href="/app/profile#wallets">Link your Solana wallet</Link>] : null,
      ]} />
      {!bad && (q.isError || q.data?.status === "unavailable") && <Msg kind="err">{q.data?.status === "unavailable" ? q.data.error : "The quote service isn’t answering."} We’ll keep trying.</Msg>}
      <button className="btn full" disabled>Deposits open on mainnet</button>
      <p className="note">This is a real mainnet quote{live ? `, read ${ago(Date.parse(live.fetchedAt) / 1000)}` : ""}. NEAR Intents has no testnet, so we show quotes and never create a deposit address. No wallet address is sent to get them.</p>
    </section>
  );
}
