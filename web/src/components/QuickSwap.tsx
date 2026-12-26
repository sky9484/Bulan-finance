"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useAccount } from "wagmi";
import { useGuide } from "@/lib/guideStore";
import { SWAP } from "@/lib/nav";
import { closeSwap, openSwap, useSwapWindow } from "@/lib/swapStore";
import { useMounted } from "@/lib/useMounted";
import { Icon } from "./icons";
import { Iso } from "./Marks";
import { SwapBox } from "./SwapBox";

/** By name in the top bar of every page. It opens a small window over what you're doing. Signed out, on its own page or during a guide it leads to the full page. */
export function SwapButton() {
  const path = usePathname().replace(/\/$/, ""), on = !!useSwapWindow(), mounted = useMounted(), { address } = useAccount(), guided = useGuide().show === "tour", own = path === SWAP.href;
  const face = <><Icon name="Swap" /><span>{SWAP.label}</span></>;
  return !mounted || !address || own || guided ? <Link href={SWAP.href} className="topic swapkey" title={SWAP.what} aria-current={own ? "page" : undefined}>{face}</Link>
    : <button type="button" className="topic swapkey" title={SWAP.what} aria-haspopup="dialog" aria-expanded={on} onClick={() => openSwap(path)}>{face}</button>;
}

/** Change coins without leaving what you're doing. The page and everything typed in it stay as they are. */
export function SwapWindow() {
  const win = useSwapWindow(), mounted = useMounted(), box = useRef<HTMLDivElement>(null), path = usePathname(), { address } = useAccount(), open = !!win && !!address;
  useEffect(() => { closeSwap(); }, [path, address]);
  useEffect(() => {
    if (!open) return;
    const back = document.activeElement as HTMLElement | null;
    box.current?.focus();
    // While the window for signing is on top, Escape belongs to that one.
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector(".flowbox")) closeSwap(); };
    addEventListener("keydown", key);
    return () => { removeEventListener("keydown", key); back?.focus?.(); };
  }, [open]);
  if (!win || !open || !mounted) return null;
  return createPortal(
    <div className="scrim beside" onClick={closeSwap}>
      <div className="dialog swapwin" ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="qs-title" onClick={(e) => e.stopPropagation()}>
        <div className="dhead"><Iso name="swap" size={52} /><div><h2 id="qs-title">Swap</h2><p>From your wallet to your wallet, on PancakeSwap</p></div><button type="button" className="iconbtn" aria-label="Close" onClick={closeSwap}><Icon name="Close" /></button></div>
        <SwapBox window want={win.want} />
      </div>
    </div>,
    document.body,
  );
}
