"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAccount } from "wagmi";
import { erc20Abi } from "@/lib/abi";
import { fmtPct, parseAmount } from "@/lib/format";
import { follow, gainedOf, growth, type Note, readNote, saveNote } from "@/lib/interest";
import { useVaultRates } from "@/lib/live";
import { usePress, useWho } from "@/lib/look";
import { usePrivate } from "@/lib/private";
import { type Step, useTx } from "@/lib/useTx";
import { useVault } from "@/lib/useVault";
import { useVaults } from "@/lib/useVaults";
import { lendVaultAbi } from "@/lib/vaults";
import { FaucetButton } from "./FaucetButton";
import { Icon } from "./icons";
import { Iso } from "./Marks";
import { TxNote } from "./TxNote";
import { AmountField, Choice, Kv, Mine, Moonlight, Msg, Skel, StatusTag, Tag } from "./ui";
import { coinsOf, wholeOf } from "./vaults/parts";

const CENT = 10n ** 16n, YEARS = [[1, "1 year"], [5, "5 years"], [10, "10 years"]] as const;
const dollars = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
type Mode = "in" | "gain" | "out";

/** What somebody put in and what it earned since, counted on this device. */
function useInterest(vault: `0x${string}` | null, shares: bigint | undefined, worth: bigint | undefined) {
  const who = useWho(), key = `${vault}${who}`, [kept, setKept] = useState<{ key: string; note: Note } | null>(null);
  useEffect(() => {
    if (!vault || !who || shares === undefined || worth === undefined) return;
    const was = kept?.key === key ? kept.note : readNote(vault, who), note = follow(was, shares, worth, Math.floor(Date.now() / 1000));
    if (kept?.key === key && note.shares === kept.note.shares && note.base === kept.note.base) return;
    saveNote(vault, who, note);
    setKept({ key, note });
  }, [vault, who, key, shares, worth, kept]);
  return kept?.key === key && kept.note.shares === shares ? kept.note : undefined;
}

