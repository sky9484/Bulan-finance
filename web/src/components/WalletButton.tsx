"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useAccount, useConnect, useDisconnect } from "wagmi";
import { say } from "@/lib/flow";
import { METAMASK_RDNS } from "@/lib/wagmi";
import { explorer } from "@/lib/deployment";
import { shortAddr } from "@/lib/format";
import { useMounted } from "@/lib/useMounted";
import { Icon } from "./icons";
import { Msg } from "./ui";

export function WalletButton({ big = false }: { big?: boolean }) {
  const { address, isConnected } = useAccount();
  const { connectors, connect, isPending, error, reset } = useConnect();
  const { disconnect } = useDisconnect();
  const [open, setOpen] = useState(false);
  const mounted = useMounted();
  const dialog = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const metamask = connectors.find((c) => c.id === METAMASK_RDNS);
  const connected = mounted && isConnected && address;

  useEffect(() => {
    if (!open) return;
    dialog.current?.focus();
    const back = opener.current;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("keydown", key);
    return () => {
      removeEventListener("keydown", key);
      back?.focus();
    };
  }, [open]);

  return (
    <>
      <button ref={opener} className={connected ? "wal" : `btn${big ? " full" : " sm"}`} onClick={() => { reset(); setOpen(true); }}>
        <Icon name="Wallet" />{connected ? shortAddr(address) : "Connect wallet"}
      </button>
      {open && mounted && createPortal(
        <div className="scrim" onClick={() => setOpen(false)}>
          <div className="dialog sm" ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="w-title" onClick={(e) => e.stopPropagation()}>
            <div className="dhead">
              <h2 id="w-title">{connected ? "Your wallet" : "Connect wallet"}</h2>
              <button className="iconbtn" aria-label="Close" onClick={() => setOpen(false)}><Icon name="Close" /></button>
            </div>
            {connected ? (
              <>
                <p className="mono">{address}</p>
                <button className="btn line full" onClick={() => navigator.clipboard.writeText(address).then(() => say("Address copied"), () => say("Couldn’t copy. Select the address instead", "warn"))}><Icon name="Copy" />Copy address</button>
                <a className="btn line full" href={`${explorer}/address/${address}`} target="_blank" rel="noreferrer">See it on BscScan</a>
                <button className="btn line full" onClick={() => { disconnect(); setOpen(false); }}>Sign out</button>
                <p className="note">Signing out only closes your wallet here. Your money stays where it is.</p>
              </>
            ) : metamask ? (
              <button className="walletopt" disabled={isPending} onClick={() => connect({ connector: metamask }, { onSuccess: () => setOpen(false) })}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {metamask.icon ? <img src={metamask.icon} alt="" width={32} height={32} /> : <Icon name="Wallet" />}
                <span><b>{isPending ? "Check MetaMask…" : "MetaMask"}</b><small>Browser extension</small></span>
              </button>
            ) : (
              <Msg kind="warn">We can’t find MetaMask in this browser. <a href="https://metamask.io/download/" target="_blank" rel="noreferrer">Install MetaMask</a>, then reload this page. On a phone, open this site inside the MetaMask app.</Msg>
            )}
            {error && !connected && <Msg kind="err">{/rejected|denied/i.test(error.message) ? "You declined the request in MetaMask." : error.message.split("\n")[0]}</Msg>}
            {!connected && <p className="note">MetaMask will ask to switch to BNB Smart Chain testnet.</p>}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
