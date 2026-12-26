"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { useAccount, useConnect } from "wagmi";
import { SHORT } from "@/lib/brand";
import { say } from "@/lib/flow";
import { DOOR_OPEN } from "@/lib/door";
import { useDoor, useInside } from "@/lib/useDoor";
import { CHAIN } from "@/lib/wagmi";
import { canSendWith, inItsApp, WALLETS } from "@/lib/wallets";
import { explorer } from "@/lib/deployment";
import { shortAddr } from "@/lib/format";
import { look, onAskSignIn } from "@/lib/look";
import { lockNow } from "@/lib/lock";
import { useProfile } from "@/lib/profile";
import { shortSol } from "@/lib/solana";
import { useMounted } from "@/lib/useMounted";
import { BackUp } from "./door/BackUp";
import { useComingBack } from "./door/Door";
import { SignIn } from "./door/SignIn";
import { FlowHead, Knows } from "./FlowHead";
import { useSignOut } from "./Twice";
import { Icon } from "./icons";
import { Msg, Tag } from "./ui";

/** One button for both ways in: Google or an email, or a wallet of your own. Signed in, it shows your wallet. */
export function WalletButton({ big = false, main = false }: { big?: boolean; /** The one in the top bar. It opens when any other part of the app asks someone to sign in. */ main?: boolean }) {
  const { address, isConnected } = useAccount(), inside = useInside();
  const { connectors, connect, isPending, error, reset, variables } = useConnect();
  const signOut = useSignOut();
  const { signer } = useDoor(), back = useComingBack(), { name, sol } = useProfile();
  const [open, setOpen] = useState(false), [coding, setCoding] = useState(false);
  const mounted = useMounted();
  const dialog = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const connected = mounted && isConnected && address, asked = WALLETS.find((w) => w.id === (variables?.connector as { id?: string } | undefined)?.id);
  const done = useCallback(() => setOpen(false), []);
  useEffect(() => (main ? onAskSignIn(() => { reset(); setOpen(true); }) : undefined), [main, reset]);
  useEffect(() => { if (main && isConnected) look(false); }, [main, isConnected]);

  useEffect(() => {
    if (!open) return;
    dialog.current?.focus();
    const from = opener.current;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("keydown", key);
    return () => {
      removeEventListener("keydown", key);
      setCoding(false);
      from?.focus();
    };
  }, [open]);

  const phone = open && mounted && matchMedia("(hover:none) and (pointer:coarse)").matches;
  const own = (
    <>
      {WALLETS.map((w) => {
        const c = connectors.find((x) => x.id === w.id), app = phone && !c ? inItsApp(w, location.href) : null, all = canSendWith(w.id, CHAIN.id);
        return c ? (
          <button key={w.id} className="walletopt" data-wallet={w.id} disabled={isPending} onClick={() => connect({ connector: c }, { onSuccess: done })}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {c.icon ? <img src={c.icon} alt="" width={32} height={32} /> : <Icon name="Wallet" />}
            <span><b>{isPending && asked === w ? `Check ${w.name}…` : w.name}</b><small>{all ? "Does everything here, on BNB testnet" : "To look around. It doesn’t have BNB testnet yet"}</small></span>
          </button>
        ) : (
          <a key={w.id} className="walletopt" data-wallet={w.id} href={app ?? w.get} {...(!app && { target: "_blank" })} rel="noreferrer">
            <Icon name="Wallet" /><span><b>{w.name}</b><small>{!app ? "Not in this browser yet. Get it, then reload this page" : all ? `Opens ${SHORT} inside its app` : `Opens ${SHORT} inside its app, to look around`}</small></span>
          </a>
        );
      })}
      {error && asked && <Msg kind="err">{/rejected|denied/i.test(error.message) ? `You declined the request in ${asked.name}.` : error.message.split("\n")[0]}</Msg>}
    </>
  );
  return (
    <>
      <button ref={opener} data-guide={main ? "door-top" : undefined} className={connected ? "wal" : `btn${big ? " full" : " sm"}${back ? " line" : ""}`} disabled={back && !connected} onClick={() => { reset(); setOpen(true); }}>
        <Icon name="Wallet" />{connected ? shortAddr(address) : back ? "Opening…" : "Sign in"}
      </button>
      {open && mounted && createPortal(
        <div className="scrim" onClick={() => { if (!coding) setOpen(false); }}>
          <div className="dialog flowbox walletbox" ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="w-title" onClick={(e) => e.stopPropagation()}>
            <FlowHead id="w-title" scene={connected ? "success" : "signing"} title={connected ? name || "Your wallet" : coding ? "Check your email" : "Sign in"} text={connected ? "You’re signed in with this one." : coding ? undefined : "Your wallet is your account. There’s nothing else to fill in."} close="Close" onClose={() => setOpen(false)} />
            <div className="flowbody">
            {connected ? (
              <>
                {inside && signer?.who && <p>Signed in as <b>{signer.who}</b></p>}
                <p className="mono">{address.slice(0, 21)}<wbr />{address.slice(21)}</p>
                {sol && <p>Linked with <b>{shortSol(sol.address)}</b> on Solana</p>}
                <button className="btn line full" onClick={() => navigator.clipboard.writeText(address).then(() => say("Address copied"), () => say("Couldn’t copy. Select the address instead", "warn"))}><Icon name="Copy" />Copy address</button>
                <Link className="btn line full" href="/app/profile" onClick={done}><Icon name="People" />My profile</Link>
                <a className="btn line full" href={`${explorer}/address/${address}`} target="_blank" rel="noreferrer">See it on BscScan</a>
                {inside && <BackUp />}
                <div className="twobtn"><button className="btn line" onClick={() => { done(); lockNow(address); }}><Icon name="Lock" />Lock now</button><button className="btn line" onClick={() => { done(); void signOut(); }}><Icon name="Out" />Sign out</button></div>
                <p className="note">{inside ? "Sign in the same way next time and this same wallet opens again." : "Signing out only closes your wallet here."} Your money stays where it is.</p>
              </>
            ) : (
              <>
                {DOOR_OPEN && <SignIn onDone={done} onCode={setCoding} />}
                {DOOR_OPEN && !coding && <p className="orline"><span>or use your own wallet</span></p>}
                {!coding && own}
                {!DOOR_OPEN && <p className="soon"><Tag kind="next">Coming soon</Tag>Google or an email, with nothing to install.</p>}
                {!coding && <Knows items={[["Shield", `${SHORT} never holds your money, and never asks for your secret phrase.`], ["Drop", "This is a test network, so all the money here is free practice money."]]} />}
              </>
            )}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
