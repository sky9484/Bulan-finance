"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { type Hex, parseEventLogs } from "viem";
import { useAccount } from "wagmi";
import { erc20Abi } from "@/lib/abi";
import { fmtAmount, fmtPct, parseAmount } from "@/lib/format";
import { usePress } from "@/lib/look";
import { onThisComputer, usePrivate } from "@/lib/private";
import { PRICE_ONE, privateVaults, usdtAt } from "@/lib/sealed";
import { useSealed } from "@/lib/useSealed";
import { type Step, useTx } from "@/lib/useTx";
import type { VaultNow } from "@/lib/useVaults";
import { couldEarn, lendVaultAbi, sharePlaces, sharesFor, type VaultRate, wrapAbi } from "@/lib/vaults";
import { FromTo } from "../FromTo";
import { Icon } from "../icons";
import { Iso } from "../Marks";
import { Figure } from "../private/parts";
import { PrivateVault } from "../private/PrivateVault";
import { RateChart } from "../RateChart";
import { TxNote } from "../TxNote";
import { AmountField, Choice, Kv, Mine, Moonlight, Msg, Skel, StatusTag, Tag, Value } from "../ui";
import { coinsOf, FreeCoins, hairOf, neat, placesFor, wholeOf } from "./parts";

const TIMES = [["1", "1 month"], ["6", "6 months"], ["12", "1 year"]] as const;
const PLAN = { USDT: "1000", USDC: "1000", BTC: "0.1", BNB: "10", SOL: "50" } as const;
/** A test coin's figure is never rounded up, so nobody sees more than they have. */
const roughly = (n: number, places: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: Math.max(places, 2) });

