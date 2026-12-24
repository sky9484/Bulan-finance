"use client";
import { useEffect, useState } from "react";
import { useAccount } from "wagmi";
import { erc20Abi } from "@/lib/abi";
import { useFill } from "@/lib/fill";
import { fmtAmount, parseAmount } from "@/lib/format";
import { startWatching } from "@/lib/moveRange";
import { bnbIn, type Coin3, feeName, isBnb, MANAGER, managerAbi, newId, type Pair, pairName, putIn, type Side, shownPrice, startAt, ticksOf, which } from "@/lib/pool3";
import { knowCoin } from "@/lib/plainly";
import { usePrefs } from "@/lib/prefs";
import { beside, firstCoin, fmtPrice, liquidityFor, type Range, sqrtAt } from "@/lib/range";
import { coins, RULE, symOf } from "@/lib/ranges";
import { FEE_ROOM, inTwentyMinutes } from "@/lib/swap";
import { useHelper, useMyRanges, usePool3 } from "@/lib/usePool3";
import { useTx, type Call, type Step } from "@/lib/useTx";
import { FaucetButton } from "./FaucetButton";
import { FromTo } from "./FromTo";
import { Icon } from "./icons";
import { TxNote } from "./TxNote";
import { AmountField, Kv, Mine, Msg, StatusTag } from "./ui";

/** For a box people can type in: no commas, and no more figures than asked for. */
const plain = (v: bigint, c: Coin3, most = c.decimals) => fmtAmount(v, c.decimals, most).replace(/,/g, "").replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");

