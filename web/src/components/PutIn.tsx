"use client";
import { useEffect, useState } from "react";
import { useAccount } from "wagmi";
import { erc20Abi } from "@/lib/abi";
import { useFill } from "@/lib/fill";
import { useHelper } from "@/lib/helpers";
import { usePress } from "@/lib/look";
import { startWatching } from "@/lib/moveRange";
import { bnbIn, feeName, isBnb, MANAGER, managerAbi, newId, type Pair, pairName, putIn, type Side, shownPrice, startAt, ticksOf, which } from "@/lib/pool3";
import { knowCoin } from "@/lib/plainly";
import { usePrefs } from "@/lib/prefs";
import { firstCoin, fmtPrice, liquidityFor, type Range } from "@/lib/range";
import { AUTO, coins, NARROW, symOf, tooNarrow } from "@/lib/ranges";
import { inTwentyMinutes } from "@/lib/swap";
import { useMyRanges, usePool3 } from "@/lib/usePool3";
import { useTwoCoins } from "@/lib/useTwoCoins";
import { useTx, type Call, type Choice, type Step } from "@/lib/useTx";
import { FaucetButton } from "./FaucetButton";
import { FromTo } from "./FromTo";
import { Icon } from "./icons";
import { Swipe, SwipeLater } from "./Swipe";
import { TxNote } from "./TxNote";
import { AmountField, Kv, Mine, Msg, StatusTag } from "./ui";

