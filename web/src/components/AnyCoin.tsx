"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ARRIVE, type Arrive, askable, type CoinIn, findCoins, howLong, keyOf, POPULAR, routeOf, startAmount, worth } from "@/lib/coinsIn";
import { ago, parseAmount } from "@/lib/format";
import { useCoinsIn, useQuoteIn } from "@/lib/live";
import { useProfile } from "@/lib/profile";
import { shortSol } from "@/lib/solana";
import { useDebounced } from "@/lib/useDebounced";
import { CoinDot } from "./CoinDot";
import { Icon } from "./icons";
import { AmountField, Choice, Kv, Msg, Skel, StatusTag } from "./ui";

const usd = (n: number) => `$${n.toLocaleString("en-US", n >= 1 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumSignificantDigits: 3 })}`;

/** What any coin on another chain would become here. A deposit is a plain transfer, so it works from any wallet, with nothing to connect. */
export function AnyCoin() {
  const list = useCoinsIn(), coins = useMemo(() => list.data?.coins ?? [], [list.data]), [id, setId] = useState<string | null>(null), [open, setOpen] = useState(false);
  const [input, setInput] = useState("500"), [to, setTo] = useState<Arrive>("USDT"), { sol } = useProfile();
  const coin = coins.find((c) => c.id === id) ?? coins.find((c) => keyOf(c) === POPULAR[0]) ?? null, typed = input.replace(/,/g, "").trim();
  const chains = new Set(coins.map((c) => c.chain)).size, units = coin && parseAmount(typed, coin.decimals), value = coin && units ? worth(coin, units) : null, ask = coin && askable(coin, typed), why = ask && "why" in ask ? ask.why : null;
  const now = coin && !why ? `${coin.id}|${to}|${typed}` : "", late = useDebounced(now, 450), q = useQuoteIn(late && late === now && coin ? { coin: coin.id, to, amount: typed } : null);
  const live = late === now && q.data?.status === "live" ? q.data : null, cell = (x?: string | null) => (why ? "—" : list.isError ? "unavailable" : live ? x ?? "—" : q.data?.status === "unavailable" && late === now ? "—" : <Skel />);
  const common = POPULAR.map((k) => coins.find((c) => keyOf(c) === k)).filter((c): c is CoinIn => !!c);
  const pick = (c: CoinIn) => { setId(c.id); setInput(startAmount(c)); setOpen(false); };
  return (
    <section className="panel gap s" data-guide="chains">
      <div className="sh"><h2>From any coin</h2><StatusTag s="Live quotes" /></div>
      <p>Send it from Phantom, MetaMask, Trust Wallet or any other wallet. There’s nothing to connect.</p>
      <div className="field"><span id="from-label">You have</span>
        <button type="button" className="coinpick" aria-haspopup="dialog" aria-describedby="from-label" disabled={!coins.length} onClick={() => setOpen(true)}>
          {coin ? <><CoinDot sym={coin.symbol} size={36} /><span><b>{coin.symbol}</b><small>on {coin.on}</small></span></> : <span><Skel w={120} /></span>}
          <em>Change</em><Icon name="Caret" />
        </button>
        <div className="cointiles" role="group" aria-label="Common ones">
          {common.map((c) => <button key={c.id} type="button" aria-pressed={c.id === coin?.id} onClick={() => pick(c)}><CoinDot sym={c.symbol} size={28} /><b>{c.symbol}</b><small>{c.on}</small></button>)}
          {!!common.length && <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}><i className="coindot" data-family="other" aria-hidden="true">+</i><b>More</b><small>{coins.length} coins</small></button>}
        </div>
      </div>
      <AmountField id="add-amt" label="Amount" unit={coin?.symbol ?? ""} value={input} onChange={setInput} hint={why ?? (value !== null ? `About ${usd(value)}` : " ")} />
      <div className="field"><span>Arrives on BNB as</span><Choice label="Arrives on BNB as" value={to} onChange={setTo} options={ARRIVE.map((a) => [a, a] as const)} /></div>
      <Kv rows={[
        ["You’d get", cell(live && `${live.out} ${to}`)],
        ["At least", cell(live?.least ? `${live.least} ${to}` : null)],
        ["Takes about", cell(live && howLong(live.seconds))],
        ["Route", coin ? routeOf(coin) : "—"],
        coin?.chain === "sol" ? ["If it can’t finish", sol ? `Goes back to ${shortSol(sol.address)}` : <Link key="l" href="/app/profile#wallets">Link your Solana wallet</Link>] : null,
      ]} />
      {list.isError ? <Msg kind="err">Couldn’t load the list of coins. We’ll keep trying.</Msg> : !why && late === now && (q.isError || q.data?.status === "unavailable") ? <Msg kind="err">{q.data?.status === "unavailable" ? q.data.error : "The price service isn’t answering. We’ll keep trying."}</Msg> : null}
      <button type="button" className="btn full" disabled>Deposits open on mainnet</button>
      <p className="note">A real mainnet quote{live ? `, read ${ago(Date.parse(live.fetchedAt) / 1000)}` : ""}. {coin ? routeOf(coin) : "NEAR Intents"} has no testnet, so we never make a deposit address, and no wallet address is sent to get this.</p>
      {open && <Picker coins={coins} chains={chains} now={coin?.id ?? null} onPick={pick} onClose={() => setOpen(false)} />}
    </section>
  );
}

function Picker({ coins, chains, now, onPick, onClose }: { coins: CoinIn[]; chains: number; now: string | null; onPick: (c: CoinIn) => void; onClose: () => void }) {
  const [text, setText] = useState(""), box = useRef<HTMLInputElement>(null), shown = findCoins(coins, text), groups = [...new Set(shown.map((c) => c.on))];
  useEffect(() => {
    const from = document.activeElement as HTMLElement | null, key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    // On a phone the keyboard would hide the list, so there it only opens when they tap the box.
    if (matchMedia("(hover:hover)").matches) box.current?.focus();
    addEventListener("keydown", key);
    return () => { removeEventListener("keydown", key); from?.focus?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return createPortal(
    <div className="scrim" onClick={onClose}>
      <div className="dialog sm picker" role="dialog" aria-modal="true" aria-labelledby="pick-title" onClick={(e) => e.stopPropagation()}>
        <div className="dhead"><h2 id="pick-title">Pick a coin</h2><button type="button" className="iconbtn" aria-label="Close" onClick={onClose}><Icon name="Close" /></button></div>
        <form onSubmit={(e) => { e.preventDefault(); if (shown[0] && text) onPick(shown[0]); }}>
          <div className="inp t"><input ref={box} type="search" aria-label="Search coins and chains" autoComplete="off" placeholder="Try bitcoin, or usdc on base" value={text} onChange={(e) => setText(e.target.value)} /></div>
        </form>
        <div className="coinlist" tabIndex={0} role="region" aria-label="Coins">
          {groups.map((g) => (
            <div key={g}><h3>{g}</h3><ul>{shown.filter((c) => c.on === g).map((c) => (
              <li key={c.id}><button type="button" aria-pressed={c.id === now} onClick={() => onPick(c)}><CoinDot sym={c.symbol} size={32} /><b>{c.symbol}</b><span className="num">{c.price === null ? "" : usd(c.price)}</span></button></li>
            ))}</ul></div>
          ))}
          {!shown.length && <p className="note">Nothing called “{text}” here yet.</p>}
        </div>
        <p className="note" role="status">{text ? `${shown.length} of ${coins.length} coins` : `${coins.length} coins on ${chains} chains, from NEAR Intents`}</p>
      </div>
    </div>, document.body);
}
