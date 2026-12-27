"use client";
import Link from "next/link";
import { useState } from "react";
import { type Address, type Hex, zeroAddress } from "viem";
import { useAccount, usePublicClient, useReadContracts } from "wagmi";
import { erc20Abi, registryAbi } from "@/lib/abi";
import type { IsoName } from "@/lib/art";
import { demoCheck } from "@/lib/both";
import { deployment, explorer } from "@/lib/deployment";
import { useFill } from "@/lib/fill";
import { fmtAmount, fmtPct, parseAmount, shortAddr } from "@/lib/format";
import { useVaultRates } from "@/lib/live";
import { usePress } from "@/lib/look";
import { choiceData, COUNT_AT_ONCE, earned, feeAfter, FULL, fullness, GOES, inGroups, isFullMoon, moonAbi, nextFullMoon, PAY_AT_ONCE, settleAndPay, sharesFor, worthAt } from "@/lib/moon";
import { fundMeta } from "@/lib/products";
import { usePrivate } from "@/lib/private";
import { SEALED_DECIMALS, sealedAbi } from "@/lib/sealed";
import { type Payday, useMoon } from "@/lib/useMoon";
import { useMine, useOpened, useSealed } from "@/lib/useSealed";
import { type Call, type Step, useTx } from "@/lib/useTx";
import { CHAIN } from "@/lib/wagmi";
import { doneByHand } from "@/lib/watch";
import { FaucetButton } from "../FaucetButton";
import { Icon } from "../icons";
import { Iso } from "../Marks";
import { MoonFill } from "../MoonFill";
import { Figure, isPerson, money, OpenBar, PersonField, useNow } from "../private/parts";
import { TxNote } from "../TxNote";
import { AmountField, Choice, Kv, Mine, Msg, Skel, StatusTag } from "../ui";

type Mode = "in" | "goes" | "out";
type Part = "25" | "50" | "75" | "100";
/** Where interest can go, as the screen asks it: your savings, your own wallet, somebody else's, or a fund. */
type Pick = "stay" | "mine" | "gift" | string;
const day = (unix: number) => new Date(unix * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "long" });
const when = (unix: number) => new Date(unix * 1000).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
/** "3 days", "5 h 12 min", "4:05". */
export const till = (s: number) => (s >= 172_800 ? `${Math.floor(s / 86_400)} days` : s >= 3_600 ? `${Math.floor(s / 3_600)} h ${Math.floor((s % 3_600) / 60)} min` : `${Math.floor(Math.max(0, s) / 60)}:${String(Math.max(0, s) % 60).padStart(2, "0")}`);
const people = (n: number) => `${n} ${n === 1 ? "person" : "people"}`;
/** 1,000 parts of ten thousand is "10%", and 875 is "8.75%". */
const pct = (parts: number) => `${parts / 100}%`;
const same = (a?: string, b?: string) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

