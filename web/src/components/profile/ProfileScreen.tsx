"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAccount } from "wagmi";
import { cleanName } from "@/lib/book";
import { SHORT } from "@/lib/brand";
import { explorer } from "@/lib/deployment";
import { say } from "@/lib/flow";
import { fmtAmount } from "@/lib/format";
import { askSignIn } from "@/lib/look";
import { saveProfile, useProfile } from "@/lib/profile";
import { STEPS } from "@/lib/steps";
import { useWallet } from "@/lib/useWallet";
import { useFirstSteps } from "@/lib/useFirstSteps";
import { useSwap } from "@/lib/useSwap";
import { CopyButton } from "../CopyButton";
import { Icon } from "../icons";
import { LogoPic } from "../Marks";
import { MoonFill } from "../MoonFill";
import { Mine, Skel } from "../ui";
import { filled, StepCards } from "./FirstSteps";
import { LinkSolana, SolanaLinked } from "./LinkSolana";

/** Who you are here: a name only you see, your two wallets, and the eight things worth trying first. */
export function ProfileScreen() {
  const { address } = useAccount(), { name, sol } = useProfile(), { inside, name: mine } = useWallet(), s = useFirstSteps(), bnb = useSwap().data?.held.tBNB;
  const [text, setText] = useState(name);
  useEffect(() => { setText(name); }, [name]);
  const save = () => { const n = cleanName(text).trim(); if (!address || n === name) return; saveProfile(address, { name: n }); say(n ? `Hello, ${n}` : "Name removed"); };
  return (
    <div className="gap">
      <section className="cert pcert profhead"><div className="in">
        <MoonFill done={s.count} of={STEPS.length} size={148} label={filled(s.count)} />
        <div className="gap s">
          <div><p>{s.count === STEPS.length ? "Your moon is full" : `${s.count} of ${STEPS.length} filled`}</p><h2>{name || (address ? "Give yourself a name" : "This could be you")}</h2></div>
          {address
            ? <form className="wordform" onSubmit={(e) => { e.preventDefault(); save(); }}><div className="inp t"><input aria-label="Your name here" autoComplete="off" placeholder="Only you see it" value={text} onChange={(e) => setText(cleanName(e.target.value))} /></div><button type="submit" className="btn sm" disabled={cleanName(text).trim() === name}>Save</button></form>
            : <button type="button" className="btn sm" onClick={askSignIn}><Icon name="Wallet" />Sign in</button>}
          <p className="note">Your name stays in this browser. {SHORT} never asks who you really are.</p>
        </div>
        {address && s.ready && s.next && <div className="upnext"><p>Next</p><b>{s.next.title}</b><Link className="btn" href={s.next.href}>{s.next.go}</Link></div>}
      </div></section>

      <section className="panel" id="wallets" data-guide="wallets">
        <h2>Two wallets, one profile</h2>
        <p>Your BNB wallet does the work here. Linking a Solana wallet proves both are yours. It moves no money.</p>
        <div className="twins">
          <div className="twin" data-on={!!address || undefined}>
            <div className="twintop"><LogoPic name="bnb" size={34} /><div><b>BNB</b><small>{!address ? "Not signed in" : inside ? "Made in Bulan" : mine}</small></div></div>
            {address ? (
              <>
                <p className="mono">{address.slice(0, 21)}<wbr />{address.slice(21)}</p>
                <dl className="twinrow"><dt>In it on BNB testnet</dt><dd className="num">{bnb !== undefined ? <Mine>{fmtAmount(bnb, 18, 4)} tBNB</Mine> : <Skel w={90} />}</dd></dl>
                <div className="btns"><CopyButton line text={address} said="Address copied" /><a className="btn line sm" href={`${explorer}/address/${address}`} target="_blank" rel="noreferrer">BscScan</a></div>
              </>
            ) : <button type="button" className="btn full" onClick={askSignIn}><Icon name="Wallet" />Sign in</button>}
          </div>
          <div className="twinlink" data-on={!!sol || undefined} aria-hidden="true"><MoonFill done={sol ? 1 : 0} of={1} size={46} label="" /></div>
          <div className="twin" data-on={!!sol || undefined}>
            <div className="twintop"><LogoPic name="solana" size={34} /><div><b>Solana</b><small>{sol ? sol.wallet : "Not linked yet"}</small></div></div>
            {!address ? <p>Sign in first, then link it here.</p> : sol ? <SolanaLinked me={address} sol={sol} /> : <LinkSolana me={address} />}
          </div>
        </div>
        <p className="note">When deposits from Solana open on mainnet, this is the address your money goes back to if a transfer can’t finish. The link is kept in this browser.</p>
      </section>

      <section className="panel" data-guide="steps">
        <h2>{s.count === STEPS.length ? "Your moon is full" : "Fill your moon"}</h2>
        <p>Eight small things that show you both sides. There are no points and no prizes.</p>
        <StepCards s={s} />
      </section>
    </div>
  );
}
