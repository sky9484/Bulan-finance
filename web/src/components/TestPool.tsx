"use client";
import { useState } from "react";
import { useAccount, usePublicClient } from "wagmi";
import { erc20Abi } from "@/lib/abi";
import { deployment } from "@/lib/deployment";
import { useFill } from "@/lib/fill";
import { fmtAmount, parseAmount } from "@/lib/format";
import { useAssets } from "@/lib/live";
import { MANAGER, managerAbi, putIn, shownPrice, snap, startAt, takeFees, takeOut, testTrade, ticksOf, which, type Held } from "@/lib/pool3";
import { usePrefs } from "@/lib/prefs";
import { around, beside, firstCoin, fmtPrice, isEvery, liquidityFor, sqrtAt, type Range } from "@/lib/range";
import { atLeast, FEE_ROOM, inTwentyMinutes } from "@/lib/swap";
import { usePool3 } from "@/lib/usePool3";
import { useTx, type Call, type Step } from "@/lib/useTx";
import { CHAIN } from "@/lib/wagmi";
import { FaucetButton } from "./FaucetButton";
import { FromTo } from "./FromTo";
import { Icon } from "./icons";
import { RangePicker } from "./RangePicker";
import { TxNote } from "./TxNote";
import { AmountField, Kv, Mine, Msg, Skel, StatusTag } from "./ui";

const ONE = 10n ** 18n, TRADE = ONE / 100n;
const bnbs = (v: bigint) => fmtAmount(v, 18, v > 0n && v < ONE / 1000n ? 7 : 4), usdts = (v: bigint) => fmtAmount(v, 18, v > 0n && v < ONE / 10n ? 4 : 2);
const plain = (v: bigint) => fmtAmount(v, 18, 18).replace(/,/g, "").replace(/\.?0+$/, "");
const between = (r: Range) => (isEvery(r) ? "Any price" : `${fmtPrice(r.lo)} to ${r.hi === Infinity ? "any price" : fmtPrice(r.hi)} USDT`);

