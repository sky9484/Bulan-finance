"use client";
import Link from "next/link";
import { type KeyboardEvent, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAccount, useReadContracts } from "wagmi";
import { erc20Abi, registryAbi } from "@/lib/abi";
import { BOTH_NAME, defiOf, outSteps, partOf, putSteps, shiftSteps, snap, splitOf, STEP, toCross, unitsFor, unitsWorth, worthAt } from "@/lib/both";
import { deployment, explorer, isDeployed } from "@/lib/deployment";
import { useFill } from "@/lib/fill";
import { keepSplit } from "@/lib/lastSplit";
import { fmtAmount, fmtPct, parseAmount, shortAddr, withSlippage } from "@/lib/format";
import { useHelper } from "@/lib/helpers";
import { useVaultRates } from "@/lib/live";
import { usePress, useWho } from "@/lib/look";
import { newOrderId, rememberWithdrawal } from "@/lib/orders";
import { usePrefs } from "@/lib/prefs";
import { onThisComputer } from "@/lib/private";
import { fundMeta, SHELF, SIDES } from "@/lib/products";
import { useFunds } from "@/lib/useFunds";
import { useTx } from "@/lib/useTx";
import { useVaults } from "@/lib/useVaults";
import { sharesFor, worthOf } from "@/lib/vaults";
import { FaucetButton } from "../FaucetButton";
import { Icon } from "../icons";
import { Leads } from "../Leads";
import { Iso } from "../Marks";
import { OpenWithdrawals } from "../OpenWithdrawals";
import { TxNote } from "../TxNote";
import { AmountField, Choice, Kv, Mine, Msg, Skel, StatusTag, Tag } from "../ui";
import { coinsOf, wholeOf } from "../vaults/parts";
import { SplitMoon } from "./SplitMoon";

type Mode = "in" | "split" | "out";
type Part = "25" | "50" | "75" | "100";
const NOBODY = "0x0000000000000000000000000000000000000000" as const, HALF = 60;
const TITLE: Record<Mode, string> = { in: "Put money in", split: "Change your split", out: "Take money out" };
const usdt = (n: bigint) => `${fmtAmount(n)} USDT`;

/** The three funds, one of which gets the sand side. */
function FundPick({ value, onPick, holds }: { value: string; onPick: (key: string) => void; /** Units you have in each, when it matters which one you own. */ holds?: Record<string, bigint | undefined> }) {
  const all = deployment.funds, keys = (e: KeyboardEvent) => {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = all[(all.findIndex((f) => f.key === value) + step + all.length) % all.length].key;
    onPick(next);
    document.getElementById(`both-${next}`)?.focus();
  };
  return (
    <div className="field">
      <span className="lab" id="both-fund">Which fund</span>
      <div className="fpick" role="radiogroup" aria-labelledby="both-fund" data-guide="both-fund" onKeyDown={keys}>
        {all.map((f) => { const m = fundMeta(f.key), on = f.key === value; return (
          <button key={f.key} id={`both-${f.key}`} type="button" role="radio" aria-checked={on} tabIndex={on ? 0 : -1} onClick={() => onPick(f.key)}>
            <Iso name={m.emblem} size={42} /><b>{f.name.replace(/ Fund$/, "")}</b><small>{holds ? <Mine>{holds[f.key] === undefined ? "…" : `${fmtAmount(holds[f.key])} units`}</Mine> : SHELF[m.shelf]}</small>
          </button>
        ); })}
      </div>
    </div>
  );
}

