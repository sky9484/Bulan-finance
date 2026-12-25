"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useAccount } from "wagmi";
import { closeSwap, openSwap, useSwapWindow } from "@/lib/swapStore";
import { useMounted } from "@/lib/useMounted";
import { Icon } from "./icons";
import { Iso } from "./Marks";
import { SwapBox } from "./SwapBox";

/** In the top bar once you’re signed in, on every page but Swap itself. */
export function SwapButton() {
  const path = usePathname(), on = !!useSwapWindow(), mounted = useMounted(), { address } = useAccount();
  return !mounted || !address || path === "/app/swap" ? null : <button type="button" className="topic swapkey" aria-label="Swap coins" title="Swap coins" aria-haspopup="dialog" aria-expanded={on} onClick={() => openSwap(path)}><Icon name="Swap" /></button>;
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
