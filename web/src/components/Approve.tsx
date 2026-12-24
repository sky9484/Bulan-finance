"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { formatEther } from "viem";
import { useFlow } from "@/lib/flow";
import { shortAddr } from "@/lib/format";
import { answerAsk, type Ask } from "@/lib/inapp";
import { useAsk } from "@/lib/useDoor";
import { useMounted } from "@/lib/useMounted";
import { Icon } from "./icons";
import { Kv, Msg } from "./ui";

/** Never rounds a fee down to nothing: three figures that count, rounded up. */
export function feeText(most: bigint) {
  const n = Number(formatEther(most));
  if (!n) return "0 test BNB";
  const places = Math.min(12, Math.max(4, 2 - Math.floor(Math.log10(n))));
  return `${(Math.ceil(n * 10 ** places) / 10 ** places).toFixed(places).replace(/0+$/, "").replace(/\.$/, "")} test BNB`;
}

/** What you're about to approve with the wallet inside Bulan, read from the request itself. */
export function AskBody({ ask }: { ask: Ask }) {
  // A second click left over from the window before must not approve anything.
  const [armed, setArmed] = useState(false);
  useEffect(() => { setArmed(false); const t = setTimeout(() => setArmed(true), 700); return () => clearTimeout(t); }, [ask]);
  const most = ask.fee && "most" in ask.fee ? ask.fee.most : null, fees = most === null ? "Network fee" : "Fee, at most";
  const fee = most !== null ? feeText(most) : ask.fee && "paidBy" in ask.fee ? `Free, paid by ${ask.fee.paidBy}` : "None";
  return (
    <>
      <div className="askbox">
        <p className="askwhat"><b>{ask.action}</b><small>{ask.place}</small></p>
        <Kv rows={[...ask.lines, [fees, fee], ["Your wallet", shortAddr(ask.from)]]} />
      </div>
      {ask.warn && <Msg kind="warn" icon={<Icon name="Warning" />}>{ask.warn}</Msg>}
      <div className="twobtn"><button type="button" className="btn line" onClick={() => answerAsk(false)}>Decline</button><button type="button" className="btn" disabled={!armed} onClick={() => answerAsk(true)}>Approve</button></div>
    </>
  );
}

/** The same question on its own, for requests that aren't part of a payment, like opening your sealed amounts. */
export function ApproveWindow() {
  const ask = useAsk(), flow = useFlow(), mounted = useMounted(), box = useRef<HTMLDivElement>(null), open = !!ask && !flow;
  useEffect(() => {
    if (!open) return;
    const back = document.activeElement as HTMLElement | null;
    box.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") answerAsk(false); };
    addEventListener("keydown", key);
    return () => { removeEventListener("keydown", key); back?.focus?.(); };
  }, [open]);
  if (!open || !mounted) return null;
  return createPortal(
    <div className="scrim top2">
      <div className="dialog flowbox" ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="ask-title">
        <div className="flowtop"><span className="flowmark" aria-hidden="true"><Icon name="Key" /></span><button className="iconbtn" aria-label="Decline and close" onClick={() => answerAsk(false)}><Icon name="Close" /></button></div>
        <h2 id="ask-title">Approve this?</h2>
        <AskBody ask={ask} />
      </div>
    </div>,
    document.body,
  );
}