/** A real position on PancakeSwap's testnet: your own two coins, your own lowest and highest price. */
export function TestPool() {
  const { address } = useAccount(), { slip } = usePrefs(), s = usePool3(), assets = useAssets(), tx = useTx();
  const [picked, setPicked] = useState<Range | null>(null), [typed, setTyped] = useState<{ coin: "bnb" | "usdt"; text: string }>({ coin: "bnb", text: "" });
  const d = s.data, real = assets.data?.quotes.find((q) => q.ticker === "BNB")?.price ?? null;
  const sqrt = d?.now ?? (d && real ? startAt(real) : null), now = sqrt ? shownPrice(sqrt) : null;
  const wide = now ? around(now, 20) : null, range = picked ?? (wide ? { lo: snap(wide.lo), hi: snap(wide.hi) } : null);
  useFill("/app/pools", (f) => { setTyped({ coin: "bnb", text: f.amount ?? "" }); tx.reset(); });

  const [a, b] = range ? ticksOf(range).map(sqrtAt) : [0n, 0n];
  const next = (amount: bigint, coin: "bnb" | "usdt") => (sqrt ? beside(amount, which(coin), sqrt, a, b) : null);
  const uses = { bnb: next(ONE, "bnb") !== null, usdt: next(ONE, "usdt") !== null };
  // If the range has no use for the coin that was typed, the other one takes over.
  const coin = uses[typed.coin] ? typed.coin : typed.coin === "bnb" ? "usdt" : "bnb", text = coin === typed.coin ? typed.text : "";
  const amount = parseAmount(text), beside_ = amount ? next(amount, coin) : null;
  const put = { bnb: (coin === "bnb" ? amount : beside_) ?? 0n, usdt: (coin === "usdt" ? amount : beside_) ?? 0n };
  const have = { bnb: d ? (d.bnb > FEE_ROOM ? d.bnb - FEE_ROOM : 0n) : 0n, usdt: d?.usdt ?? 0n };
  const short = !d || !amount ? null : put.bnb > have.bnb ? `This needs ${bnbs(put.bnb)} test BNB. You can use ${bnbs(have.bnb)}, because a little is kept for the network fee.` : put.usdt > have.usdt ? `This needs ${usdts(put.usdt)} test USDT. You have ${usdts(have.usdt)}.` : null;
  const mine = sqrt && amount ? liquidityFor(...(which("bnb") === 0 ? ([put.bnb, put.usdt] as const) : ([put.usdt, put.bnb] as const)), sqrt, a, b) : 0n;
  const active = !!sqrt && sqrt >= a && sqrt < b, part = active && d && mine > 0n ? Number((mine * 10_000n) / (mine + d.liquidity)) / 100 : null;
  const off = now && real && d?.now ? now / real - 1 : 0;

  /** The most both coins allow, whichever button was pressed. */
  const most = () => {
    const y = have.bnb > 0n && uses.bnb ? next(have.bnb, "bnb") : null;
    if (y !== null && y <= have.usdt) return setTyped({ coin: "bnb", text: plain(have.bnb) });
    setTyped({ coin: "usdt", text: plain(have.usdt) });
  };
  const shown = (c: "bnb" | "usdt") => (c === coin ? text : amount && beside_ !== null ? plain(put[c]) : "");
  const edit = (c: "bnb" | "usdt") => (t: string) => { setTyped({ coin: c, text: t }); tx.reset(); };

  const go = async () => {
    if (!address || !d || !sqrt || !range || !amount) return;
    const steps: Step[] = [
      ...(put.usdt > 0n && d.allowed < put.usdt ? [{ label: `Approve ${usdts(put.usdt)} test USDT`, call: { address: deployment.stable, abi: erc20Abi, functionName: "approve", args: [MANAGER, put.usdt] } } as Step] : []),
      { label: d.now ? "Add to the pool" : "Open the pool and add to it", wait: "", call: async () => ({ address: MANAGER, abi: managerAbi, functionName: "multicall", args: [putIn({ me: address, ...put, now: sqrt, open: !!d.now, range, slip: slip / 100, until: inTwentyMinutes() })], value: put.bnb }) as unknown as Call },
    ];
    if (await tx.runAll(steps, { title: "Add to the BNB/USDT pool", done: "Your position is in your wallet. It earns while the price stays in your range." })) setTyped({ coin, text: "" });
    await s.refetch();
  };

  return (
    <section className="panel gap s pick" aria-label="BNB/USDT, on testnet" data-form data-guide="pool-form">
      <div className="pickhead"><div><h2>BNB/<wbr />USDT</h2><p>Price range, on PancakeSwap’s testnet</p></div><StatusTag s="Testnet" /></div>
      {s.isError && !d && <Msg kind="err">Couldn’t read the pool from BNB Chain. We’ll keep trying.</Msg>}
      {now && range ? (
        <>
          <RangePicker a="BNB" b="USDT" now={now} value={range} onChange={(r) => { setPicked(r); tx.reset(); }} same={false} snap={snap} disabled={tx.busy} />
          {!active && <Msg kind="warn" icon={<Icon name="Clock" />}>Today’s price is outside your range, so only {uses.bnb ? "BNB" : "USDT"} goes in. It earns nothing until the price gets there.</Msg>}
          {uses.bnb && <AmountField id="lp-bnb" label="Test BNB" unit="tBNB" value={shown("bnb")} onChange={edit("bnb")} onMax={most} disabled={tx.busy} hint={<Mine>In your wallet: {bnbs(d!.bnb)}</Mine>} />}
          {uses.usdt && <AmountField id="lp-usdt" label="Test USDT" unit="USDT" value={shown("usdt")} onChange={edit("usdt")} onMax={most} disabled={tx.busy} hint={<Mine>In your wallet: {usdts(d!.usdt)}</Mine>} />}
          <FromTo to="pools" name="The pool" />
          <Kv rows={[
            ["Goes in as", active ? `${Math.round(firstCoin(range, now) * 100)}% BNB, ${100 - Math.round(firstCoin(range, now) * 100)}% USDT` : uses.bnb ? "All BNB" : "All USDT"],
            ["Fee you earn on each trade", "0.25%, shared"],
            ["Your part of today’s fees", part === null ? "—" : `${part.toFixed(part > 99.9 || part < 0.1 ? 2 : 1)}%`],
          ]} />
          {short && <Msg kind="err">{short}</Msg>}
          {Math.abs(off) > 0.05 && real && <Msg kind="warn" icon={<Icon name="Warning" />}>This test pool says {fmtPrice(now)}, but BNB really costs {fmtPrice(real)}. Nobody evens out prices on testnet.</Msg>}
          <button className="btn full" data-guide="pool-go" disabled={!amount || !!short || tx.busy || (put.bnb === 0n && put.usdt === 0n)} onClick={go}><Icon name="Pools" />{tx.busy ? "Working…" : d!.now ? "Add to the pool" : "Open the pool and add to it"}</button>
          <TxNote state={tx.state} success="Done. Your position is in your wallet." />
          {d!.usdt === 0n && <FaucetButton onDone={() => s.refetch()} />}
          <p className="note">You approve this exact amount, never more. Prices move in steps of about half a percent, so yours lands on the nearest one.</p>
        </>
      ) : !s.isError && (real !== null || !assets.isError ? <Skel w={220} /> : <Msg kind="err">We need BNB’s price to open this pool, and it isn’t available right now.</Msg>)}
    </section>
  );
}

