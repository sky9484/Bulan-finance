"use client";
import { useEffect, useState } from "react";
import { type Address } from "viem";
import { useAccount, usePublicClient, useReadContracts } from "wagmi";
import { useFill } from "@/lib/fill";
import { shortAddr } from "@/lib/format";
import { usePress } from "@/lib/look";
import { ACL, aclAbi, sealedAbi } from "@/lib/sealed";
import { useOpened, useSealed } from "@/lib/useSealed";
import { useTx } from "@/lib/useTx";
import { CHAIN } from "@/lib/wagmi";
import { Icon } from "../icons";
import { TxNote } from "../TxNote";
import { Choice, Kv, Msg } from "../ui";
import { Figure, isPerson, PersonField } from "./parts";

const DAYS = [["7", "1 week"], ["30", "1 month"], ["90", "3 months"], ["365", "1 year"]] as const;
const slot = (me: string) => `bulan.readers.${me}`.toLowerCase();
const people = (me: string): Address[] => { try { const v = JSON.parse(localStorage.getItem(slot(me)) ?? "[]"); return Array.isArray(v) ? v.filter((x) => /^0x[0-9a-f]{40}$/i.test(x)).slice(-20) : []; } catch { return []; } };
const day = (unix: bigint) => new Date(Number(unix) * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** Zama's own access list, on the chain. Our contracts and our servers have no part in it. */
export function AccessScreen() {
  const { address } = useAccount(), s = useSealed(), tx = useTx(), press = usePress();
  const [pick, setPick] = useState("usdt"), [to, setTo] = useState(""), [days, setDays] = useState<(typeof DAYS)[number][0]>("30"), [known, setKnown] = useState<Address[]>([]);
  useEffect(() => { if (address) setKnown(people(address)); }, [address]);
  useFill("/app/access", (f) => { if (f.coin) setPick(f.coin); setTo(f.who ?? ""); const d = DAYS.find(([x]) => x === f.days)?.[0]; if (d) setDays(d); tx.reset(); });
  const pairs = known.flatMap((p) => s.held.map((b) => ({ p, b })));
  const live = useReadContracts({ contracts: pairs.map(({ p, b }) => ({ address: ACL, abi: aclAbi, functionName: "getUserDecryptionDelegationExpirationDate", args: [address!, p, b.token] }) as const), query: { enabled: !!address && pairs.length > 0, refetchInterval: 20_000 } });
  const now = BigInt(Math.floor(Date.now() / 1000));
  const active = pairs.map((x, i) => ({ ...x, until: (live.data?.[i]?.result as bigint | undefined) ?? 0n })).filter((x) => x.until > now);
  const h = s.held.find((x) => x.id === pick) ?? s.held[0];
  if (!h) return null;
  const give = async () => {
    if (!address || !isPerson(to, address)) return;
    const who = to.trim() as Address, until = BigInt(Math.floor(Date.now() / 1000) + Number(days) * 86_400);
    if (await tx.run({ address: ACL, abi: aclAbi, functionName: "delegateForUserDecryption", args: [who, h.token, until] }, `Let ${shortAddr(who)} read your ${h.name.replace("Sealed", "sealed")}`, { done: `They can read it until ${day(until)}. They can’t move anything.` })) {
      const next = [...known.filter((x) => x.toLowerCase() !== who.toLowerCase()), who];
      try { localStorage.setItem(slot(address), JSON.stringify(next)); } catch { /* no storage */ }
      setKnown(next); setTo("");
    }
    void live.refetch();
  };
  const stop = async (who: Address, token: Address) => { await tx.run({ address: ACL, abi: aclAbi, functionName: "revokeDelegationForUserDecryption", args: [who, token] }, `Stop ${shortAddr(who)} reading`, { done: "Stopped. They can’t open anything new." }); void live.refetch(); };
  return (
    <div className="gap">
      <div className="g2">
        <section className="panel gap s" data-form>
          <h2>Let someone read</h2>
          {s.held.length > 1 && <div className="field"><span id="abook">What</span><div className="chips" role="group" aria-labelledby="abook">{s.held.map((x) => <button key={x.id} type="button" aria-pressed={x.id === h.id} onClick={() => setPick(x.id)}>{x.name}</button>)}</div></div>}
          <PersonField id="read-to" label="Who" value={to} onChange={(v) => { setTo(v); tx.reset(); }} me={address} hint="Your accountant or auditor, for example." />
          <Choice label="For how long" value={days} options={DAYS} onChange={setDays} />
          <Kv rows={[["They can", "Read your balance and payments here"], ["They can’t", "Move it, or see your other money"], ["It ends", day(now + BigInt(days) * 86_400n)]]} />
          <button type="button" className="btn full" {...press(isPerson(to, address) && !tx.busy, give)}><Icon name="Key" />Give access</button>
          <TxNote state={tx.state} />
        </section>
        <div className="gap">
          <section className="panel gap s">
            <h2>Who can read now</h2>
            {active.length === 0 ? <p>Nobody but you{s.held.some((x) => x.unit === "units") ? ", and each fund’s own manager for that fund’s units. On testnet that’s us" : ""}.</p> : active.map((x) => (
              <div className="waiting" key={x.p + x.b.id}><div><b>{shortAddr(x.p)}</b><p className="note">{x.b.name}, until {day(x.until)}</p></div><button type="button" className="btn line sm" disabled={tx.busy} onClick={() => void stop(x.p, x.b.token)}>Stop</button></div>
            ))}
            <p className="note">Stopping works at once for anything new. It can’t erase what they’ve already read. This list shows people you added in this browser.</p>
          </section>
          <ReadSomeone s={s} />
        </div>
      </div>
    </div>
  );
}

function ReadSomeone({ s }: { s: ReturnType<typeof useSealed> }) {
  const { address } = useAccount(), reads = usePublicClient({ chainId: CHAIN.id }), seen = useOpened(), press = usePress();
  const [who, setWho] = useState(""), [busy, setBusy] = useState(false), [note, setNote] = useState<string | null>(null), [found, setFound] = useState<{ id: string; name: string; unit: string; handle: `0x${string}` }[]>([]);
  const look = async () => {
    if (!isPerson(who, address) || !reads || !address) return;
    setBusy(true); setNote(null); setFound([]);
    try {
      const owner = who.trim() as Address, now = BigInt(Math.floor(Date.now() / 1000));
      const list = (await Promise.all(s.held.map(async (b) => {
        const [until, handle] = await Promise.all([reads.readContract({ address: ACL, abi: aclAbi, functionName: "getUserDecryptionDelegationExpirationDate", args: [owner, address, b.token] }), reads.readContract({ address: b.token, abi: sealedAbi, functionName: "confidentialBalanceOf", args: [owner] })]);
        return until > now ? { id: b.id, name: b.name, unit: b.unit, handle, contract: b.token } : null;
      }))).filter((x) => x !== null);
      if (!list.length) setNote("That wallet hasn’t given you access, or it has ended.");
      else if (await s.zama.open(list.map((x) => ({ handle: x.handle, contract: x.contract })), owner)) setFound(list);
    } catch { setNote("Couldn’t reach BNB Chain. Try again."); }
    setBusy(false);
  };
  return (
    <section className="panel gap s">
      <h2>Read what someone shared</h2>
      <PersonField id="read-from" label="Their wallet" value={who} onChange={(v) => { setWho(v); setNote(null); setFound([]); }} me={address} hint="They need to give your wallet access first." />
      <button type="button" className="btn line full" {...press(isPerson(who, address) && !busy, look)}><Icon name="Eye" />{busy ? "Opening…" : "Open their balance"}</button>
      {found.length > 0 && <Kv rows={found.map((f) => [f.name, <Figure key={f.id} value={/^0x0+$/.test(f.handle) ? 0n : (seen[f.handle] as bigint | undefined)} unit={f.unit} />])} />}
      {(note ?? (!busy && !found.length ? s.zama.error : null)) && <Msg kind="warn">{note ?? s.zama.error}</Msg>}
    </section>
  );
}
