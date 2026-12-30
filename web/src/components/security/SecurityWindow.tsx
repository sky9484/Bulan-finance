"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Art } from "@/lib/art";
import { checks, overall } from "@/lib/security";
import { closeSecurity, loadChecks, openSecurity, useSecurity, useWatch } from "@/lib/securityStore";
import { useMounted } from "@/lib/useMounted";
import { Icon } from "../icons";
import { Iso } from "../Marks";
import { Drawing } from "../ui";
import { Checks, Verdict } from "./Checks";

const SHIELD = Art.iso.shield();
/** In the menu, next to Guides. The dot is the result of a real check, asked for a moment after the app opens. */
export function SecurityButton({ className = "homelink it", label = "Security", art }: { className?: string; label?: string; /** With one of our drawings, for More. */ art?: boolean }) {
  const { facts } = useSecurity();
  useEffect(() => { const t = setTimeout(() => void loadChecks(), 2_500); return () => clearTimeout(t); }, []);
  return <button type="button" className={className} title="Security" aria-haspopup="dialog" onClick={openSecurity}><span className="guarded">{art ? <Iso name="shield" size={54} /> : <Icon name="Shield" />}{facts && <i className={`beatdot ${overall(checks(facts)).state}`} />}</span><span className="itxt">{label}</span></button>;
}

/** What we check, right now. The full story is on the security page. */
export function SecurityWindow() {
  const { open } = useSecurity(), mounted = useMounted(), box = useRef<HTMLDivElement>(null), path = usePathname();
  useWatch(open);
  useEffect(() => { closeSecurity(); }, [path]);
  useEffect(() => {
    if (!open) return;
    const back = document.activeElement as HTMLElement | null;
    box.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") closeSecurity(); };
    addEventListener("keydown", key);
    return () => { removeEventListener("keydown", key); back?.focus?.(); };
  }, [open]);
  if (!open || !mounted) return null;
  return createPortal(
    <div className="scrim corner" onClick={closeSecurity}>
      <div className="dialog flowbox secwin" ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="sec-title" onClick={(e) => e.stopPropagation()}>
        <div className="sechead"><Drawing className="block" svg={SHIELD} /><div><h2 id="sec-title">Security</h2><Verdict /></div><button type="button" className="iconbtn" aria-label="Close" onClick={closeSecurity}><Icon name="Close" /></button></div>
        <div className="flowbody">
          <Checks />
          <p className="note">Approvals are always for the exact amount. An outside audit isn’t done yet.</p>
          <Link className="btn full" href="/security">Open the security page<Icon name="Next" /></Link>
        </div>
      </div>
    </div>,
    document.body,
  );
}
