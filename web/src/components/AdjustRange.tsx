"use client";
import { useState } from "react";
import type { Address } from "viem";
import { erc20Abi } from "@/lib/abi";
import { addMore, bnbIn, isBnb, MANAGER, managerAbi, moveCost, sameValue, shownPrice, snap, takeOut, ticksOf } from "@/lib/pool3";
import { usePrefs } from "@/lib/prefs";
import type { Range } from "@/lib/range";
import { coins, held, symOf } from "@/lib/ranges";
import { inTwentyMinutes } from "@/lib/swap";
import { type MyRange, usePool3 } from "@/lib/usePool3";
import { useTwoCoins } from "@/lib/useTwoCoins";
import type { Call, Step } from "@/lib/useTx";
import { Icon } from "./icons";
import { RangePicker } from "./RangePicker";
import { AmountField, Choice, Kv, Mine, Msg } from "./ui";

/** The pool's money at work without theirs, which is out by the time anything gets swapped. */
export const othersIn = (h: MyRange) => h.liquidityAll - (h.inRange ? h.liquidity : 0n);
/** What a move would cost now, as a share of everything in the range. */
export const costOf = (h: MyRange, to?: Range) => moveCost(h.pair, h.now, othersIn(h), { a: h.a + h.feeA, b: h.b + h.feeB }, to);
const percent = (x: number) => (x < 0.0001 ? "Next to nothing" : `${(x * 100).toFixed(x < 0.001 ? 2 : 1)}%`);

const TABS = [["prices", "New prices"], ["more", "Add more"], ["out", "Take some out"]] as const;
type Tab = (typeof TABS)[number][0];
type Props = { me: Address; h: MyRange; busy: boolean; run: (steps: Step[], title: string, done: string) => Promise<boolean>; /** Move it to these prices. */ move: (to: Range) => Promise<boolean>; /** How many times they'll sign for that. */ signs: (to: Range) => string };

/** Change a range you already have: other prices, more money in it, or some of it out. */
export function AdjustRange(p: Props) {
  const [tab, setTab] = useState<Tab>("prices");
  return (
    <div className="adjust" data-form>
      <Choice label="What to change" value={tab} onChange={setTab} options={TABS} />
      {tab === "prices" ? <NewPrices {...p} /> : tab === "more" ? <AddMore {...p} /> : <TakeSome {...p} />}
    </div>
  );
}

function NewPrices({ h, busy, move, signs }: Props) {
  const { a, b } = h.pair, [range, setRange] = useState<Range>(h.range), now = shownPrice(h.pair, h.now), [lo, hi] = ticksOf(h.pair, range), changed = lo !== h.lower || hi !== h.upper, away = now < range.lo || now > range.hi, cost = costOf(h, range);
  return (
    <>
      <RangePicker a={a.sym} b={b.sym} now={now} value={range} onChange={setRange} same={sameValue(h.pair)} snap={snap(h.pair)} disabled={busy} />
      {away && <Msg kind="warn" icon={<Icon name="Clock" />}>Today’s price is outside these prices, so it would earn nothing until the price gets there.</Msg>}
      <Kv rows={[["The swap costs about", changed ? percent(cost) : "—"], ["You’ll sign", changed ? signs(range) : "—"]]} />
      <button type="button" className="btn full" disabled={!changed || busy} onClick={() => void move(range)}><Icon name="Undo" />{changed ? "Move it to these prices" : "Pick other prices first"}</button>
    </>
  );
}

function AddMore({ h, busy, run }: Props) {
  const { pair } = h, { slip } = usePrefs(), s = usePool3(pair), d = s.data, sqrt = d?.now ?? h.now, two = useTwoCoins({ pair, sqrt, ticks: [h.lower, h.upper], have: d?.have }), { put, lack, uses } = two;
  const go = async () => {
    if (!d || !two.amount) return;
    const steps: Step[] = [
      ...(["a", "b"] as const).filter((x) => put[x] > 0n && !isBnb(pair[x]) && d.allowed[x] < put[x]).map((x): Step => ({ label: `Approve ${coins(put[x], pair[x])} ${symOf(pair[x])}`, call: { address: pair[x].address, abi: erc20Abi, functionName: "approve", args: [MANAGER, put[x]] } as unknown as Call })),
      { label: "Add to your range", note: "It goes in at the prices your range already has.", wait: "", call: async () => ({ address: MANAGER, abi: managerAbi, functionName: "multicall", args: [addMore({ h, ...put, now: sqrt, slip: slip / 100, until: inTwentyMinutes() })], value: bnbIn(pair, put) }) as unknown as Call },
    ];
    if (await run(steps, "Add to your range", "It’s in your range, and earns with the rest.")) two.clear();
    await s.refetch();
  };
  return (
    <>
      {(["a", "b"] as const).map((x) => uses[x] && <AmountField key={x} id={`more-${x}-${h.id}`} label={symOf(pair[x]).replace("test", "Test")} unit={isBnb(pair[x]) ? "tBNB" : pair[x].sym} known={pair[x].known} value={two.shown(x)} onChange={(text) => two.set({ coin: x, text })} onPart={two.part} disabled={busy} hint={d ? <Mine>In your wallet: {coins(d.have[x], pair[x])}</Mine> : undefined} />)}
      {!(uses.a && uses.b) && <p className="note">The price is outside your range, so only one coin goes in.</p>}
      {lack && <Msg kind="err">This needs {coins(put[lack], pair[lack])} {symOf(pair[lack])}. You {isBnb(pair[lack]) ? "can use" : "have"} {coins(two.may(lack), pair[lack])}{isBnb(pair[lack]) ? ", because a little is kept for the network fee" : ""}.</Msg>}
      <button type="button" className="btn full" disabled={!d || !two.amount || !!lack || busy} onClick={() => void go()}><Icon name="Add" />Add it</button>
    </>
  );
}

const PARTS = [["25", "25%"], ["50", "50%"], ["75", "75%"], ["100", "All"]] as const;
function TakeSome({ me, h, busy, run }: Props) {
  const { slip } = usePrefs(), [part, setPart] = useState<(typeof PARTS)[number][0]>("50"), n = Number(part), of = (v: bigint) => (v * BigInt(n)) / 100n, fees = h.feeA > 0n || h.feeB > 0n;
  const go = () => run([{ label: n === 100 ? "Take it all out" : `Take ${n}% out`, wait: "", call: async () => ({ address: MANAGER, abi: managerAbi, functionName: "multicall", args: [takeOut({ me, h, now: h.now, slip: slip / 100, until: inTwentyMinutes(), part: n })] }) as unknown as Call }], n === 100 ? "Take everything out" : `Take ${n}% out of your range`, n === 100 ? "It’s all back in your wallet, fees included." : "It’s in your wallet. The rest goes on earning.");
  return (
    <>
      <Choice label="How much to take out" value={part} onChange={setPart} options={PARTS} />
      <Kv rows={[
        ["You get about", <Mine key="g">{held(h.pair, of(h.a), of(h.b))}</Mine>],
        fees && ["And all its fees", <Mine key="f">{held(h.pair, h.feeA, h.feeB)}</Mine>],
        ["Left in it", n === 100 ? "Nothing" : <Mine key="l">{held(h.pair, h.a - of(h.a), h.b - of(h.b))}</Mine>],
      ]} />
      <button type="button" className="btn full" disabled={busy} onClick={() => void go()}>{n === 100 ? "Take it all out" : `Take ${n}% out`}</button>
    </>
  );
}
