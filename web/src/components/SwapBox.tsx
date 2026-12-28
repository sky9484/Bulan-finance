"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useAccount } from "wagmi";
import { erc20Abi } from "@/lib/abi";
import { useFill } from "@/lib/fill";
import { fmtAmount, parseAmount } from "@/lib/format";
import { usePress } from "@/lib/look";
import { usePrefs } from "@/lib/prefs";
import { atLeast, bestRoute, COIN_IDS, COINS, type CoinId, FEE_ROOM, HEAVY, inTwentyMinutes, roomFor, ROUTER, routerAbi, TOO_BIG } from "@/lib/swap";
import { useSwap } from "@/lib/useSwap";
import { type Step, useTx } from "@/lib/useTx";
import { CoinPic } from "./CoinDot";
import { Icon } from "./icons";
import { TxNote } from "./TxNote";
import { AmountField, Kv, Mine, Msg, Skel } from "./ui";

export const show = (v: bigint, c: CoinId, d = v > 0n && v < 10n ** BigInt(COINS[c].decimals) ? 6 : 2) => fmtAmount(v, COINS[c].decimals, d);
export const num = (n: number) => n.toLocaleString("en-US", { maximumSignificantDigits: 6 });
const plain = (v: bigint, c: CoinId) => fmtAmount(v, COINS[c].decimals, COINS[c].decimals).replace(/,/g, "").replace(/\.?0+$/, "");
export const approve = (c: CoinId, amount: bigint): Step => ({ label: `Approve ${show(amount, c)} ${c}`, call: { address: COINS[c].address, abi: erc20Abi, functionName: "approve", args: [ROUTER, amount] } });