export type Way = { mode: "in" | "out"; /** Whether to do it sealed, where the vault can. */ hidden: boolean };
/** Everything about the vault someone picked: what they have in it, putting in, taking out, and what it could earn. */
export function VaultDesk({ v, rate, waiting, note, way, onWay, fill, touch, refetch }: { v: VaultNow; rate?: VaultRate; waiting: boolean; note?: React.ReactNode; way: Way; onWay: (to: Partial<Way>) => void; /** An amount somebody asked us to fill in. */ fill: { amount: string; n: number }; /** They started typing, so nothing may switch the form under them. */ touch: () => void; refetch: () => Promise<unknown> }) {
  const { address } = useAccount(), press = usePress(), tx = useTx(), { spec, at } = v, { sym, places, name } = spec, bnb = spec.id === "BNB";
  const { mode } = way, [input, setInput] = useState(fill.amount), [months, setMonths] = useState<"1" | "6" | "12">("12"), [plan, setPlan] = useState<string>(PLAN[spec.id]);
  const [mine, setMine] = useState(false);
  useEffect(() => setMine(onThisComputer()), []);
  // Not every vault has a private side. The ones that do have a desk of their own, and sealed shares.
  const own = !spec.market, secret = privateVaults(usePrivate()).find((p) => p.id === spec.id), hide = !!secret, hidden = hide && way.hidden, sealed = useSealed(secret?.desk).held.find((h) => h.id === secret?.to)?.value, [slot, setSlot] = useState<HTMLDivElement | null>(null);
  const { reset } = tx;
  useEffect(() => { setInput(fill.amount); reset(); }, [fill, reset]);

  const amount = parseAmount(input, places), stuck = v.position !== undefined && v.free !== undefined && v.free < v.position - v.position / 1_000_000n;
  const have = mode === "in" ? v.wallet : stuck ? v.free : v.position;
  // Interest and rounding move the figure by a hair, so a hair more or less than everything means everything.
  const hair = hairOf(spec), whole = mode === "out" && !stuck && !!amount && !!v.position && amount <= v.position + hair && amount >= v.position - hair - v.position / 1_000_000n;
  const show = (n: bigint | undefined) => coinsOf(n, spec);
  const problem = !amount || have === undefined ? null
    : amount > have && !whole ? (mode === "in" ? `You have ${show(have)} test ${sym}.` : stuck ? `${show(have)} test ${sym} can come out right now. Venus’s borrowers hold the rest.` : `You have ${show(have)} test ${sym} in the vault.`)
    : mode === "in" && v.room !== undefined && amount > v.room ? (v.room === 0n ? "Venus isn’t taking more of this coin right now." : `The vault can take ${show(v.room)} more ${sym} right now.`) : null;
  const shares = amount && v.total !== undefined && v.supply !== undefined ? sharesFor(amount, v.total, v.supply) : undefined;
  const change = (to: Partial<Way>) => { onWay(to); setInput(""); reset(); };

  const go = async () => {
    if (!amount || !address || !at || v.shares === undefined) return;
    const vault = { address: at, abi: lendVaultAbi } as const, coin = { address: spec.coin, abi: erc20Abi } as const, short = bnb && amount > v.wrapped ? amount - v.wrapped : 0n;
    const steps: Step[] = mode === "in"
      ? [
          ...(short > 0n ? [{ label: `Wrap ${show(short)} BNB`, note: "Turns plain BNB into the form a contract can hold. It stays in your wallet.", call: { address: spec.coin, abi: wrapAbi, functionName: "deposit", value: short } } as unknown as Step] : []),
          ...(v.allowance < amount ? [{ label: `Approve ${show(amount)} test ${sym}`, call: { ...coin, functionName: "approve", args: [at, amount] } } as Step] : []),
          { label: "Put it in the vault", call: { ...vault, functionName: "deposit", args: [amount, address] } },
        ]
      : [
          // Taking everything out gives back every share, so nothing small is left behind.
          whole ? { label: "Take it all out", call: { ...vault, functionName: "redeem", args: [v.shares, address, address] } } : { label: "Take it out", call: { ...vault, functionName: "withdraw", args: [amount, address, address] } },
          ...(bnb ? [{ label: "Unwrap your BNB", note: "Turns it back into plain BNB, which also pays network fees.", wait: "", call: async (last) => {
            const out = last && parseEventLogs({ abi: lendVaultAbi, logs: last.logs as { address: Hex; data: Hex; topics: [Hex, ...Hex[]] }[] as never, eventName: "Withdraw" })[0];
            return { address: spec.coin, abi: wrapAbi, functionName: "withdraw", args: [out ? out.args.assets : amount] };
          } } as Step] : []),
        ];
    const done = mode === "in" ? "Done. The shares are in your wallet." : "It’s back in your wallet.";
    if (await tx.runAll(steps, { title: mode === "in" ? `Put ${show(amount)} ${sym} in the ${name}` : `Take ${show(amount)} ${sym} out of the ${name}`, done })) setInput("");
    await refetch();
  };

  const planned = Number(parseAmount(plan, places) ?? 0n) / 10 ** places, avg = rate?.week?.avg ?? rate?.now ?? undefined, gain = avg === undefined ? undefined : couldEarn(planned, avg, Number(months));
  return (
    <div className="g2 pairup">
      <div className="gap">
        <div className="cert pcert" data-guide="vault-mine"><div className="in">
          <Moonlight />
          <div>
            <Iso name={spec.art} size={92} />
            <p>Your {hidden ? "sealed money" : "money"} in the {name}</p>
            <p className="big d num">{!at ? "Not open yet" : hidden ? <Figure value={sealed !== undefined && v.price !== undefined ? usdtAt(sealed, (v.price * PRICE_ONE) / 10n ** BigInt(places)) : undefined} unit={sym} w={190} /> : v.position !== undefined ? <Mine>{show(v.position)} {sym}</Mine> : <Skel w={220} />}</p>
            <p className="tags"><StatusTag s={at ? "Testnet" : "Coming next"} /><Tag kind="conv">Conventional</Tag><Tag>{spec.dollar ? "Stays near $1" : "Its price moves"}</Tag><Tag>No fee</Tag></p>
          </div>
          <dl className="rowx">
            {at && <><div><dt>{hidden ? "Your sealed shares" : "Your shares"}</dt><dd className="num">{hidden ? <Figure value={sealed} unit="" /> : v.shares !== undefined ? <Mine>{neat(v.shares, sharePlaces(spec), placesFor(spec))}</Mine> : <Skel />}</dd></div>
            <div><dt>Share price</dt><dd className="num">{v.price !== undefined ? neat(v.price, places, 4) : <Skel />}</dd></div>
            <div><dt>Everyone’s total</dt><dd className="num">{v.total !== undefined ? `${show(v.total)} ${sym}` : <Skel />}</dd></div></>}
            <div><dt>Venus pays today</dt><dd className="num"><Value v={rate?.now ?? undefined} loading={waiting}>{fmtPct(rate?.now)}</Value></dd></div>
            <div><dt>7-day average</dt><dd className="num"><Value v={rate?.week?.avg} loading={waiting}>{fmtPct(rate?.week?.avg)}</Value></dd></div>
          </dl>
        </div></div>
        {note}
        {hidden && <div className="gap" ref={setSlot} />}
        <section className="panel later"><h2>What Venus has paid for {sym}</h2><RateChart h={300} coin={spec.id} /></section>
      </div>
      <div className="gap">
        {at ? (
          <section className="panel gap s" data-form>
            <h2>{mode === "in" ? `Put ${sym} in` : `Take ${sym} out`}</h2>
            <div data-guide="vault-way"><Choice label="Direction" value={mode} onChange={(m) => change({ mode: m })} options={[["in", "Put in"], ["out", "Take out"]] as const} /></div>
            {hide && <div data-guide="vault-who"><Choice label="Who can see the amount" value={hidden ? "me" : "all"} onChange={(x) => change({ hidden: x === "me" })} options={[["all", "Public"], ["me", "Private"]] as const} /></div>}
            {hidden ? <PrivateVault key={`${mode}${fill.n}`} at={secret!} way={mode} slot={slot} start={fill.amount} onChange={refetch} /> : <>
            <AmountField id="vault-amt" label="Amount" unit={sym} value={input} onChange={(x) => { touch(); setInput(x); reset(); }} onPart={(p) => have !== undefined && setInput(wholeOf((have * BigInt(p)) / 100n, places))} disabled={!v.ready || tx.busy}
              hint={have === undefined ? "Reading your balance…" : <Mine>{mode === "in" ? `In your wallet: ${show(have)} test ${sym}` : stuck ? `Ready to take out: ${show(have)} test ${sym}` : `In the vault: ${show(have)} test ${sym}`}</Mine>} />
            <Kv rows={mode === "in"
              ? [["Shares you get, about", shares ? fmtAmount(shares, sharePlaces(spec), placesFor(spec)) : "—"], ["Fee", "None"], ["Take it out", spec.market ? "Any time, while Venus has cash" : "Any time"]]
              : [["Shares you give back, about", shares ? fmtAmount(shares, sharePlaces(spec), placesFor(spec)) : "—"], ["Fee", "None"], ["Arrives", "In the same transaction"]]} />
            <FromTo to={spec.art} name={name} back={mode === "out"} />
            {stuck && mode === "out" && <Msg kind="warn" icon={<Icon name="Clock" />}>{show(v.free)} {sym} can come out right now. The rest is lent out, and frees up as borrowers pay back.</Msg>}
            {problem && <Msg kind="err">{problem}</Msg>}
            <button className="btn full" data-guide="vault-go" {...press(v.ready && !!amount && !problem && !tx.busy, go)}><Icon name="Vault" />{tx.busy ? "Working…" : mode === "in" ? "Put it in" : "Take it out"}</button>
            <TxNote state={tx.state} success={mode === "in" ? "Done. The shares are in your wallet." : "It’s back in your wallet."} />
            {mode === "in" && <p className="note">You approve this exact amount, never an unlimited one.{!spec.dollar && ` The vault pays in ${sym}. It can’t stop the price of ${sym} from falling.`}</p>}
            {mode === "in" && (v.wallet === 0n || v.wallet === undefined) && <FreeCoins v={spec} onDone={refetch} />}
            </>}
            {(own || hide) && (hidden ? <Msg icon={<Icon name="Lock" />}>Zama keeps your amount sealed from start to finish. Nobody else can read it, and that includes us.</Msg>
              : <Msg icon={<Icon name="Eye" />}>This is public: anyone can see your wallet and the amount. {hide ? "Pick Private to seal it." : <>Private comes next.{mine && <> <Link href="/app/setup">Publish it</Link></>}</>}</Msg>)}
          </section>
        ) : (
          <section className="panel gap s">
            <h2>The {name} opens next</h2>
            <p>It’s built and tested on a private copy of BNB testnet. It opens here once our team publishes it. The Stablecoin Vault is open today.</p>
            <p>What it will do: lend your {sym} on Venus, give you one share that grows, and let you take it out when you like. No owner and no fee.</p>
            {mine && <Link className="btn full" href="/app/setup">Publish the vaults</Link>}
          </section>
        )}
        <section className="panel gap s later">
          <h2>What could it earn?</h2>
          <AmountField id="plan" label="Amount" unit={sym} value={plan} onChange={setPlan} />
          <Choice label="For how long" value={months} onChange={setMonths} options={TIMES} />
          <div className="result"><span>At the 7-day average, about</span><b className="d num">{gain === undefined ? (waiting ? <Skel /> : "unavailable") : planned ? `${roughly(gain, spec.dollar ? 2 : 6)} ${sym}` : "—"}</b></div>
          <p className="note">An estimate, as if the rate never changed. It will. Test interest has no value.</p>
        </section>
      </div>
    </div>
  );
}
