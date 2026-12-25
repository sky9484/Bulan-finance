"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { Address } from "viem";
import { useAccount, useDisconnect } from "wagmi";
import { SHORT } from "@/lib/brand";
import { say } from "@/lib/flow";
import { look } from "@/lib/look";
import { keepAgreed, STATEMENTS, TERMS_DATE, termsLines, useAgreed } from "@/lib/terms";
import { useWalletYes } from "@/lib/twice";
import { useAsk } from "@/lib/useDoor";
import { useWallet } from "@/lib/useWallet";
import { useMounted } from "@/lib/useMounted";
import { FlowHead } from "./FlowHead";
import { Icon } from "./icons";
import { Msg } from "./ui";

/** After connecting: five things to tick, then one free signature. Once for each wallet, and again when the words change. */
export function TermsGate({ children }: { children?: ReactNode }) {
  const { address } = useAccount(), agreed = useAgreed(address), mounted = useMounted();
  if (!mounted) return null;
  return address && !agreed ? createPortal(<TermsWindow key={address} me={address} />, document.body) : <>{children}</>;
}

function TermsWindow({ me }: { me: Address }) {
  const [ticked, setTicked] = useState<readonly number[]>([]), [at, setAt] = useState<"read" | "wallet" | "no">("read");
  const sign = useWalletYes(), { name: wallet } = useWallet(), ask = useAsk(), { disconnectAsync } = useDisconnect(), box = useRef<HTMLDivElement>(null);
  const left = STATEMENTS.length - ticked.length, busy = at === "wallet";
  useEffect(() => { box.current?.focus(); }, []);
  const go = async () => {
    setAt("wallet");
    const signature = await sign("terms", termsLines()).catch(() => null);
    if (!signature) return setAt("no");
    keepAgreed(me, signature);
    say("Thank you. You’re ready to start");
  };
  /** They can still see every screen, with nothing in it and nothing to sign. */
  const leave = async () => { await disconnectAsync().catch(() => {}); look(true); };
  return (
    <div className="scrim" hidden={!!ask}>
      <div className="dialog flowbox terms5" ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="terms-title">
        <FlowHead id="terms-title" scene={busy ? "signing" : "review"} title={busy ? `Now sign in ${wallet}` : "Before you start"} text={busy ? "It’s free, and it moves nothing." : "Tick each one. You do this once for each wallet."} close="Not now" onClose={() => void leave()} />
        <div className="flowbody">
          <ul className="ticks">
            {STATEMENTS.map((s, i) => (
              <li key={s.title}><label><input type="checkbox" checked={ticked.includes(i)} disabled={busy} onChange={(e) => { setTicked((t) => (e.target.checked ? [...t, i] : t.filter((x) => x !== i))); if (e.target.checked) e.target.closest("li")?.nextElementSibling?.scrollIntoView({ block: "nearest" }); }} /><span><b>{s.title}</b>{s.text}</span></label></li>
            ))}
          </ul>
          {at === "no" && <Msg kind="err">We didn’t get a signature from {wallet}. Try again, or look around without signing.</Msg>}
          <div className="twobtn">
            <button type="button" className="btn line" onClick={() => void leave()}>Not now</button>
            <button type="button" className="btn" disabled={left > 0 || busy} onClick={() => void go()}>{busy ? "Waiting…" : left > 0 ? `${left} left to tick` : <><Icon name="Seal" />Agree and sign</>}</button>
          </div>
          <p className="note">Terms of {TERMS_DATE}. {SHORT} keeps your signature in this browser only.</p>
        </div>
      </div>
    </div>
  );
}
