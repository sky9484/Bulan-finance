"use client";
import Link from "next/link";
import { useState } from "react";
import type { Address } from "viem";
import { useAccount } from "wagmi";
import { deployment, explorer } from "@/lib/deployment";
import { type SecondDraft, saveSecondDraft, usePrivate } from "@/lib/private";
import { type LastBuilt, madeBy, moonArgs, secondArgs, usdcVaultArgs } from "@/lib/publishing";
import { PUBLISHED } from "@/lib/sealed";
import { type Step, useTx } from "@/lib/useTx";
import { PUBLISHED_VAULTS } from "@/lib/vaults";
import { VENUS } from "@/lib/venus";
import { CopyButton } from "../CopyButton";
import { Icon } from "../icons";
import { Iso } from "../Marks";
import { TxNote } from "../TxNote";
import { Kv, Msg } from "../ui";
import { isPerson, PersonField } from "./parts";

/** For the owner: everything that isn't on testnet yet, in one go. Three confirmations from their own wallet, and it carries on where it stopped. */
export function SecondSetup() {
  const { address } = useAccount(), side = usePrivate(), tx = useTx(), [auditor, setAuditor] = useState("");
  const vault = PUBLISHED_VAULTS.USDC, text = side ? JSON.stringify(side, null, 2) : "", typed = auditor.trim(), wrong = !!typed && !isPerson(typed, address);
  const has = { first: !!side?.usdc && !!side.book && !!side.papers, desk: !!side?.usdc?.desk, moon: !!side?.moon }, left = [has.first, has.desk, has.moon].filter((x) => !x).length, inCode = !!PUBLISHED?.usdc?.desk && !!PUBLISHED.book && !!PUBLISHED.papers && !!PUBLISHED.moon;
  const go = async () => {
    const built = (await import("@/config/private-contracts.json")).default as unknown as LastBuilt, from = side!;
    const so: Partial<SecondDraft> = { chainId: deployment.chainId, beside: from.money, usdc: from.usdc?.money, shares: from.usdc?.shares, desk: from.usdc?.desk, book: from.book, papers: from.papers, moon: from.moon, family: from.family };
    // Every step first writes down what the one before it made, so a closed tab or a "no" never means publishing something twice.
    let keep: ((at: Address) => void) | null = null;
    const settle = (at?: Address | null) => { if (at && keep) { keep(at); keep = null; saveSecondDraft(so as SecondDraft); } };
    const step = (label: string, note: string, what: () => { args: readonly unknown[] } & LastBuilt["SecondLaunch"], then: (at: Address) => void): Step => ({ label, note, wait: "", call: async (last) => { settle(last?.contractAddress); keep = then; return what(); } });
    const steps = [
      ...(has.first ? [] : [step("Sealed USDC, the auditors’ book and sealed papers", "Publishes one contract that makes three. It costs a little test BNB.", () => ({ ...built.SecondLaunch, args: secondArgs(VENUS.USDC.underlying, typed ? (typed as Address) : undefined) }), (at) => { [so.usdc, so.book, so.papers] = madeBy(at, 3); })]),
      ...(has.desk ? [] : [step("The private side of the USDC Vault", "Publishes one contract that makes two: the sealed shares and the desk.", () => ({ ...built.PrivateVaultLaunch, args: usdcVaultArgs(vault!, so.usdc!) }), (at) => { [so.shares, so.desk] = madeBy(at, 2); })]),
      ...(has.moon ? [] : [step("Full-moon savings and the family book", "Publishes one contract that makes two, and introduces them to each other.", () => ({ ...built.MoonLaunch, args: moonArgs(from, address!, Math.floor(Date.now() / 1000)) }), (at) => { [so.family, so.moon] = madeBy(at, 2); })]),
    ];
    const r = await tx.runAll(steps, { title: "Publish everything that’s left", done: "It’s all on testnet, and it works in this browser now." });
    settle(r?.contractAddress);
  };
  return (
    <section className="panel gap s" data-guide="second-setup">
      <div className="setuphead"><Iso name="access" size={72} /><div><h2>Everything that’s left</h2><p>Payday at full moon with the family book, sealed USDC with its private vault, the auditors’ book, and papers that stay with their owner.</p></div></div>
      {!left ? (
        <>
          {inCode ? <Msg kind="ok" icon={<Icon name="Seal" />}>It’s in the code, so it works for everyone.</Msg> : <><Msg kind="ok" icon={<Icon name="Seal" />}>It works in this browser now. To switch it on for everyone, these lines go into <code>web/src/config/private.bscTestnet.json</code>.</Msg><pre className="code">{text}</pre></>}
          <div className="btns">{!inCode && <CopyButton text={text} label="Copy these lines" />}<Link className="btn line sm" href="/app/moon">Open payday</Link><Link className="btn line sm" href="/app/papers">Open papers</Link><Link className="btn line sm" href="/app/manager">See the auditors</Link><a className="btn line sm" href={`${explorer}/address/${side!.moon}`} target="_blank" rel="noreferrer">See it on BscScan</a></div>
        </>
      ) : side?.vault && vault ? (
        <>
          {!has.first && <PersonField id="demo-auditor" label="Demo auditor for Malaysia (you can leave this empty)" value={auditor} onChange={(v) => { setAuditor(v); tx.reset(); }} me={address} hint="Another wallet of yours that plays the auditor on testnet. Everybody after this one has to apply." />}
          <Kv rows={[["Confirmations", String(left)], ["Costs", "Up to 0.01 test BNB each"], ["Our part of the interest", "A tenth, down to a twentieth after 24 moons"], ["Who can read amounts", "Only the person who holds them"], ["Who picks the auditors", "The wallet that runs the investor list, after the country’s own auditor is told"], ["Who can change the rest", "Nobody, and that includes you"]]} />
          <button type="button" className="btn full" disabled={tx.busy || wrong} onClick={() => void go()}>{tx.busy ? "Working…" : left < 3 ? "Carry on" : "Publish all of it"}</button>
        </>
      ) : <Msg icon={<Icon name="Info" />}>It needs the Stablecoin Vault’s private side and the USDC Vault first. Publish those above and below, then come back here.</Msg>}
      <TxNote state={tx.state} />
    </section>
  );
}
