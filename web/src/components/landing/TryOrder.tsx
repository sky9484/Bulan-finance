"use client";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Art } from "@/lib/art";
import { Icon } from "../icons";
import { Iso } from "../Marks";
import { AmountField, Bar, Choice, Drawing, Kv } from "../ui";

/**
 * A demonstration on the page: sample prices, nothing encrypted and nothing sent. Amounts are whole cents.
 * Your slip waits on the left belt. Press the button and it rides in with its amount showing, and comes out covered.
 */
const PICKS = [
  { id: "vault", emblem: "vault", name: "Stablecoin Vault", kind: "Conventional", price: 10050, unit: "shares", href: "/app/vault" },
  { id: "money-market", emblem: "money", name: "Money Market Fund", kind: "Conventional", price: 10000, unit: "units", href: "/app/funds/money-market" },
  { id: "shariah-income", emblem: "shariah", name: "Shariah Income Fund", kind: "Shariah", price: 10240, unit: "units", href: "/app/funds/shariah-income" },
] as const;
const cents = (t: string) => {
  const m = t.replace(/[,\s]/g, "").match(/^(\d{1,9})(?:\.(\d{0,2})\d*)?$/);
  return m ? Number(m[1]) * 100 + Number((m[2] || "").padEnd(2, "0")) : 0;
};
const fmt = (c: number) => `${Math.floor(c / 100).toLocaleString("en-US")}.${String(c % 100).padStart(2, "0")}`;

/** `onSealed` hears when an order is sealed, and when it is changed again. */
export function TryOrder({ onSealed }: { onSealed?: (yes: boolean) => void }) {
  const [id, setId] = useState<string>("vault");
  const [amount, setAmount] = useState("1000");
  const [state, setState] = useState<"open" | "sealing" | "sealed">("open");
  // A phone shows one side at a time, like turning a card over. A computer shows both and ignores this.
  const [side, setSide] = useState<"you" | "public">("you");
  const board = useRef<HTMLDivElement>(null);
  const p = PICKS.find((x) => x.id === id)!;
  const c = cents(amount), ok = c >= 10_000;
  const picture = useMemo(() => Art.sealer(Math.floor(c / 100)), [c]);
  const edit = (f: () => void) => { f(); setState("open"); onSealed?.(false); };
  const done = () => {
    flushSync(() => { setState("sealed"); setSide("public"); });
    onSealed?.(true);
    // On a phone the other side is shorter than this one, so what the public sees would be above the screen. Go up to it.
    const el = board.current, flip = el?.firstElementChild as HTMLElement | undefined;
    if (el && flip?.offsetHeight && el.getBoundingClientRect().top < 70) el.scrollIntoView();
  };
  const seal = () => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return done();
    setState("sealing");
    setTimeout(done, 1700);
  };
  return (
    <div className="board" ref={board} data-state={state} data-side={side}>
      <div className="flip"><Choice label="Whose view" value={side} onChange={setSide} options={[["you", "You see"], ["public", "The public sees"]] as const} /></div>
      <div className="bgrid">
        <div className="slab mine">
          <h3>You see</h3>
          <div className="picks" role="group" aria-label="Where the money goes">
            {PICKS.map((x) => (
              <button key={x.id} className="pick" aria-pressed={x.id === id} onClick={() => edit(() => setId(x.id))}><Iso name={x.emblem} /><span><b>{x.name}</b><small>{x.kind}</small></span></button>
            ))}
          </div>
          <AmountField id="try-amt" label="Amount" unit="USDT" value={amount} onChange={(v) => edit(() => setAmount(v))} />
          <div className="chips">{["500", "1000", "5000"].map((v) => <button key={v} aria-pressed={amount === v} onClick={() => edit(() => setAmount(v))}>{Number(v).toLocaleString("en-US")}</button>)}</div>
          <Kv rows={[["Your order", ok ? `${fmt(c)} USDT` : "At least 100 USDT"], [`You get, at ${(p.price / 10_000).toFixed(4)}`, ok ? `${fmt(Math.floor((c * 10_000) / p.price))} ${p.unit}` : "—"]]} />
        </div>
        <div className="hub">
          <Drawing svg={picture} />
          <p role="status">{state === "sealed" ? "Sealed. Only today’s total will open." : "A demonstration. Nothing is sent."}</p>
          {state === "sealed"
            ? <Link className="btn" href={p.href}>See it in the app</Link>
            : <button className="btn" onClick={seal} disabled={!ok || state === "sealing"}><Icon name="Lock" />Seal this order</button>}
        </div>
        <div className="slab sealcard theirs">
          <h3>{state === "sealed" ? "The public sees" : "The public will see"}</h3>
          <Kv rows={[["Went to", p.name], ["Order", <Bar key="o" w={118} />], [p.unit === "units" ? "Units" : "Shares", <Bar key="u" w={84} />], ["From wallet", "0x7a31…c9e4"], ["The day’s total", "Once a day"]]} />
        </div>
      </div>
    </div>
  );
}