/** Puts your own two coins into a real pool on PancakeSwap's testnet, in the range picked beside it. */
export function PutIn({ pair, range, real, start }: { pair: Pair; range: Range; /** What the first coin really costs, when we know. */ real?: number; /** Where a new pool opens. */ start: number }) {
  const { address } = useAccount(), { slip, autoMove, rangeCost } = usePrefs(), s = usePool3(pair), mine = useMyRanges(), helper = useHelper("ranges"), tx = useTx(), press = usePress();
  const [picked, setPicked] = useState<boolean | null>(null), narrow = tooNarrow(range, rangeCost), auto = !narrow && (picked ?? autoMove);
  const d = s.data, sqrt = d ? (d.now ?? startAt(pair, start)) : null, now = sqrt ? shownPrice(pair, sqrt) : null;
  const { amount, put, uses, may, lack, lo, hi, part: some, shown, set, clear } = useTwoCoins({ pair, sqrt, ticks: ticksOf(pair, range), have: d?.have });
  useFill("/app/pools", (f) => { set({ coin: "a", text: f.amount ?? "" }); tx.reset(); });
  useEffect(() => { knowCoin(pair.a.address); knowCoin(pair.b.address); }, [pair]);

  const l = sqrt && amount ? liquidityFor(...(which(pair, "a") === 0 ? ([put.a, put.b] as const) : ([put.b, put.a] as const)), sqrt, lo, hi) : 0n;
  const active = !!sqrt && sqrt >= lo && sqrt < hi, part = active && d && l > 0n ? Number((l * 10_000n) / (l + d.liquidity)) / 100 : null;
  const off = now && real && d?.now ? now / real - 1 : 0, broken = Math.abs(off) > 0.6;
  const edit = (x: Side) => (text: string) => { set({ coin: x, text }); tx.reset(); };

  const go = async () => {
    if (!address || !d || !sqrt || !amount) return;
    let made: bigint | null = null;
    const steps: Step[] = [
      ...(["a", "b"] as const).filter((x) => put[x] > 0n && !isBnb(pair[x]) && d.allowed[x] < put[x]).map((x): Step => ({ label: `Approve ${coins(put[x], pair[x])} ${symOf(pair[x])}`, call: { address: pair[x].address, abi: erc20Abi, functionName: "approve", args: [MANAGER, put[x]] } as unknown as Call })),
      { label: d.now ? "Add to the pool" : "Open the pool and add to it", wait: "", call: async () => ({ address: MANAGER, abi: managerAbi, functionName: "multicall", args: [putIn({ me: address, pair, ...put, now: sqrt, open: !!d.now, range, slip: slip / 100, until: inTwentyMinutes() })], value: bnbIn(pair, put) }) as unknown as Call },
    ];
    const done = "Your position is in your wallet. It earns while the price stays in your range.";
    // Asked again in the window, right where they say yes. On unless they swipe it away.
    const choice: Choice | undefined = helper && !narrow ? {
      on: auto, name: AUTO.name, yes: [AUTO.yes, AUTO.means(rangeCost)], no: [AUTO.no, AUTO.byHand], picked: setPicked, done: `${done} If the price leaves, Bulan moves it back.`,
      steps: startWatching(helper, (last) => { const id = last && newId(last); if (id) made = id; if (!made) throw new Error("We couldn’t find your new position. It’s in your wallet: turn this on from its card."); return made; }, !!mine.data?.allowed, rangeCost),
    } : undefined;
    if (await tx.runAll(steps, { title: `Add to the ${pairName(pair)} pool`, done, choice })) clear();
    await Promise.all([s.refetch(), mine.refetch()]);
  };

  return (
    <section className="panel gap s pick" aria-label={`Put money in ${pairName(pair)}`} data-form data-guide="pool-form">
      <div className="pickhead"><div><h2>Put money in</h2><p>{feeName(pair.fee)} pool on PancakeSwap’s testnet</p></div><StatusTag s="Testnet" /></div>
      {s.isError && !d && <Msg kind="err">Couldn’t read the pool from BNB Chain. We’ll keep trying.</Msg>}
      {broken ? <Msg kind="err"><b>This test pool’s price is broken.</b> It says {fmtPrice(now!)}, but {pair.a.sym} really costs {fmtPrice(real!)} {pair.b.sym}. Nobody repairs prices on testnet, so pick another fee level.</Msg> : (
        <>
          {d && !active && <Msg kind="warn" icon={<Icon name="Clock" />}>Today’s price is outside your range, so only {uses.a ? pair.a.sym : pair.b.sym} goes in. It earns nothing until the price gets there.</Msg>}
          <div className="gap s" data-guide="pool-amount">{(["a", "b"] as const).map((x) => uses[x] && <AmountField key={x} id={`lp-${x}`} label={symOf(pair[x]).replace("test", "Test")} unit={isBnb(pair[x]) ? "tBNB" : pair[x].sym} known={pair[x].known} value={shown(x)} onChange={edit(x)} onPart={some} disabled={tx.busy} hint={d ? <Mine>In your wallet: {coins(d.have[x], pair[x])}</Mine> : undefined} />)}</div>
          <FromTo to="pools" name="The pool" />
          {helper && narrow ? <Msg icon={<Icon name="Tune" />}>{NARROW}</Msg> : helper ? <Swipe on={auto} set={setPicked} name={AUTO.name} yes={AUTO.yes} no={AUTO.no} disabled={tx.busy} guide="pool-auto">{auto ? AUTO.means(rangeCost) : AUTO.byHand}</Swipe> : <SwipeLater guide="pool-auto">Until then, Bulan tells you when to move it.</SwipeLater>}
          <Kv rows={[
            ["Goes in as", active ? `${Math.round(firstCoin(range, now!) * 100)}% ${pair.a.sym}, ${100 - Math.round(firstCoin(range, now!) * 100)}% ${pair.b.sym}` : `All ${uses.a ? pair.a.sym : pair.b.sym}`],
            ["Your share of the fees", part === null ? "—" : `${part.toFixed(part > 99.9 || part < 0.1 ? 2 : 1)}%`],
          ]} />
          {lack && <Msg kind="err">This needs {coins(put[lack], pair[lack])} {symOf(pair[lack])}. You {isBnb(pair[lack]) ? "can use" : "have"} {coins(may(lack), pair[lack])}{isBnb(pair[lack]) ? ", because a little is kept for the network fee" : ""}.</Msg>}
          {Math.abs(off) > 0.05 && <Msg kind="warn" icon={<Icon name="Warning" />}>This test pool says {fmtPrice(now!)}, but {pair.a.sym} really costs {fmtPrice(real!)}. Nobody evens out prices on testnet.</Msg>}
          <button className="btn full" data-guide="pool-go" {...press(!!d && !!amount && !lack && !tx.busy && (put.a > 0n || put.b > 0n), go)}><Icon name="Pools" />{tx.busy ? "Working…" : d && !d.now ? "Open the pool and add to it" : "Add to the pool"}</button>
          <TxNote state={tx.state} success="Done. Your position is in your wallet." />
          {d && [pair.a, pair.b].some((c, i) => c.sym === "USDT" && c.known && d.have[i ? "b" : "a"] === 0n) && <FaucetButton onDone={() => s.refetch()} />}
          <p className="note">You approve these exact amounts, never more.</p>
        </>
      )}
    </section>
  );
}