/** Savings for people who don't want to learn DeFi: one number, put in, take the interest, take it out. It uses the Stablecoin Vault as it is, so the shares stay in their own wallet. */
export function EarnScreen() {
  const { address } = useAccount(), press = usePress(), tx = useTx(), vaults = useVaults(), ours = useVault(), rates = useVaultRates(), payday = !!usePrivate()?.moon;
  const v = vaults.all.find((x) => x.spec.id === "USDT")!, { spec, at, position, shares } = v, note = useInterest(at, shares, position), gained = note && position !== undefined ? gainedOf(note, position) : undefined;
  const [mode, setMode] = useState<Mode>("in"), [input, setInput] = useState(""), [part, setPart] = useState<"25" | "50" | "75" | "100">("100");
  const rate = rates.data?.rates.USDT, avg = rate?.week?.avg ?? rate?.now ?? undefined, typed = parseAmount(input, spec.places), show = (n: bigint | undefined) => coinsOf(n, spec);
  const some = !!position && position > 0n, on: Mode = some ? mode : "in", all = part === "100", out = position === undefined ? undefined : (position * BigInt(part)) / 100n;
  const problem = on === "in" && typed && v.wallet !== undefined && typed > v.wallet ? `You have ${show(v.wallet)} test USDT.` : null, worthTaking = gained !== undefined && gained >= CENT;
  const ready = !!address && v.ready && !tx.busy && (on === "in" ? !!typed && !problem : on === "gain" ? worthTaking : !!out);
  const change = (m: Mode) => { setMode(m); tx.reset(); }, refresh = async () => { await Promise.all([vaults.refetch(), ours.refetch()]); };

  const go = async () => {
    if (!address || !at || shares === undefined) return;
    const vault = { address: at, abi: lendVaultAbi } as const;
    const steps: Step[] = on === "in"
      ? [...(v.allowance < typed! ? [{ label: `Approve ${show(typed!)} test USDT`, call: { address: spec.coin, abi: erc20Abi, functionName: "approve", args: [at, typed!] } } as Step] : []), { label: "Put it in", call: { ...vault, functionName: "deposit", args: [typed!, address] } }]
      : on === "gain" ? [{ label: "Take my interest", note: "Your savings stay in and keep earning.", call: { ...vault, functionName: "withdraw", args: [gained!, address, address] } }]
      // Everything means every share, so nothing small is left behind.
      : [all ? { label: "Take it all out", call: { ...vault, functionName: "redeem", args: [shares, address, address] } } : { label: `Take ${part}% out`, call: { ...vault, functionName: "withdraw", args: [out!, address, address] } }];
    const title = on === "in" ? `Put ${show(typed!)} USDT in your savings` : on === "gain" ? `Take ${show(gained)} USDT of interest` : `Take ${show(out)} USDT out of your savings`;
    if (await tx.runAll(steps, { title, done: on === "in" ? "It’s in, and it’s yours. Take it out on any day." : "It’s in your wallet." })) setInput("");
    await refresh();
  };

  const base = some ? Number(position) / 1e18 : 1_000;
  return (
    <div className="gap">
      {vaults.isError && <Msg kind="err">Some figures couldn’t be read from BNB Chain. We’ll keep trying.</Msg>}
      <div className="g2 pairup">
        <div className="gap">
          <div className="cert pcert" data-guide="earn-card"><div className="in">
            <Moonlight />
            <div>
              <Iso name="vault" size={92} />
              <p>Your savings today</p>
              <p className="big d num">{position !== undefined ? <Mine>{show(position)} USDT</Mine> : <Skel w={220} />}</p>
              <p className="tags"><StatusTag s="Testnet" /><Tag kind="conv">Conventional</Tag><Tag>Take it out any day</Tag><Tag>No fee</Tag></p>
            </div>
            <dl className="rowx">
              <div><dt>You put in</dt><dd className="num">{note ? <Mine>{show(note.base)}</Mine> : <Skel />}</dd></div>
              <div><dt>Interest so far</dt><dd className="num">{gained !== undefined ? <Mine>{show(gained)}</Mine> : <Skel />}</dd></div>
              <div><dt>Venus’s 7-day average</dt><dd className="num">{avg !== undefined ? `${fmtPct(avg)} a year` : rates.isLoading ? <Skel /> : "unavailable"}</dd></div>
            </dl>
            {some && note && <p className="note">Counted on this device since {new Date(note.since * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}.</p>}
          </div></div>
          {ours.quiet && <Msg kind="warn" icon={<Icon name="Clock" />}><b>No interest is being added right now.</b> On testnet our team adds it by hand, following Venus’s rate.</Msg>}
          <section className="panel gap s later" data-guide="earn-longer">
            <h2>The longer it stays</h2>
            <p>You earn for every day your money is in. Interest you leave in earns interest too.</p>
            <table className="stack">
              <thead><tr><th>What {some ? "your savings" : "1,000 USDT"} could earn</th><th>Take it every month</th><th>Leave it in</th></tr></thead>
              <tbody>{YEARS.map(([n, name]) => { const g = avg === undefined ? null : growth(base, avg, n), cell = (x: number) => { const t = `${dollars(x)} USDT`; return some ? <Mine>{t}</Mine> : t; }; return <tr key={n}><td data-l="In">{name}</td><td className="num" data-l="Take it every month">{g ? cell(g.taken) : "—"}</td><td className="num" data-l="Leave it in"><b>{g ? cell(g.left) : "—"}</b></td></tr>; })}</tbody>
            </table>
            <p className="note">An estimate, as if Venus’s 7-day average never changed. It will, and it can fall. Test interest has no value.</p>
          </section>
        </div>
        <section className="panel gap s" data-form data-guide="earn-form">
          <h2>{on === "in" ? "Put money in" : on === "gain" ? "Take my interest" : "Take money out"}</h2>
          {some && <Choice label="What you want to do" value={on} onChange={change} options={[["in", "Put in"], ["gain", "Interest"], ["out", "Take out"]] as const} />}
          {on === "in" && <>
            <AmountField id="earn-amt" label="Amount" unit="USDT" value={input} disabled={!v.ready || tx.busy} onChange={(x) => { setInput(x); tx.reset(); }} onPart={(p) => v.wallet !== undefined && setInput(wholeOf((v.wallet * BigInt(p)) / 100n, spec.places))} hint={v.wallet === undefined ? "Reading your balance…" : <Mine>In your wallet: {show(v.wallet)} test USDT</Mine>} />
            <Kv rows={[["Take it out", "Any day, all of it"], ["Who can take it", "Only you"], ["Fee", "None"]]} />
          </>}
          {on === "gain" && <><div className="result"><span>Ready to take</span><b className="d num">{gained !== undefined ? <Mine>{show(gained)} USDT</Mine> : <Skel />}</b></div>
            <p>{worthTaking ? "It goes to your wallet. What you put in stays, and keeps earning." : "It’s less than a cent so far. Come back later."}</p></>}
          {on === "out" && <><Choice label="How much of it" value={part} onChange={(x) => { setPart(x); tx.reset(); }} options={[["25", "25%"], ["50", "50%"], ["75", "75%"], ["100", "All"]] as const} />
            <Kv rows={[["You get, about", out === undefined ? "—" : <Mine key="o">{show(out)} USDT</Mine>], ["When", "Right away"], ["Penalty", "None"]]} /></>}
          {problem && <Msg kind="err">{problem}</Msg>}
          <button type="button" className="btn full" data-guide="earn-go" {...press(ready, go)}>{tx.busy ? "Working…" : on === "in" ? "Put it in" : on === "gain" ? "Take my interest" : all ? "Take it all out" : "Take it out"}</button>
          <TxNote state={tx.state} success={on === "in" ? "It’s in, and it’s yours. Take it out on any day." : "It’s in your wallet."} />
          {on === "in" && v.wallet === 0n && <FaucetButton onDone={refresh} />}
          <Msg icon={<Icon name="Eye" />}>This is public: anyone can see your wallet and the amount.{payday && <> <Link href="/app/moon">Payday</Link> keeps it sealed.</>}</Msg>
        </section>
      </div>
      <div className="g2">
        <section className="panel gap s">
          <h2>Another way to earn</h2>
          <ul className="does">
            {payday && <li><b><Link href="/app/moon">Payday</Link></b><p>Your interest moves by itself every full moon. The longer you stay, the less of it we keep.</p></li>}
            <li><b><Link href="/app/yield">A fixed rate</Link></b><p>You know the rate on day one, and wait for the date. Leave early, and you sell at that day’s price.</p></li>
            <li><b><Link href="/app/funds/shariah-income">Shariah Income Fund</Link></b><p>These savings earn interest. If you avoid it, look at this demo fund instead.</p></li>
          </ul>
        </section>
        <section className="panel gap s">
          <h2>Good to know</h2>
          <ul className="does">{[["It isn’t a bank deposit", "Nobody insures or guarantees it, and the rate changes every day."], ["USDT is meant to stay at $1", "Nothing guarantees that either."], ["A fault in the code", "Nobody outside has audited it yet."]].map(([b, p]) => <li key={b}><b>{b}</b><p>{p}</p></li>)}</ul>
        </section>
      </div>
    </div>
  );
}