/** Puts your own two coins into a real pool on PancakeSwap's testnet, in the range picked beside it. */
export function PutIn({ pair, range, real, start }: { pair: Pair; range: Range; /** What the first coin really costs, when we know. */ real?: number; /** Where a new pool opens. */ start: number }) {
  const { address } = useAccount(), { slip, autoRange, rangeCost } = usePrefs(), s = usePool3(pair), mine = useMyRanges(), helper = useHelper(), tx = useTx();
  const [typed, setTyped] = useState<{ coin: Side; text: string }>({ coin: "a", text: "" }), [auto, setAuto] = useState<boolean | null>(null);
  const d = s.data, sqrt = d ? (d.now ?? startAt(pair, start)) : null, now = sqrt ? shownPrice(pair, sqrt) : null, keep = !!helper && (auto ?? autoRange);
  useFill("/app/pools", (f) => { setTyped({ coin: "a", text: f.amount ?? "" }); tx.reset(); });
  useEffect(() => { knowCoin(pair.a.address); knowCoin(pair.b.address); }, [pair]);

  const [lo, hi] = ticksOf(pair, range).map(sqrtAt);
  const next = (amount: bigint, side: Side) => (sqrt ? beside(amount, which(pair, side), sqrt, lo, hi) : null);
  const one = { a: 10n ** BigInt(pair.a.decimals), b: 10n ** BigInt(pair.b.decimals) }, uses = { a: next(one.a, "a") !== null, b: next(one.b, "b") !== null };
  // If the range has no use for the coin that was typed, the other one takes over.
  const side = uses[typed.coin] ? typed.coin : typed.coin === "a" ? "b" : "a", text = side === typed.coin ? typed.text : "";
  const amount = parseAmount(text, pair[side].decimals), other = amount ? next(amount, side) : null, put = side === "a" ? { a: amount ?? 0n, b: other ?? 0n } : { a: other ?? 0n, b: amount ?? 0n };
  const may = (x: Side) => { const v = d?.have[x] ?? 0n; return isBnb(pair[x]) ? (v > FEE_ROOM ? v - FEE_ROOM : 0n) : v; };
  const lack = !d || !amount ? undefined : (["a", "b"] as const).find((x) => put[x] > may(x));
  const l = sqrt && amount ? liquidityFor(...(which(pair, "a") === 0 ? ([put.a, put.b] as const) : ([put.b, put.a] as const)), sqrt, lo, hi) : 0n;
  const active = !!sqrt && sqrt >= lo && sqrt < hi, part = active && d && l > 0n ? Number((l * 10_000n) / (l + d.liquidity)) / 100 : null;
  const off = now && real && d?.now ? now / real - 1 : 0, broken = Math.abs(off) > 0.6;

  /** The most both coins allow, whichever button was pressed. */
  const most = () => {
    const b = may("a") > 0n && uses.a ? next(may("a"), "a") : null;
    if (b !== null && b <= may("b")) return setTyped({ coin: "a", text: plain(may("a"), pair.a) });
    setTyped({ coin: "b", text: plain(may("b"), pair.b) });
  };
  const shown = (x: Side) => (x === side ? text : amount && other !== null ? plain(put[x], pair[x], put[x] < 10n ** BigInt(pair[x].decimals - 2) ? Math.min(pair[x].decimals, 10) : 4) : ""), edit = (x: Side) => (t: string) => { setTyped({ coin: x, text: t }); tx.reset(); };

  const go = async () => {
    if (!address || !d || !sqrt || !amount) return;
    let made: bigint | null = null;
    const steps: Step[] = [
      ...(["a", "b"] as const).filter((x) => put[x] > 0n && !isBnb(pair[x]) && d.allowed[x] < put[x]).map((x): Step => ({ label: `Approve ${coins(put[x], pair[x])} ${symOf(pair[x])}`, call: { address: pair[x].address, abi: erc20Abi, functionName: "approve", args: [MANAGER, put[x]] } as unknown as Call })),
      { label: d.now ? "Add to the pool" : "Open the pool and add to it", wait: "", call: async () => ({ address: MANAGER, abi: managerAbi, functionName: "multicall", args: [putIn({ me: address, pair, ...put, now: sqrt, open: !!d.now, range, slip: slip / 100, until: inTwentyMinutes() })], value: bnbIn(pair, put) }) as unknown as Call },
      ...(keep && helper ? startWatching(helper, (last) => { const id = last && newId(last); if (id) made = id; if (!made) throw new Error("We couldn’t find your new position. It’s in your wallet: turn this on from its card."); return made; }, !!mine.data?.allowed, rangeCost) : []),
    ];
    if (await tx.runAll(steps, { title: `Add to the ${pairName(pair)} pool`, done: `Your position is in your wallet. It earns while the price stays in your range.${keep ? " If the price leaves, Bulan’s helper may move it for you." : ""}` })) setTyped({ coin: side, text: "" });
    await Promise.all([s.refetch(), mine.refetch()]);
  };

  return (
    <section className="panel gap s pick" aria-label={`Put money in ${pairName(pair)}`} data-form data-guide="pool-form">
      <div className="pickhead"><div><h2>Put money in</h2><p>{feeName(pair.fee)} pool on PancakeSwap’s testnet</p></div><StatusTag s="Testnet" /></div>
      {s.isError && !d && <Msg kind="err">Couldn’t read the pool from BNB Chain. We’ll keep trying.</Msg>}
      {broken ? <Msg kind="err"><b>This test pool’s price is broken.</b> It says {fmtPrice(now!)}, but {pair.a.sym} really costs {fmtPrice(real!)} {pair.b.sym}. Nobody repairs prices on testnet, so pick another fee level.</Msg> : (
        <>
          {d && !active && <Msg kind="warn" icon={<Icon name="Clock" />}>Today’s price is outside your range, so only {uses.a ? pair.a.sym : pair.b.sym} goes in. It earns nothing until the price gets there.</Msg>}
          <div className="gap s" data-guide="pool-amount">{(["a", "b"] as const).map((x) => uses[x] && <AmountField key={x} id={`lp-${x}`} label={symOf(pair[x]).replace("test", "Test")} unit={isBnb(pair[x]) ? "tBNB" : pair[x].sym} value={shown(x)} onChange={edit(x)} onMax={most} disabled={tx.busy} hint={d ? <Mine>In your wallet: {coins(d.have[x], pair[x])}</Mine> : undefined} />)}</div>
          <FromTo to="pools" name="The pool" />
          <label className={`autosw${helper ? "" : " off"}`} data-guide="pool-auto">
            <span><b>Keep it in range for me</b><small>{helper ? `If the price leaves your range, Bulan’s helper moves it back around the price. For ${RULE.days} days, and no move may cost more than ${rangeCost / 100}%.` : "The helper that does this isn’t on testnet yet. Until then, Bulan tells you when to move it."}</small></span>
            {helper ? <input type="checkbox" role="switch" checked={keep} disabled={tx.busy} onChange={(e) => setAuto(e.target.checked)} /> : <StatusTag s="Coming next" />}
          </label>
          <Kv rows={[
            ["Goes in as", active ? `${Math.round(firstCoin(range, now!) * 100)}% ${pair.a.sym}, ${100 - Math.round(firstCoin(range, now!) * 100)}% ${pair.b.sym}` : `All ${uses.a ? pair.a.sym : pair.b.sym}`],
            ["Your share of the fees", part === null ? "—" : `${part.toFixed(part > 99.9 || part < 0.1 ? 2 : 1)}%`],
          ]} />
          {lack && <Msg kind="err">This needs {coins(put[lack], pair[lack])} {symOf(pair[lack])}. You {isBnb(pair[lack]) ? "can use" : "have"} {coins(may(lack), pair[lack])}{isBnb(pair[lack]) ? ", because a little is kept for the network fee" : ""}.</Msg>}
          {Math.abs(off) > 0.05 && <Msg kind="warn" icon={<Icon name="Warning" />}>This test pool says {fmtPrice(now!)}, but {pair.a.sym} really costs {fmtPrice(real!)}. Nobody evens out prices on testnet.</Msg>}
          <button className="btn full" data-guide="pool-go" disabled={!d || !amount || !!lack || tx.busy || (put.a === 0n && put.b === 0n)} onClick={go}><Icon name="Pools" />{tx.busy ? "Working…" : d && !d.now ? "Open the pool and add to it" : "Add to the pool"}</button>
          <TxNote state={tx.state} success="Done. Your position is in your wallet." />
          {d && [pair.a, pair.b].some((c, i) => c.sym === "USDT" && c.known && d.have[i ? "b" : "a"] === 0n) && <FaucetButton onDone={() => s.refetch()} />}
          <p className="note">You approve these exact amounts, never more.</p>
        </>
      )}
    </section>
  );
}