/** Everybody's interest lands on the same night, at full moon. It's worked out while it's sealed, so nobody can tell who earned what. */
export function MoonScreen() {
  const { address } = useAccount(), m = useMoon(), s = useSealed(m.at), tx = useTx(), press = usePress(), now = useNow(), seen = useOpened(), reads = usePublicClient({ chainId: CHAIN.id }), rate = useVaultRates().data?.rates.USDT;
  const [mode, setMode] = useState<Mode>("in"), [input, setInput] = useState(""), [from, setFrom] = useState<"plain" | "sealed">("plain"), [picked, setPicked] = useState<Pick | null>(null), [who, setWho] = useState(""), [part, setPart] = useState<Part>("50"), [done, setDone] = useState("");
  const wallet = useReadContracts({
    contracts: [{ address: deployment.stable, abi: erc20Abi, functionName: "balanceOf", args: [address ?? zeroAddress] }, { address: deployment.stable, abi: erc20Abi, functionName: "allowance", args: [address ?? zeroAddress, m.at ?? zeroAddress] }, { address: deployment.registry, abi: registryAbi, functionName: "isEligible", args: [address ?? zeroAddress] }] as const,
    query: { enabled: !!address && !!m.at, refetchInterval: 15_000 },
  });
  const [plain, allowed, listed] = [wallet.data?.[0].result, wallet.data?.[1].result, wallet.data?.[2].result], me = m.member, night = m.next;
  useMine(m.at, [me?.shares, me?.cost, ...m.past.map((p) => p.mine?.shares)]);
  useFill("/app/moon", (x) => { setMode(x.act === "out" ? "out" : x.act === "goes" ? "goes" : "in"); setInput(x.amount ?? ""); if (x.into) setPicked(x.into); });
  const read = (h?: Hex) => (h ? (seen[h] as bigint | undefined) : 0n), shares = me ? read(me.shares) : 0n, cost = me ? read(me.cost) : 0n, price = m.price;
  const worth = shares !== undefined && price ? worthAt(shares, price) : undefined, gain = shares !== undefined && cost !== undefined && price ? earned(shares, cost, price) : undefined;
  const held = s.held.find((h) => h.id === "vault"), moons = m.moons ?? 0, full = me ? fullness(me.since, now) : 0;

  // Savings sit in their own contract, so one signature opens them together with the sealed coins.
  const closed = !!me && (shares === undefined || cost === undefined), openMine = () => void s.zama.open([...(me ? [me.shares, me.cost].map((handle) => ({ handle, contract: m.at! })) : []), ...s.held.map((h) => ({ handle: h.handle, contract: h.token }))]);

  // Where the interest goes. What you chose before stays chosen until you pick something else.
  const funds = m.places.filter((p) => p.goes >= GOES.fund), was: Pick = !me || me.goes === GOES.stay ? "stay" : me.goes === GOES.wallet ? (same(me.to, address) ? "mine" : "gift") : funds.find((p) => p.goes === me.goes)?.key ?? "stay";
  const pick = picked ?? was, other = who || (was === "gift" && me ? me.to : ""), fund = funds.find((p) => p.key === pick);
  const goes = pick === "stay" ? GOES.stay : fund ? fund.goes : GOES.wallet, to = pick === "stay" ? zeroAddress : pick === "gift" ? (isPerson(other, address) ? (other.trim() as Address) : null) : address ?? null;
  const TILES: { id: Pick; art: IsoName; name: string; note: string }[] = [
    { id: "stay", art: "vault", name: "More savings", note: "It earns too" }, { id: "mine", art: "wallet", name: "My wallet", note: "Sealed USDT" }, { id: "gift", art: "send", name: "Somebody else", note: "Parents, a child, a cause" },
    ...funds.map((p) => ({ id: p.key, art: fundMeta(p.key).emblem as IsoName, name: p.name.replace(/ Fund$/, ""), note: "Fund units" })),
  ];
  const lands = pick === "stay" ? "stays in your savings" : pick === "mine" ? "goes to your wallet, as sealed USDT" : pick === "gift" ? "goes to the wallet you named" : `buys units of the ${fund?.name ?? "fund"}`;

  const typed = parseAmount(input, from === "plain" ? 18 : SEALED_DECIMALS), have = from === "plain" ? plain : held?.value, unit = from === "plain" ? "USDT" : "shares";
  const small = from === "plain" && !!typed && typed < 10n ** 16n, problem = mode !== "in" || !typed ? null : small ? "Put in at least 0.01 USDT." : have !== undefined && typed > have ? `You have ${from === "plain" ? fmtAmount(have) : money(have)} ${unit}.` : null;
  const out = shares !== undefined ? (shares * BigInt(part)) / 100n : undefined;
  const refresh = async () => { await Promise.all([m.refetch(), s.refetch(), wallet.refetch()]); };
  const run = (steps: Step[], title: string, words: string) => { setDone(words); return doneByHand(async () => { const ok = await tx.runAll(steps, { title, done: words }); await refresh(); return ok; }); };
  const at = { address: m.at!, abi: moonAbi } as const;
  const go = async () => {
    if (!address || to === null) return;
    const first = demoCheck(!fund || !!listed);
    if (mode === "goes") { if (await run([...first, { label: `Your interest ${lands}`, note: "From the next payday on. You can change it any time.", call: { ...at, functionName: "choose", args: [goes, to] } as unknown as Call }], "Choose where your interest goes", `Saved. Your interest ${lands}.`)) setPicked(null); return; }
    if (mode === "out") {
      if (!out) return;
      await run([part === "100" ? { label: "Take everything out", note: "Your moon starts empty if you come back.", call: { ...at, functionName: "leave" } as unknown as Call }
        : { label: `Take ${part}% out`, note: "Sealed on this device first, so nobody sees how much.", wait: "Sealing the amount on this device.", call: async () => ({ ...at, functionName: "takeOut", args: [...(await s.zama.seal(m.at!, out))] }) }], part === "100" ? "Take all your savings out" : `Take ${part}% of your savings out`, "It’s in your wallet, as sealed vault shares.");
      return;
    }
    if (!typed || problem) return;
    const steps: Step[] = from === "plain"
      ? [...first, ...((allowed ?? 0n) < typed ? [{ label: `Approve ${fmtAmount(typed)} test USDT`, call: { address: deployment.stable, abi: erc20Abi, functionName: "approve", args: [m.at!, typed] } } as Step] : []), { label: "Put it in your savings", note: "How much goes in is public, because plain USDT is moving. From then on it’s sealed.", call: { ...at, functionName: "putIn", args: [typed, goes, to] } as unknown as Call }]
      : [...first, { label: "Move your sealed shares in", note: "Nobody sees how much.", wait: "Sealing the amount on this device.", call: async () => ({ address: held!.token, abi: sealedAbi, functionName: "confidentialTransferAndCall", args: [m.at!, ...(await s.zama.seal(held!.token, typed)), choiceData(goes, to)] }) }];
    if (await run(steps, "Put money in your full-moon savings", `Done. At full moon your interest ${lands}.`)) { setInput(""); setPicked(null); }
  };

  /** Who still has something waiting at one place, asked at the last moment, because the step before may have just put it there. */
  const waitingAt = async (id: number, goes: number) => { const list = await reads!.readContract({ ...at, functionName: "people" }), due = await Promise.all(list.map((x) => reads!.readContract({ ...at, functionName: "dueTo", args: [id, x] }))); return list.filter((_, i) => due[i].side === goes && !/^0x0*$/.test(due[i].shares)); };
  const payCall = (id: number, list: readonly Address[]) => ({ ...at, functionName: "pay", args: [id, list] }) as unknown as Call;
  /** Everything a payday still needs, in as few confirmations as possible. Anyone may press it, and everybody gets paid. */
  const start = async (p: Payday) => {
    const steps: Step[] = [], early = p.state === "waiting" || p.state === "counting";
    if (early) inGroups(m.uncounted, COUNT_AT_ONCE).forEach((g, i, all) => steps.push({ label: all.length > 1 ? `Count everybody in, ${i + 1} of ${all.length}` : "Count everybody in", note: "Works out each person’s interest while it’s sealed.", call: { ...at, functionName: "count", args: [g] } as unknown as Call }));
    if (early && !m.uncounted.length) steps.push({ label: "Close the counting", note: "Adds each place up, still sealed.", call: { ...at, functionName: "close" } as unknown as Call });
    for (const { place, state } of p.sides) {
      // Before the counting we know who chose what. After it, the contract says how each place stands.
      const crowd = early ? m.picked(place.goes).length : p.owed.filter((o) => o.goes === place.goes).length, opens = early ? crowd >= m.fewest : state === "opening";
      if (!crowd && !opens) continue;
      let list: Address[] = [];
      if (opens) steps.push({
        label: `Open one total and pay ${place.goes === GOES.wallet ? "the wallets" : `the ${place.name}`}`, note: "One figure for everybody together. Each person’s own part stays sealed.", wait: "Zama is opening one total, and nothing else. This takes up to a minute.",
        call: async () => {
          list = await waitingAt(p.id, place.goes);
          const t = await s.zama.total(await reads!.readContract({ ...at, functionName: "toOpen", args: [p.id, place.goes] }));
          return settleAndPay(m.at!, p.id, place.goes, t.value, t.proof, list);
        },
      });
      for (let i = opens ? 1 : 0; i * PAY_AT_ONCE < crowd; i++) steps.push({ label: opens ? "Hand out the rest" : `Give the ${place.name === "A wallet" ? "wallets" : place.name} part back`, note: opens ? "Each part goes only where that person said." : "Too few people picked it, so everybody’s interest goes back to their savings.", wait: "Looking up who’s waiting.", call: async () => { if (!i) list = await waitingAt(p.id, place.goes); return payCall(p.id, list.slice(i * PAY_AT_ONCE, (i + 1) * PAY_AT_ONCE)); } });
    }
    if (steps.length) await run(steps, isFullMoon(p.at) ? "Pay everybody, it’s full moon" : "Pay everybody", "Payday is done. Everybody’s part is where they said it should go.");
  };

  if (!m.on) return null;
  const due = !!night && now >= night.at, unfinished = m.past.filter((p) => p.state === "closing" || p.owed.length > 0), practice = !!night && !isFullMoon(night.at), sky = nextFullMoon(now);
  const ready = !!address && to !== null && !tx.busy && (mode === "in" ? !!typed && !problem && have !== undefined && (!fund || listed !== undefined) : mode === "goes" ? !!me && (pick !== was || (pick === "gift" && !same(other, me.to))) : !!out);
  return (
    <div className="gap">
      <Earlier onDone={refresh} />
      {m.isError && <Msg kind="err">Some figures couldn’t be read from BNB Chain. We’ll keep trying.</Msg>}
      <div className="g2 pairup">
        <div className="gap">
          <div className="cert pcert" data-guide="moon-card"><div className="in">
            <div className="moontop">
              <MoonFill done={Math.round(full * 1000)} of={1000} size={132} label={me ? `Your moon is ${Math.round(full * 100)}% full` : "Your moon is empty"} />
              <div><small>{due ? "It’s payday" : "Next payday"}</small><b className="d num">{!night ? <Skel w={140} /> : due ? "Now" : till(night.at - now)}</b><p className="note">{night ? when(night.at) : ""}{practice ? `. A practice one. The real full moon is ${day(sky)}` : ""}</p></div>
            </div>
            <dl className="rowx">
              <div><dt>Your savings</dt><dd className="num">{me === undefined ? <Skel /> : !me ? "Nothing yet" : <Figure value={worth} unit="USDT" w={90} />}</dd></div>
              <div><dt>Interest since last payday</dt><dd className="num">{me === undefined ? <Skel /> : !me ? "—" : <Figure value={gain} unit="USDT" digits={4} w={90} />}</dd></div>
              <div><dt>We keep</dt><dd className="num">{pct(m.fee ?? 1_000)} of the interest</dd></div>
            </dl>
            <p className="tags"><StatusTag s="Testnet" /><span className="tag">{people(m.people.length)} in</span>{rate?.now != null && <span className="tag">Earns {fmtPct(rate.now)} a year today</span>}</p>
          </div></div>
          {me && <OpenBar s={s} what="my savings" locked={closed} open={openMine} />}
          <section className="panel gap s" data-guide="moon-payday">
            <h2>{due ? "It’s payday" : "Paydays"}</h2>
            {night && (due ? <><p>{people(m.people.length)} get paid when somebody presses this. It can be you, it can be anyone, and nobody can send the money anywhere else.</p><button type="button" className="btn" disabled={tx.busy || !address || (!m.uncounted.length && night.state !== "counting")} onClick={() => void start(night)}>{tx.busy ? "Working…" : "Pay everybody"}</button></>
              : <p>{practice ? "On testnet there’s a practice payday every evening, so you don’t have to wait a month." : "Everybody’s interest lands on the same night."}</p>)}
            {unfinished.map((p) => <div className="batch" key={p.id}><div className="batchhead"><b>Payday of {day(p.at)}</b><span>{p.state === "closing" ? "One step left" : `${people(p.owed.length)} to pay`}</span></div><div className="btns"><button type="button" className="btn sm" disabled={tx.busy || !address} onClick={() => void start(p)}>Finish it</button></div></div>)}
            {m.past.filter((p) => p.state === "done").slice(0, 2).map((p) => <Paid key={p.id} p={p} />)}
            <ol className="moonrow" aria-label="The next full moons">{m.nights.filter((n) => isFullMoon(n) && n > now).slice(0, 12).map((n) => <li key={n}><i aria-hidden="true" /><span>{new Date(n * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span></li>)}</ol>
          </section>
          <section className="panel gap s">
            <h2>Your moon fills up</h2>
            <p>Every moon you stay, we keep a little less of your interest. Nothing is locked, and nobody can take a full moon away while you stay.</p>
            <ol className="phases">{[0, 6, 12, 18, 24].map((n) => <li key={n} data-now={me ? moons >= n && moons < n + 6 || undefined : undefined}><MoonFill done={n} of={FULL} size={58} label={`${n} moons`} /><b>{n ? `${n} moons` : "New"}</b><span>{pct(feeAfter(n))}</span></li>)}</ol>
          </section>
        </div>
        <section className="panel gap s" data-form data-guide="moon-form">
          <h2>{mode === "in" ? "Put money in" : mode === "goes" ? "Where your interest goes" : "Take money out"}</h2>
          {me && <Choice label="What you want to do" value={mode} onChange={(x) => { setMode(x); tx.reset(); }} options={[["in", "Put in"], ["goes", "Interest"], ["out", "Take out"]] as const} />}
          {mode === "in" && <>
            {held && <Choice label="What you put in" value={from} onChange={(x) => { setFrom(x); setInput(""); tx.reset(); }} options={[["plain", "USDT"], ["sealed", "Sealed shares"]] as const} />}
            <AmountField id="moon-amt" label="Amount" unit={unit} value={input} disabled={tx.busy} onChange={(x) => { setInput(x); tx.reset(); }} onPart={have ? (p) => setInput(fmtAmount((have * BigInt(p)) / 100n, from === "plain" ? 18 : SEALED_DECIMALS, from === "plain" ? 18 : SEALED_DECIMALS).replace(/,/g, "").replace(/\.?0+$/, "")) : undefined} hint={!address ? undefined : have === undefined ? (from === "plain" ? "Reading your balance." : "Open your sealed balance first.") : <Mine>You have {from === "plain" ? fmtAmount(have) : money(have)} {unit}</Mine>} />
            {from === "sealed" && have === undefined && <OpenBar s={s} what="my sealed balance" />}
          </>}
          {mode !== "out" && <div className="field">
            <span className="lab" id="moon-goes">At full moon, my interest becomes</span>
            <div className="fpick goes" role="radiogroup" aria-labelledby="moon-goes">{TILES.map((t) => <button key={t.id} type="button" role="radio" aria-checked={pick === t.id} disabled={tx.busy} onClick={() => { setPicked(t.id); tx.reset(); }}><Iso name={t.art} size={42} /><b>{t.name}</b><small>{t.note}</small></button>)}</div>
          </div>}
          {mode !== "out" && pick === "gift" && <PersonField id="moon-to" label="Their wallet" value={other} onChange={(x) => { setWho(x); tx.reset(); }} me={address} hint="They get it as sealed USDT, every payday, until you change this. Only the two of you can read the amount." />}
          {mode === "out" && (!me ? <p>You have nothing in here yet.</p> : <><Choice label="How much of it" value={part} onChange={(x) => { setPart(x); tx.reset(); }} options={[["25", "25%"], ["50", "50%"], ["75", "75%"], ["100", "All"]] as const} />
            <Kv rows={[["You get", out === undefined ? <Figure key="o" unit="shares" /> : <Mine key="o">{money(out)} sealed vault shares</Mine>], ["Worth about", out !== undefined && price ? <Mine key="w">{money(worthAt(out, price))} USDT</Mine> : "—"], ["When", "Right away, on any day"], ["Your moon", part === "100" ? "Starts empty if you come back" : "Stays as full as it is"]]} />
            {out === undefined && <OpenBar s={s} what="my savings" locked={closed} open={openMine} />}<p className="note">Turn the shares into USDT on the <Link href="/app/vault">Vaults page</Link>, in private or in the open.</p></>)}
          {mode === "in" && <Kv rows={[["Into", "The Stablecoin Vault, through your savings"], ["Shows in public", from === "plain" ? "How much you put in, this once" : "That you took part, and no amount"], ["Our part", `${pct(m.fee ?? 1_000)} of the interest, never of your money`], ["Come out", "Any day, all of it"]]} />}
          {fund && listed === false && <Msg icon={<Icon name="Seal" />}>A fund only sends units to a wallet it has approved. Here that’s one extra confirmation.</Msg>}
          {mode !== "out" && pick !== "stay" && m.picked(goes).length + (was === pick ? 0 : 1) < m.fewest && <Msg>So far {people(m.picked(goes).length)} picked this. It needs {m.fewest}, so that nobody’s part can be guessed. Until then your interest stays in and keeps earning.</Msg>}
          {problem && <Msg kind="err">{problem}</Msg>}
          <button type="button" className="btn full" data-guide="moon-go" {...press(ready, go)}>{tx.busy ? "Working…" : mode === "in" ? "Put it in" : mode === "goes" ? "Save my choice" : "Take it out"}</button>
          <TxNote state={tx.state} success={done} />
          {mode === "in" && from === "plain" && plain === 0n && <FaucetButton onDone={refresh} />}
          <p className="note">The vault earns interest, so this isn’t for you if you avoid interest. You can buy the <Link href="/app/funds/shariah-income">Shariah Income Fund</Link> by itself.</p>
        </section>
      </div>
      <div className="g2">
        <section className="panel gap s">
          <h2>What could go wrong</h2>
          <ul className="does">{[["The interest drops, or stops", "The rate changes every day. On testnet our team pays it in."], ["Too few people pick the same place", "Then nothing opens. Everybody’s interest stays in and earns until next time."], ["Everybody else in a payday works together", "By adding theirs up, they could work out the last one’s interest. A bigger crowd makes that harder."], ["A fault in the code", "Nobody outside has audited it yet."]].map(([b, x]) => <li key={b}><b>{b}</b><p>{x}</p></li>)}</ul>
        </section>
        <section className="panel gap s">
          <h2>Check it yourself</h2>
          <Kv rows={[["Who can change the rules", "Nobody. They’re fixed in the contract"], ["Who can take your savings", "You, and the family you name"], ["Our part goes to", m.treasury ? <a key="t" href={`${explorer}/address/${m.treasury}`} target="_blank" rel="noreferrer">{shortAddr(m.treasury)}</a> : "—"], ["Contract", <a key="c" href={`${explorer}/address/${m.at}`} target="_blank" rel="noreferrer">{shortAddr(m.at!)} on BscScan</a>]]} />
          <p className="note">What if you can’t open Bulan one day? <Link href="/app/moon/family">Name your family</Link>, and it doesn’t get lost.</p>
        </section>
      </div>
    </div>
  );
}

/** Savings in the contract from before our correction. They're still the person's own, and this is their way out. */
function Earlier({ onDone }: { onDone: () => Promise<unknown> }) {
  const { address } = useAccount(), at = usePrivate()?.earlier, tx = useTx(), moon = { address: at!, abi: moonAbi } as const;
  const q = useReadContracts({ contracts: [{ ...moon, functionName: "memberOf", args: [address ?? zeroAddress] }] as const, query: { enabled: !!at && !!address, refetchInterval: 30_000 } });
  if (!at || (!q.data?.[0].result?.place && tx.state.status !== "success")) return null;
  const out = async () => { await tx.runAll([{ label: "Take everything out", note: "It comes to your own wallet, as sealed vault shares.", call: { ...moon, functionName: "leave" } as unknown as Call }], { title: "Take your savings out of the earlier contract", done: "They’re in your wallet, as sealed vault shares. You can put them in here again." }); await Promise.all([q.refetch(), onDone()]); };
  return (
    <section className="panel gap s">
      <h2>You still have savings in our earlier contract</h2>
      <p>We corrected how paydays work, and that needs a new contract. Your savings are still yours. Take them out here, then put the sealed shares in below. If you named a family, name them again.</p>
      <div className="btns"><button type="button" className="btn" disabled={tx.busy || !q.data?.[0].result?.place} onClick={() => void out()}>{tx.busy ? "Working…" : "Take them out"}</button></div>
      <TxNote state={tx.state} />
    </section>
  );
}

/** What the public learned from a payday, and what this wallet gets from it. */
function Paid({ p }: { p: Payday }) {
  const open = p.sides.filter((x) => x.state === "paid");
  return <div className="batch"><div className="batchhead"><b>Payday of {day(p.at)}</b><span>Done</span></div><p className="note">{open.length ? `Only ${open.length === 1 ? "one total" : `${open.length} totals`} opened: ${open.map((x) => `${money(x.opened, 4)} shares for ${x.place.goes === GOES.wallet ? "wallets" : `the ${x.place.name}`}, from ${people(x.people)}`).join(". ")}. No single part ever did.` : "Nothing opened. Everybody’s interest stayed in their savings."}</p></div>;
}
