"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useDisconnect } from "wagmi";
import { answerTwice, askTwice, type Twice, useTwice, useWalletYes } from "@/lib/twice";
import { useAsk } from "@/lib/useDoor";
import { useWallet } from "@/lib/useWallet";
import { SHORT } from "@/lib/brand";
import { FlowHead } from "./FlowHead";
import { forgetAll } from "@/lib/zama";
import { Icon } from "./icons";
import { Msg } from "./ui";

/** How long a wallet may stay silent before we offer another way. */
const SILENT = 12_000;

/** Asks here first, then in the wallet. Nothing happens until both have said yes. */
export function TwiceWindow() {
  const t = useTwice();
  return t ? <Asking key={t.title} t={t} /> : null;
}
function Asking({ t }: { t: Twice }) {
  const [at, setAt] = useState<"ask" | "wallet" | "no">("ask"), [armed, setArmed] = useState(false), [quiet, setQuiet] = useState(false), sign = useWalletYes(), { name: wallet } = useWallet(), ask = useAsk();
  const box = useRef<HTMLDivElement>(null), round = useRef(0);
  useEffect(() => {
    const from = document.activeElement as HTMLElement | null, key = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector(".top2 .askbox")) answerTwice(false); }, turn = round;
    box.current?.focus();
    // A second click left over from the window before must not say yes to anything.
    const x = setTimeout(() => setArmed(true), 500);
    addEventListener("keydown", key);
    return () => { turn.current = -1; clearTimeout(x); removeEventListener("keydown", key); from?.focus?.(); };
  }, []);
  useEffect(() => { if (at !== "wallet") return setQuiet(false); const x = setTimeout(() => setQuiet(true), SILENT); return () => clearTimeout(x); }, [at]);
  const go = async () => {
    const mine = ++round.current;
    setAt("wallet");
    const ok = await sign(t.kind, t.lines).catch(() => null);
    if (round.current !== mine) return;
    if (ok) answerTwice(true); else setAt("no");
  };
  // The wallet inside Bulan asks in a window of its own, which goes on top of this one.
  return createPortal(
    <div className="scrim top1" hidden={!!ask}>
      <div className="dialog flowbox twice" ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="twice-title">
        <FlowHead id="twice-title" scene={at === "ask" ? "review" : at === "wallet" ? "signing" : "error"} title={at === "ask" ? t.title : at === "wallet" ? `Now say yes in ${wallet}` : "Nothing has changed"} close="Close" onClose={() => answerTwice(false)} />
        <div className="flowbody">
          <ol className="twosteps" aria-label="Two confirmations"><li data-at={at === "ask" ? "now" : "done"}>Here</li><li data-at={at === "wallet" ? "now" : at === "no" ? "no" : "next"}>In {wallet}</li></ol>
          {at === "ask" && <><p>{t.text}</p><div className="twobtn"><button type="button" className="btn line" onClick={() => answerTwice(false)}>{t.no}</button><button type="button" className="btn" disabled={!armed} onClick={() => void go()}>{t.yes}</button></div></>}
          {at === "wallet" && <><p>It asks you to sign a message. It’s free, and it moves nothing.</p>{quiet && <Msg icon={<Icon name="Clock" />}>No answer yet. Open {wallet} and look for a request from {SHORT}.</Msg>}</>}
          {at === "no" && <><p>We didn’t get a yes from {wallet}.</p><div className="twobtn"><button type="button" className="btn line" onClick={() => answerTwice(false)}>{t.no}</button><button type="button" className="btn" onClick={() => void go()}>Try again</button></div></>}
          {t.wayOut && (quiet || at === "no") && <button type="button" className="linkish" onClick={() => answerTwice(true)}>{t.wayOut}</button>}
        </div>
      </div>
    </div>, document.body);
}

/** Signing out takes two yeses. Someone who has lost their wallet can still leave. */
export function useSignOut() {
  const { disconnect } = useDisconnect();
  return useCallback(async () => {
    const yes = await askTwice({
      title: "Sign out of Bulan?", text: "Say yes here, then once more in your wallet. That way nobody can sign you out but you. Your money stays in your wallet. So do permissions you gave: Settings lists them, and can cancel them.",
      yes: "Yes, sign out", no: "Stay signed in", kind: "out", lines: [`I want to sign out of ${SHORT} on this device.`], wayOut: "I can’t open my wallet. Sign me out anyway",
    });
    // The permission to read your sealed amounts in this browser goes too.
    if (yes) { await Promise.race([forgetAll(), new Promise((r) => setTimeout(r, 1500))]); disconnect(); }
    return yes;
  }, [disconnect]);
}
