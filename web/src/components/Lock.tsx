"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useAccount, useReconnect } from "wagmi";
import { SHORT } from "@/lib/brand";
import { useFlow } from "@/lib/flow";
import { lockNow, openNow, quietFor, touched, useLocked } from "@/lib/lock";
import { useSafety } from "@/lib/safety";
import { useWalletYes } from "@/lib/twice";
import { useWallet } from "@/lib/useWallet";
import { useComingBack } from "./door/Door";
import { Icon } from "./icons";
import { Mark } from "./Logo";
import { useSignOut } from "./Twice";
import { Msg } from "./ui";

const TOUCH = ["pointerdown", "keydown", "wheel", "touchstart"] as const;

/** Covers Bulan after a quiet while, until the wallet says yes. Only for people who turned it on, or pressed "Lock now". */
export function Lock() {
  const { address } = useAccount(), { lock } = useSafety(), locked = useLocked(address), flow = useFlow(), busy = !!flow && flow.phase !== "success" && flow.phase !== "error";
  useEffect(() => {
    if (!address || !lock || locked) return;
    const look = () => { if (busy) touched(); else if (quietFor(lock)) lockNow(address); }, touch = () => touched();
    look();
    // Opening the app counts as touching it, but only after we've checked how long it was quiet.
    touched();
    const t = setInterval(look, 5000);
    TOUCH.forEach((e) => addEventListener(e, touch, { passive: true }));
    document.addEventListener("visibilitychange", look);
    return () => { clearInterval(t); TOUCH.forEach((e) => removeEventListener(e, touch)); document.removeEventListener("visibilitychange", look); };
  }, [address, lock, locked, busy]);
  return address && locked ? <LockScreen minutes={lock} /> : null;
}
function LockScreen({ minutes }: { minutes: number }) {
  const { status } = useAccount(), { reconnectAsync } = useReconnect(), back = useComingBack();
  const sign = useWalletYes(), signOut = useSignOut(), { name: wallet } = useWallet(), [at, setAt] = useState<"shut" | "asking" | "no">("shut"), box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Nothing behind the cover can be read out or reached with a keyboard.
    const app = document.querySelector<HTMLElement>(".app"), root = document.documentElement;
    app?.setAttribute("inert", ""); root.dataset.locked = "1";
    box.current?.focus();
    return () => { app?.removeAttribute("inert"); delete root.dataset.locked; };
  }, []);
  const open = async () => {
    setAt("asking");
    // After a reload, the wallet has to come back before it can say yes.
    const here = status === "connected" || (await reconnectAsync().then((c) => c.length > 0, () => false));
    if (here && await sign("open", [`Open ${SHORT} again on this device.`]).catch(() => null)) openNow(); else setAt("no");
  };
  return createPortal(
    <div className="lockscreen" ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="lock-title">
      <span className="lockmoon" aria-hidden="true"><Mark size={104} /></span>
      <h2 id="lock-title">{SHORT} is locked</h2>
      <p>{minutes ? `It locks after ${minutes} quiet minutes. ` : ""}Your money is where you left it.</p>
      {at === "no" && <Msg kind="err">We didn’t get a yes from {wallet}.</Msg>}
      <button type="button" className="btn" disabled={back || at === "asking"} onClick={() => void open()}><Icon name="Lock" />{back ? `Waiting for ${wallet}…` : at === "asking" ? `Say yes in ${wallet}` : `Open it with ${wallet}`}</button>
      <button type="button" className="linkish" onClick={() => void signOut()}>Sign out instead</button>
    </div>, document.body);
}