/** What this wallet has in the test pool, and the way back out. */
export function MyPositions() {
  const { address } = useAccount(), { slip } = usePrefs(), s = usePool3(), tx = useTx(), client = usePublicClient({ chainId: CHAIN.id });
  const d = s.data, all = d?.mine ?? [], now = d?.now ? shownPrice(d.now) : null;
  if (!address || !d?.now || !all.length) return null;
  const bundle = (args: () => `0x${string}`[]): Step["call"] => async () => ({ address: MANAGER, abi: managerAbi, functionName: "multicall", args: [args()] });
  const run = async (label: string, done: string, call: Step["call"]) => { await tx.runAll([{ label, call, wait: "" }], { title: label, done }); await s.refetch(); };
  const trade = () => run("Make a test trade", "Done. Look at the fees again.", async () => {
    const until = inTwentyMinutes(), { result } = await client!.simulateContract({ ...testTrade(address, TRADE, 0n, until), account: address });
    return testTrade(address, TRADE, atLeast(result, slip), until) as unknown as Call;
  });
  return (
    <section className="panel gap s" data-guide="pool-mine">
      <div className="sh"><h2>Your positions</h2><StatusTag s="Testnet" /></div>
      <ul className="posits">
        {all.map((h: Held) => {
          const fees = h.feeBnb > 0n || h.feeUsdt > 0n;
          return (
            <li key={String(h.id)}>
              <div className="posthead"><div><b className="d num">{between(h.range)}</b><small>Position {String(h.id)}</small></div><span className={`tag ${h.inRange ? "on" : "next"}`}>{h.inRange ? "Earning" : "Waiting"}</span></div>
              <Where r={h.range} now={now!} />
              <Kv rows={[["In it now", <Mine key="i">{bnbs(h.bnb)} tBNB and {usdts(h.usdt)} USDT</Mine>], ["Fees to collect", <Mine key="f">{fees ? `${bnbs(h.feeBnb)} tBNB and ${usdts(h.feeUsdt)} USDT` : "None yet"}</Mine>]]} />
              <div className="twobtn">
                <button className="btn line sm" disabled={!fees || tx.busy} onClick={() => run("Collect your fees", "The fees are in your wallet.", bundle(() => takeFees(address, h)))}>Collect fees</button>
                <button className="btn sm" disabled={tx.busy} onClick={() => run("Take it all out", "It’s all back in your wallet, fees included.", bundle(() => takeOut({ me: address, h, now: d.now!, slip: slip / 100, until: inTwentyMinutes() })))}>Take it all out</button>
              </div>
            </li>
          );
        })}
      </ul>
      <TxNote state={tx.state} />
      <div className="postrade"><p><b>Nobody trades here on their own.</b> Sell 0.01 test BNB through the pool and watch a fee arrive.</p><button className="btn line sm" disabled={tx.busy || d.bnb < TRADE + FEE_ROOM || d.liquidity === 0n} onClick={trade}><Icon name="Swap" />Make a test trade</button></div>
    </section>
  );
}

/** Where today's price is, compared with a range. */
function Where({ r, now }: { r: Range; now: number }) {
  const lo = r.lo <= 0 ? now / 3 : r.lo, hi = r.hi === Infinity ? now * 3 : r.hi, wide = (hi - lo) * 2, from = (lo + hi) / 2 - wide / 2;
  const at = Math.min(98, Math.max(2, ((now - from) / wide) * 100));
  return <div className="poswhere" role="img" aria-label={`Today’s price is ${fmtPrice(now)} USDT, ${now >= r.lo && now <= r.hi ? "inside" : "outside"} this range.`}><i /><b style={{ left: `${at}%` }}><span>Now {fmtPrice(now)}</span></b></div>;
}
