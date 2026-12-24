"use client";
import { useQuery } from "@tanstack/react-query";
import { useRef, useState } from "react";
import type { Address } from "viem";
import { SHORT } from "@/lib/brand";
import { say } from "@/lib/flow";
import { fmtAmount, shortAddr } from "@/lib/format";
import { type Linked, saveProfile } from "@/lib/profile";
import { textFor } from "@/lib/signText";
import { shortSol, solBalance } from "@/lib/solana";
import { iconOf, LinkProblem, proveSolana, type SolWallet, useSolWallets } from "@/lib/solwallets";
import { askTwice } from "@/lib/twice";
import { CopyButton } from "../CopyButton";
import { Icon } from "../icons";
import { Sure } from "../Sure";
import { Mine, Msg, Skel } from "../ui";

const words = (sol: string) => ["Both of these wallets are mine, and they share one profile.", `Solana: ${sol}`];

/** Three yeses: the Solana wallet signs, then we ask here, then the BNB wallet signs. Nothing moves, and nobody gets a permission. */
export function LinkSolana({ me }: { me: Address }) {
  const wallets = useSolWallets(), [busy, setBusy] = useState<string | null>(null), [bad, setBad] = useState(""), run = useRef(0);
  const link = async (w: SolWallet) => {
    const id = ++run.current, mine = () => id === run.current;
    setBad(""); setBusy(w.name);
    try {
      const p = await proveSolana(w, (a) => textFor("link", me, words(a)));
      if (!mine()) return;
      if (await askTwice({ title: "Link both wallets?", text: `${shortSol(p.address)} on Solana and ${shortAddr(me)} on BNB will share one profile. No money moves.`, yes: "Link them", no: "Cancel", kind: "link", lines: words(p.address) })) { saveProfile(me, { sol: { ...p, at: Date.now() } }); say("Linked. Two wallets, one profile"); }
    } catch (e) {
      if (mine()) setBad(e instanceof LinkProblem ? e.message : `We didn’t get a yes from ${w.name}. Nothing was linked.`);
    } finally { if (mine()) setBusy(null); }
  };
  if (busy) return (
    <div className="gap s">
      <Msg icon={<Icon name="Wallet" />}>Check {busy}. First it shares your address, then it signs one line of text. It’s free, and it moves nothing.</Msg>
      <button type="button" className="btn line full" onClick={() => { run.current++; setBusy(null); }}>Stop waiting</button>
    </div>
  );
  return (
    <div className="gap s">
      {wallets.map((w, i) => (
        <button key={`${w.name}${i}`} type="button" className="walletopt" onClick={() => void link(w)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {iconOf(w) ? <img src={iconOf(w)!} alt="" width={32} height={32} /> : <Icon name="Wallet" />}
          <span><b>Link {w.name}</b><small>One free signature in each wallet</small></span>
        </button>
      ))}
      {wallets.length === 0 && <p>We can’t see a Solana wallet in this browser. Phantom, Solflare or a Solana account in MetaMask all work. Add one, then reload this page.</p>}
      {bad && <Msg kind="err">{bad}</Msg>}
    </div>
  );
}

/** The linked wallet: its address, what's in it, and a way to unlink. */
export function SolanaLinked({ me, sol }: { me: Address; sol: Linked }) {
  const q = useQuery({ queryKey: ["sol", sol.address], queryFn: () => solBalance(sol.address), staleTime: 60_000, retry: 1 });
  return (
    <>
      <p className="mono">{sol.address.slice(0, 22)}<wbr />{sol.address.slice(22)}</p>
      <dl className="twinrow"><dt>In it on Solana</dt><dd className="num">{q.data !== undefined ? <Mine>{fmtAmount(q.data, 9, 4)} SOL</Mine> : q.isError ? "Couldn’t read it" : <Skel w={90} />}</dd></dl>
      <div className="btns"><CopyButton line text={sol.address} said="Solana address copied" /><a className="btn line sm" href={`https://solscan.io/account/${sol.address}`} target="_blank" rel="noreferrer">Solscan</a></div>
      <Sure ask={`${SHORT} forgets this Solana wallet. The wallet itself doesn’t change.`} yes="Unlink it" onYes={() => { saveProfile(me, { sol: null }); say("Unlinked"); }}>Unlink</Sure>
    </>
  );
}
