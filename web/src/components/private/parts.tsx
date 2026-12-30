"use client";
import Link from "next/link";
import { type ReactNode, useEffect, useState } from "react";
import type { Hex } from "viem";
import { fmtAmount } from "@/lib/format";
import type { Owed } from "@/lib/handout";
import { onThisComputer, usePrivate } from "@/lib/private";
import { erc20Abi } from "@/lib/abi";
import { sealedAbi, SEALED_DECIMALS, toPlain } from "@/lib/sealed";
import type { Held, useSealed } from "@/lib/useSealed";
import type { Step } from "@/lib/useTx";
import { useMounted } from "@/lib/useMounted";
import { Icon } from "../icons";
import { Bar, Mine, Msg } from "../ui";

export const money = (v: bigint, d = 2) => fmtAmount(v, SEALED_DECIMALS, d);
export const plainMoney = (v: bigint) => fmtAmount(v, SEALED_DECIMALS, SEALED_DECIMALS).replace(/,/g, "").replace(/\.?0+$/, "");

/** Chain time and clock time are close enough for a countdown. The contract has the last word. */
export function useNow() {
  const [now, set] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => { const t = setInterval(() => set(Math.floor(Date.now() / 1000)), 1000); return () => clearInterval(t); }, []);
  return now;
}
export const span = (s: number) => (s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`);

/** Shows the real screen once the private contracts are on this network, and says so plainly when they aren't. */
export function PrivateGate({ soon, children }: { soon: ReactNode; children: ReactNode }) {
  const side = usePrivate(), mounted = useMounted();
  if (side) return <>{children}</>;
  return (
    <div className="gap">
      {mounted && onThisComputer() && <Msg icon={<Icon name="Key" />}><b>This is built and tested.</b> It needs its contracts published on BNB testnet, from your own wallet. <Link href="/app/setup">Publish them</Link></Msg>}
      {soon}
    </div>
  );
}

/** Turns plain coins into sealed ones. The contract takes the exact amount, and that amount is public this one time. */
export function sealSteps(h: Held, amount: bigint, me: Hex): Step[] {
  const raw = toPlain(amount, h.places), say = `${money(amount)} ${h.unit}`;
  return [
    ...((h.allowance ?? 0n) < raw ? [{ label: `Approve ${say}`, call: { address: h.plain, abi: erc20Abi, functionName: "approve", args: [h.token, raw] } } as Step] : []),
    { label: `Seal ${say}`, note: "This amount shows in public once, right now. After this it’s sealed.", call: { address: h.token, abi: sealedAbi, functionName: "wrap", args: [me, raw] } },
  ];
}
export const SealFirst = ({ short, unit }: { short: bigint; unit: string }) => (
  <Msg icon={<Icon name="Eye" />}><b>We seal {money(short)} {unit} for you first.</b> That figure shows in public once, so somebody watching could link it to this order. To hide it better, <Link href="/app/sealed">seal some extra</Link> a while before.</Msg>
);

/** A sealed figure: a solid bar until you open it. */
export const Figure = ({ value, unit, digits = 2, w = 110 }: { value?: bigint; unit: string; digits?: number; w?: number }) =>
  value === undefined ? <Bar w={w} label="Sealed" /> : <Mine>{money(value, digits)} {unit}</Mine>;

/** On a finished batch: how many haven't collected yet, and one button that hands them their part. */
export function Rest({ owed, me, busy, pay }: { owed: Owed[] | null | undefined; me?: string; busy: boolean; pay: () => void }) {
  const mine = !!me && !!owed?.some((o) => o.who.toLowerCase() === me.toLowerCase()), others = (owed?.length ?? 0) - (mine ? 1 : 0);
  if (!others) return null;
  return (
    <>
      <p className="note">{others === 1 ? "One wallet hasn’t" : `${others} wallets haven’t`} collected yet. Anyone can hand it out, and it only ever goes to the wallet that ordered.</p>
      <div className="btns"><button type="button" className="btn line sm" disabled={busy} onClick={pay}>{mine ? "Collect for everyone" : "Hand it out"}</button></div>
    </>
  );
}

/** One signature opens every amount you may read. It costs nothing and moves nothing. */
export function OpenBar({ s, what = "your amounts", locked = !!s.locked, open = () => void s.openAll() }: { s: ReturnType<typeof useSealed>; what?: string; /** For amounts that sit in another contract than the sealed coins. */ locked?: boolean; open?: () => void }) {
  if (!locked) return s.zama.error ? <Msg kind="err">{s.zama.error}</Msg> : null;
  return (
    <div className="gap s">
      <button type="button" className="btn line full" disabled={s.zama.busy || !s.zama.ready} onClick={open}><Icon name="Eye" />{s.zama.busy ? "Opening…" : `Open ${what}`}</button>
      <p className="note">You sign once. It’s free, moves nothing, and lasts 30 days in this browser.</p>
      {s.zama.error && <Msg kind="err">{s.zama.error}</Msg>}
    </div>
  );
}

export function PersonField({ id, label, value, onChange, hint, me }: { id: string; label: string; value: string; onChange: (v: string) => void; hint?: ReactNode; me?: string }) {
  const bad = value.trim() && !/^0x[0-9a-fA-F]{40}$/.test(value.trim()) ? "That isn’t a full wallet address. It starts with 0x and has 42 characters." : me && value.trim().toLowerCase() === me.toLowerCase() ? "That’s your own wallet. Pick someone else." : null;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="inp t"><input id={id} autoComplete="off" spellCheck={false} placeholder="0x…" value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={!!bad} aria-describedby={`${id}-hint`} /></div>
      <p className={`note${bad ? " bad" : ""}`} id={`${id}-hint`}>{bad ?? hint}</p>
    </div>
  );
}
export const isPerson = (v: string, me?: string): v is `0x${string}` => /^0x[0-9a-fA-F]{40}$/.test(v.trim()) && !/^0x0{40}$/.test(v.trim()) && v.trim().toLowerCase() !== me?.toLowerCase();

/** What the public sees in place of a number. */
export const Cipher = ({ handle }: { handle?: Hex }) => <code className="cipher">{handle ? `${handle.slice(0, 22)}…${handle.slice(-8)}` : "0x…"}</code>;