/** One deposit, split between the Stablecoin Vault and a fund. You set the split on the moon, and you can change it later. */
export function BothScreen() {
  const { address } = useAccount(), user = useWho() ?? NOBODY, both = useHelper("both"), qc = useQueryClient(), tx = useTx(), press = usePress(), { side } = usePrefs(), { reset } = tx;
  const vaults = useVaults(), v = vaults.all.find((x) => x.spec.id === "USDT")!, f = useFunds(), rate = useVaultRates().data?.rates.USDT;
  const [mode, setMode] = useState<Mode>("in"), [defi, setDefi] = useState(HALF), [want, setWant] = useState<number | null>(null), [part, setPart] = useState<Part>("50"), [input, setInput] = useState(""), [key, setKey] = useState<string | null>(null);
  const [mine, setMine] = useState(false);
  useEffect(() => setMine(onThisComputer()), []);
  const reads = useReadContracts({
    contracts: [
      { address: deployment.registry, abi: registryAbi, functionName: "isEligible", args: [user] },
      { address: deployment.registry, abi: registryAbi, functionName: "isEligible", args: [both ?? NOBODY] },
      { address: deployment.stable, abi: erc20Abi, functionName: "allowance", args: [user, both ?? NOBODY] },
      { address: deployment.vault, abi: erc20Abi, functionName: "allowance", args: [user, both ?? NOBODY] },
    ],
    query: { enabled: isDeployed && !!both, refetchInterval: 20_000 },
  });
  const [listed, accepted, mayUsdt, mayShares] = (reads.data ?? []).map((r) => r.result) as [boolean?, boolean?, bigint?, bigint?];

  // What you have on each side today.
  const held = deployment.funds.map((fund) => { const s = f.funds.find((x) => x.key === fund.key)!; return { fund, s, worth: s.units !== undefined && s.nav !== undefined ? worthAt(s.units, s.nav) : s.units === 0n ? 0n : undefined }; });
  const inVault = v.position, inFunds = held.every((h) => h.worth !== undefined) ? held.reduce((t, h) => t + h.worth!, 0n) : undefined;
  const known = inVault !== undefined && inFunds !== undefined, some = known && inVault + inFunds > 0n, now = known ? defiOf(inVault, inFunds) : null;
  const most = held.reduce<(typeof held)[number] | null>((b, h) => ((h.worth ?? 0n) > (b?.worth ?? 0n) ? h : b), null);
  const picked = key ?? (mode === "split" && most ? most.fund.key : side === "shariah" ? "shariah-income" : "money-market");
  const { fund, s } = held.find((h) => h.fund.key === picked) ?? held[0], meta = fundMeta(fund.key), bps = s.feeBps ?? 0;

  // Putting in: what you typed, cut in two.
  const typed = parseAmount(input), cut = splitOf(typed ?? 0n, defi);
  const sharesOf = (n: bigint) => (v.total !== undefined && v.supply !== undefined ? sharesFor(n, v.total, v.supply) : 0n), worthOfShares = (n: bigint) => (v.total !== undefined && v.supply !== undefined ? worthOf(n, v.total, v.supply) : 0n);
  // Changing the split: what has to cross, and from which side.
  const cross = some && want !== null ? toCross(inVault, inFunds, want) : 0n;
  const gives = cross > 0n ? (want === 0 ? v.shares ?? 0n : ((n) => (n < (v.shares ?? 0n) ? n : v.shares ?? 0n))(sharesOf(cross))) : 0n;
  const backUnits = cross < 0n && s.nav ? unitsWorth(-cross, s.nav, s.units ?? 0n) : 0n;
  // Taking out: the same part of everything you have.
  const p = Number(part), outShares = partOf(v.shares ?? 0n, p), outUnits = held.map((h) => ({ ...h, units: partOf(h.s.units ?? 0n, p) })).filter((h) => h.units > 0n), outFunds = outUnits.reduce((t, h) => t + worthAt(h.units, h.s.nav ?? 0n), 0n);

  const toFund = mode === "in" ? cut.fund : mode === "split" && cross > 0n ? worthOfShares(gives) : 0n, buys = toFund > 0n && s.nav ? unitsFor(toFund, s.nav, bps) : null;
  const shares = mode === "in" && cut.vault > 0n ? sharesOf(cut.vault) : 0n;
  const change = (m: Mode) => { setMode(m); setInput(""); setWant(null); setKey(null); reset(); };
  const pull = (to: number) => { if (mode === "in") setDefi(to); else setWant(to); reset(); };
  useFill("/app/both", (x) => { const m: Mode = x.act === "out" || x.act === "split" ? x.act : "in"; change(m); if (x.into) setKey(x.into); if (x.split !== undefined) (m === "split" ? setWant : setDefi)(snap(x.split)); setInput(x.amount ?? ""); });
  const refresh = async () => { await Promise.all([reads.refetch(), vaults.refetch(), f.refetch(), qc.invalidateQueries({ queryKey: ["withdrawals"] }), qc.invalidateQueries({ queryKey: ["receipts"] })]); };

  const stale = toFund > 0n && s.nav !== undefined && s.stale, refused = toFund > 0n && accepted === false;
  const problem = mode === "in"
    ? !typed || v.wallet === undefined ? null : typed > v.wallet ? `You have ${usdt(v.wallet)}.` : (cut.vault > 0n && v.total !== undefined && shares === 0n) || (buys && buys.units === 0n) ? "That’s too little to split." : null
    : mode === "split" && cross < 0n && s.nav && worthAt(s.units ?? 0n, s.nav) + 10n ** 12n < -cross ? `You have ${usdt(worthAt(s.units ?? 0n, s.nav))} in this fund, and this needs ${usdt(-cross)}. Drag less, or pick another fund.` : null;
  const ready = !!both && v.ready && !tx.busy && !problem && !stale && !refused && (mode === "in" ? !!typed && listed !== undefined && (toFund === 0n || !!buys) : mode === "split" ? (cross > 0n ? !!buys && gives > 0n && listed !== undefined : backUnits > 0n) : outShares > 0n || outUnits.length > 0);

  const SAID = {
    in: defi === 100 ? "Done. The shares are in your wallet." : defi === 0 ? "Done. The units are in your wallet." : "Done. Vault shares and fund units are both in your wallet.",
    split: cross >= 0n ? "Done. The units are in your wallet." : "Sent. When the trustee pays you, put it in the vault from here.",
    out: outUnits.length ? "The vault part is in your wallet. The fund part comes when the trustee pays." : "It’s back in your wallet.",
  }, [done, setDone] = useState("");
  const go = async () => {
    if (!address || !both) return;
    setDone(SAID[mode]);
    let steps, title;
    if (mode === "in") {
      steps = putSteps({ both, fund, vault: cut.vault, money: cut.fund, minShares: withSlippage(shares), minUnits: withSlippage(buys?.units ?? 0n), allowed: mayUsdt ?? 0n, listed: !!listed });
      title = defi === 100 ? `Put ${usdt(cut.vault)} in the vault` : defi === 0 ? `Buy ${fund.name} for ${usdt(cut.fund)}` : `Put ${usdt(typed!)} on both sides`;
    } else if (mode === "split" && cross > 0n) {
      steps = shiftSteps({ both, fund, shares: gives, minUnits: withSlippage(buys!.units), allowed: mayShares ?? 0n, listed: !!listed });
      title = `Move ${usdt(worthOfShares(gives))} into the ${fund.name}`;
    } else {
      const from = mode === "split" ? [{ fund, units: backUnits }] : outUnits, funds = from.map((x) => ({ ...x, id: newOrderId() }));
      // Written down first, so closing the tab halfway can't lose a request.
      funds.forEach((x) => rememberWithdrawal(x.fund.router, address, x.id));
      steps = outSteps({ me: address, shares: mode === "split" ? 0n : outShares, funds });
      title = mode === "split" ? `Take ${fmtAmount(backUnits)} units out of the ${fund.name}` : part === "100" ? "Take everything out" : `Take ${part}% out of both sides`;
    }
    if (await tx.runAll(steps, { title, done: SAID[mode] })) { if (mode === "in") keepSplit({ defi, fund: fund.key }); setInput(""); setWant(null); }
    await refresh();
  };

  // What the moon shows: the split you're picking, the one you're changing, or the one you have.
  const shown = mode === "in" ? defi : mode === "split" ? want ?? now ?? HALF : now ?? HALF, moves = mode === "in" || (mode === "split" && some);
  const after = defiOf((inVault ?? 0n) + cut.vault, (inFunds ?? 0n) + cut.fund - (buys?.fee ?? 0n)), both2 = (d: number) => `${d}% DeFi, ${100 - d}% TradFi`;
  const amounts: [bigint, bigint] | null = mode === "in" ? (typed ? [cut.vault, cut.fund] : null) : !some ? null : mode === "split" ? [inVault - cross, inFunds + cross] : [worthOfShares(outShares), outFunds];
  const pays = rate?.week ? `Pays ${fmtPct(rate.week.avg)} a year, 7-day average` : rate?.now != null ? `Pays ${fmtPct(rate.now)} a year now` : "Earns interest";
  const under: [string, string] = mode === "out" ? ["In your wallet at once", "When the trustee pays"] : mode === "split" ? ["In the vault after this", "In your funds after this"] : [pays, buys ? `${fund.name}, about ${fmtAmount(buys.units)} units` : fund.name];
  const mixed = meta.shelf === "shariah" && (mode === "in" ? defi > 0 : mode === "split" && cross > 0n && want !== 0);

  return (
    <div className="gap">
      {(vaults.isError || f.isError || reads.isError) && <Msg kind="err">Some figures couldn’t be read from BNB Chain. We’ll keep trying.</Msg>}
      <div className="g2 pairup">
        <div className="gap">
          <div className="cert pcert bothcard" data-guide="both-moon"><div className="in">
            <SplitMoon defi={shown} fund={meta.emblem} now={mode === "split" ? now : undefined} onChange={moves ? pull : undefined} />
            <input className="splitbar" type="range" min={0} max={100} step={STEP} value={shown} disabled={!moves || tx.busy} aria-label="How much goes to DeFi" aria-valuetext={both2(shown)} style={{ "--at": `${shown}%` } as React.CSSProperties} onChange={(e) => pull(Number(e.target.value))} />
            <div className="bothpair">
              {(["defi", "tradfi"] as const).map((k, i) => <div key={k}><span className={`sidedot ${k}`}>{SIDES[k].name}</span><b className="d num">{amounts ? (mode === "in" ? usdt(amounts[i]) : <Mine>{usdt(amounts[i])}</Mine>) : `${i ? 100 - shown : shown}%`}</b><small>{under[i]}</small></div>)}
            </div>
            <dl className="rowx">
              <div><dt>In the vault now</dt><dd className="num">{inVault !== undefined ? <Mine>{coinsOf(inVault, v.spec)}</Mine> : <Skel />}</dd></div>
              <div><dt>In funds now</dt><dd className="num">{inFunds !== undefined ? <Mine>{fmtAmount(inFunds)}</Mine> : <Skel />}</dd></div>
              <div><dt>Your split now</dt><dd className="num">{!known ? <Skel /> : now === null ? "Nothing yet" : <Mine>{now} / {100 - now}</Mine>}</dd></div>
            </dl>
            <p className="tags"><StatusTag s={both ? "Testnet" : "Coming next"} /><Tag kind="conv">Vault: conventional</Tag><Tag kind={meta.shelf}>Fund: {SHELF[meta.shelf].toLowerCase()}</Tag></p>
          </div></div>
          {deployment.funds.map((d) => <OpenWithdrawals key={d.key} fund={d} onChange={refresh} later />)}
        </div>
        {!both ? (
          <section className="panel gap s" data-form>
            <h2>{BOTH_NAME} opens next</h2>
            <p>The contract is built and tested. Once our team publishes it on testnet, one deposit does both halves. Until then it takes two steps.</p>
            {defi < 100 && <FundPick value={fund.key} onPick={setKey} />}
            <div className="gap s">
              {defi > 0 && <Link className="btn line full" href="/app/vault">Put {defi}% in the Stablecoin Vault</Link>}
              {defi < 100 && <Link className="btn line full" href={`/app/funds/${fund.key}`}>Put {100 - defi}% in the {fund.name}</Link>}
              {mine && <Link className="btn full" href="/app/setup">Publish it</Link>}
            </div>
          </section>
        ) : (
          <section className="panel gap s" data-form>
            <h2>{TITLE[mode]}</h2>
            <div data-guide="both-way"><Choice label="What you want to do" value={mode} onChange={change} options={[["in", "Put in"], ["split", "Change"], ["out", "Take out"]] as const} /></div>
            {mode === "in" ? (
              <>
                <AmountField id="both-amt" label="Amount" unit="USDT" value={input} onChange={(x) => { setInput(x); reset(); }} onPart={(x) => v.wallet !== undefined && setInput(wholeOf(partOf(v.wallet, x), 18))} disabled={v.wallet === undefined || tx.busy} hint={v.wallet === undefined ? "Reading your balance…" : <Mine>In your wallet: {fmtAmount(v.wallet)} test USDT</Mine>} />
                {defi < 100 && <FundPick value={fund.key} onPick={(k) => { setKey(k); reset(); }} />}
                <Kv rows={[
                  defi < 100 && ["You get at least", buys ? `${fmtAmount(withSlippage(buys.units), 18, 4)} units` : "—"],
                  ["Fee", defi === 100 ? "None" : buys ? `${fmtAmount(buys.fee, 18, 2)} USDT, the fund’s ${(bps / 100).toFixed(2)}%` : `The fund’s ${(bps / 100).toFixed(2)}%`],
                  ["Your split after", typed && known && after !== null ? <Mine>{both2(after)}</Mine> : "—"],
                ]} />
              </>
            ) : !known ? <><Skel w={240} /><Skel w={180} /></> : !some ? (
              <><p>You have nothing on either side yet. Put some money in first.</p><button type="button" className="btn line full" onClick={() => change("in")}>Put money in</button></>
            ) : mode === "split" ? (
              <>
                <p>{want === null || cross === 0n ? <>Drag the moon to the split you want. The dashed line stays where you are now.</> : cross > 0n ? <>This moves <Mine><b className="num">{usdt(worthOfShares(gives))}</b></Mine> out of the vault and into a fund, in one go.</> : <>This takes <Mine><b className="num">{usdt(-cross)}</b></Mine> out of a fund. The trustee pays it to your wallet, then you put it in the vault.</>}</p>
                <FundPick value={fund.key} onPick={(k) => { setKey(k); reset(); }} holds={Object.fromEntries(held.map((h) => [h.fund.key, h.s.units]))} />
                {cross !== 0n && <Kv rows={cross > 0n ? [
                  ["You get at least", buys ? `${fmtAmount(withSlippage(buys.units), 18, 4)} units` : "—"],
                  ["Fee", buys ? `${fmtAmount(buys.fee, 18, 2)} USDT, the fund’s ${(bps / 100).toFixed(2)}%` : "—"],
                  ["Arrives", "In the same transaction"],
                ] : [
                  ["You give back", <Mine key="u">{fmtAmount(backUnits, 18, 4)} units</Mine>],
                  ["Paid by", "The trustee, at the price that day"],
                  ["Until then", "Your units are locked. You can cancel"],
                ]} />}
              </>
            ) : (
              <>
                <Choice label="How much of it" value={part} onChange={(x) => { setPart(x); reset(); }} options={[["25", "25%"], ["50", "50%"], ["75", "75%"], ["100", "All"]] as const} />
                <Kv rows={[
                  ["From the vault, at once", <Mine key="v">{usdt(worthOfShares(outShares))}</Mine>],
                  ...outUnits.map((h): [string, React.ReactNode] => [`From the ${h.fund.name}`, <Mine key={h.fund.key}>{fmtAmount(h.units, 18, 4)} units, about {usdt(worthAt(h.units, h.s.nav ?? 0n))}</Mine>]),
                  outUnits.length > 0 && ["The fund part arrives", "When the trustee pays, at that day’s price"],
                  ["Fee", "None"],
                ]} />
              </>
            )}
            {stale && <Msg kind="warn" icon={<Icon name="Clock" />}><b>This fund isn’t selling right now.</b> Its price is more than {s.maxAge ? Math.round(s.maxAge / 86_400) : 7} days old. {mode === "in" ? "Drag all of it to DeFi, or wait for a new price." : "Wait for a new price."}</Msg>}
            {refused && <Msg kind="warn">The fund’s manager hasn’t accepted {BOTH_NAME}, so it can’t buy units for you. You can still <Link href={`/app/funds/${fund.key}`}>buy them yourself</Link>.</Msg>}
            {mixed && <Msg icon={<Icon name="Coins" />}>The vault part earns interest. If you avoid interest, <Link href={`/app/funds/${fund.key}`}>buy the {fund.name} by itself</Link>.</Msg>}
            {toFund > 0n && listed === false && address && !refused && <Msg icon={<Icon name="Seal" />}>Your first time in a fund takes one extra confirmation. It passes the demo check.</Msg>}
            {problem && <Msg kind="err">{problem}</Msg>}
            {(mode === "in" || some) && <button type="button" className="btn full" data-guide="both-go" {...press(ready, go)}>{tx.busy ? "Working…" : mode === "in" ? (defi === 100 ? "Put it in the vault" : defi === 0 ? "Buy the fund" : "Put it on both sides") : mode === "out" ? "Take it out" : cross < 0n ? "Ask the fund to pay" : "Move it to the fund"}</button>}
            <TxNote state={tx.state} success={done} />
            {mode === "in" && <p className="note">You approve this exact amount, never an unlimited one. {BOTH_NAME} takes no fee of its own.</p>}
            {mode === "in" && v.wallet === 0n && <FaucetButton onDone={refresh} />}
          </section>
        )}
      </div>
      <section className="gap s"><h2 className="asks">Not sure how to split it?</h2><Leads from="/app/both" /></section>
      <section className="panel">
        <h2>How it works</h2>
        <div className="flow isoflow">
          {([["wallet", "One deposit", "You approve the exact amount, then split it in one go. If either part can’t go through, neither does."], ["vault", "The vault part", "It earns interest, and you can take it out whenever you like."], [meta.emblem, "The fund part", "It goes straight to the trustee. Units arrive at the price the manager signed."], ["both", "Change your mind", "Move money from the vault into a fund in one go. The other way waits for the trustee."]] as const).map(([art, t, x]) => <div key={t}><Iso name={art} size={104} /><b>{t}</b><p>{x}</p></div>)}
        </div>
      </section>
      <div className="g2">
        <section className="panel gap s">
          <h2>What could go wrong</h2>
          <ul className="does">{[
            ["The fund’s price falls", "Your units are worth less. The vault part doesn’t protect you from that."],
            ["The vault’s interest drops, or stops", "The rate changes every day. On testnet our team pays it in."],
            ["You need all of it today", "The vault pays at once. The fund pays when its trustee does."],
            ["A fault in the code", "Nobody outside has audited it yet."],
          ].map(([b, x]) => <li key={b}><b>{b}</b><p>{x}</p></li>)}</ul>
        </section>
        <section className="panel">
          <h2>Check it yourself</h2>
          <Kv rows={[
            ["Who runs it", "Nobody. It has no owner"],
            ["Your money", "Passes through. It never stays"],
            ["What it can use", "This vault and three funds"],
            ["Its own fee", "None"],
            both ? ["Contract", <a key="c" href={`${explorer}/address/${both}`} target="_blank" rel="noreferrer">{shortAddr(both)} on BscScan</a>] : null,
            ["With real money", "The fund’s licensed manager has to accept it first"],
          ]} />
        </section>
      </div>
    </div>
  );
}