/** Change one coin for another. The Swap page and the small window that opens over any page use the same one. */
export function SwapBox({ want = "BUSD", window: small = false }: { /** The coin the page behind it needs. */ want?: CoinId; window?: boolean }) {
  const { address } = useAccount(), { slip } = usePrefs(), s = useSwap(), tx = useTx(), press = usePress(), id = small ? "quick" : "swap";
  const [from, setFrom] = useState<CoinId>("tBNB"), [to, setTo] = useState<CoinId>(want), [input, setInput] = useState(""), touched = useRef(false);
  const pools = s.data?.pools ?? [], held = s.data?.held[from] ?? 0n, amount = parseAmount(input, COINS[from].decimals);
  const most = from === "tBNB" ? (held > FEE_ROOM ? held - FEE_ROOM : 0n) : held, probe = (a: CoinId, b: CoinId) => !!bestRoute(pools, a, b, 10n ** BigInt(COINS[a].decimals - 3));
  const route = amount ? bestRoute(pools, from, to, amount) : null, linked = probe(from, to);
  // A small pool can take less than you have. Then that is the most, so nobody has to guess.
  const room = useMemo(() => roomFor(s.data?.pools ?? [], from, to, most), [s.data, from, to, most]), top = linked && room > 0n ? room : most, tight = linked && room > 0n && room < most;
  const floor = route ? atLeast(route.out, slip) : 0n;
  const problem = !amount ? null : amount > most ? `You have ${show(held, from)} ${from}${from === "tBNB" ? ", and a little stays for the network fee" : ""}.` : route && route.impact > TOO_BIG ? `This small test pool takes ${tight ? `up to ${plain(room, from)} ${from}` : "less than that"} at a time.` : null;
  const each = route && amount ? (Number(route.out) / 10 ** COINS[to].decimals) / (Number(amount) / 10 ** COINS[from].decimals) : null;
  const pick = (side: "from" | "to", c: CoinId) => {
    touched.current = true;
    if (side === "from") { if (c === to) setTo(from); setFrom(c); setInput(""); } else { if (c === from) { setFrom(to); setInput(""); } setTo(c); }
  };
  // Opened for a coin that no pool sells yet: start on one that works, until they choose for themselves.
  useEffect(() => { if (s.data && !touched.current && !linked && to !== "BUSD") setTo("BUSD"); }, [s.data, linked, to]);
  useFill(small ? "" : "/app/swap", (f) => { touched.current = true; const a = COIN_IDS.find((c) => c === f.coin), b = COIN_IDS.find((c) => c === f.into); if (a && b && a !== b) { setFrom(a); setTo(b); } setInput(f.amount ?? ""); tx.reset(); });

  const swap = async () => {
    if (!route || !amount || !address || floor === 0n) return;
    const path = route.path.map((c) => COINS[c].address), by = inTwentyMinutes(), label = `Swap ${show(amount, from)} ${from} for ${to}`, note = `You get at least ${show(floor, to)} ${to}, or nothing happens.`;
    const at = { address: ROUTER, abi: routerAbi } as const;
    const go: Step = from === "tBNB"
      ? { label, note, call: { ...at, functionName: "swapExactETHForTokens", args: [floor, path, address, by], value: amount } as unknown as Step["call"] }
      : to === "tBNB"
        ? { label, note, call: { ...at, functionName: "swapExactTokensForETH", args: [amount, floor, path, address, by] } }
        : { label, note, call: { ...at, functionName: "swapExactTokensForTokens", args: [amount, floor, path, address, by] } };
    if (await tx.runAll([...(from !== "tBNB" && (s.data?.allowed[from] ?? 0n) < amount ? [approve(from, amount)] : []), go], { title: label, done: `Swapped. Your ${to} is in your wallet.` })) setInput("");
    void s.refetch();
  };
  return (
    <>
      <CoinField id={`${id}-in`} label="You pay" coin={from} onCoin={(c) => pick("from", c)}>
        <AmountField id={`${id}-in`} label="You pay" unit={from} value={input} onChange={setInput} onPart={(p) => setInput(plain((top * BigInt(p)) / 100n, from))} hint={<>In your wallet: <Mine>{s.data ? show(held, from) : <Skel w={50} />}</Mine> {from}</>} />
      </CoinField>
      <button type="button" className="swapturn" aria-label="Swap the two coins around" title="Swap the two coins around" onClick={() => { touched.current = true; setFrom(to); setTo(from); setInput(route ? plain(route.out, to) : ""); }}><Icon name="Swap" /></button>
      <CoinField id={`${id}-out`} label="You get, about" coin={to} onCoin={(c) => pick("to", c)}>
        <div className="field"><span className="fl">You get, about</span><div className="inp out" id={`${id}-out`} aria-live="polite"><output>{route ? show(route.out, to) : "0.00"}</output><CoinPic sym={to} /><b>{to}</b></div></div>
      </CoinField>
      {!!amount && s.data && !linked && <Msg kind="warn" icon={<Icon name="Warning" />}>No pool joins {from} and {to} yet. {small ? "Pick another coin, or start one on the Swap page." : "Start one below, or pick another coin."}</Msg>}
      {problem && <Msg kind="err">{problem}</Msg>}
      <Kv rows={[
        ["Price", each ? `1 ${from} = ${num(each)} ${to}` : "—"],
        ["You get at least", route ? `${show(floor, to)} ${to}` : "—"],
        ["Fee and price effect", route ? <span key="i" className={route.impact > HEAVY ? "dn" : ""}>{route.impact.toFixed(2)}%</span> : "—"],
        !small && ["Path", route ? route.path.join(" → ") : "—"],
      ]} />
      <button type="button" className="btn full" {...(route ? press(!problem && !tx.busy && !!address && floor > 0n, swap) : { disabled: true })}>{amount ? (route ? "Check and swap" : "No path yet") : "Enter an amount"}</button>
      <TxNote state={tx.state} success={`Swapped. Your ${to} is in your wallet.`} />
      <p className="note">If the price slips by more than {slip / 100}% before it lands, nothing happens. {small ? <Link href="/app/swap">Open the Swap page</Link> : <>Change that in <Link href="/app/settings">Settings</Link>.</>}</p>
    </>
  );
}

function CoinField({ id, label, coin, onCoin, children }: { id: string; label: string; coin: CoinId; onCoin: (c: CoinId) => void; children: ReactNode }) {
  return (
    <div className="coinfield">
      {children}
      <div className="coinpick" role="group" aria-label={`${label}: coin`} data-for={id}>{COIN_IDS.map((c) => <button key={c} type="button" aria-pressed={c === coin} title={COINS[c].what} onClick={() => onCoin(c)}><CoinPic sym={c} size={20} />{c}</button>)}</div>
    </div>
  );
}
