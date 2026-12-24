"use client";
import { SHORT } from "@/lib/brand";
import { useEffect, useState, type ReactNode } from "react";
import { Icon } from "./icons";

const KEY = "bulan.disclaimer.v1";

/** First-visit gate, versioned so a change in wording asks everyone again. What's inside it waits until then. */
export function DisclaimerGate({ children }: { children?: ReactNode }) {
  const [open, setOpen] = useState<boolean | null>(null);
  const [agreed, setAgreed] = useState(false);

  useEffect(() => {
    try {
      setOpen(localStorage.getItem(KEY) !== "accepted");
    } catch {
      setOpen(true);
    }
  }, []);

  if (!open) return open === null ? null : <>{children}</>;

  const accept = () => {
    try {
      localStorage.setItem(KEY, "accepted");
    } catch {
      /* private mode: gate shows again next visit */
    }
    setOpen(false);
  };

  return (
    <div className="scrim" role="presentation">
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="disc-title">
        <div className="dhead"><h2 id="disc-title">Before you continue</h2><Icon name="Seal" /></div>
        <div className="terms" tabIndex={0}>
          <b>By continuing, I confirm that:</b>
          <ol>
            <li>I am not a US person, and I am not located in a country or territory under sanctions.</li>
            <li>I have read and agree to the Terms of Use and Privacy Policy.</li>
            <li>Funds, bonds and vaults can lose value. Target and past yields are not promises, and some products are for sophisticated investors only.</li>
            <li>{SHORT} never holds my money. Products are run by licensed fund managers or on-chain protocols, and tokenized stocks are issued by third-party tokenizers.</li>
            <li>This is a testnet demo on BNB Smart Chain Testnet. Nothing shown is an offer, and testnet tokens have no value.</li>
          </ol>
        </div>
        <label className="sw">
          <span>I confirm all of the above and agree to continue.</span>
          <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
        </label>
        <button className="btn full" disabled={!agreed} onClick={accept}>Agree and continue</button>
      </div>
    </div>
  );
}
