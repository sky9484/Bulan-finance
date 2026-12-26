"use client";
import Link from "next/link";
import { useState } from "react";
import type { Abi, Address, Hex } from "viem";
import { useAccount, usePublicClient } from "wagmi";
import { deployment, explorer } from "@/lib/deployment";
import { shortAddr } from "@/lib/format";
import { type SecondDraft, saveSecondDraft, usePrivate } from "@/lib/private";
import { RULES } from "@/lib/publishing";
import { privateLink, PUBLISHED } from "@/lib/sealed";
import { type Step, useTx } from "@/lib/useTx";
import { PUBLISHED_VAULTS } from "@/lib/vaults";
import { VENUS } from "@/lib/venus";
import { CHAIN } from "@/lib/wagmi";
import { CopyButton } from "../CopyButton";
import { Icon } from "../icons";
import { Iso } from "../Marks";
import { TxNote } from "../TxNote";
import { Kv, Msg } from "../ui";
import { isPerson, PersonField } from "./parts";

type Built = Record<"SecondLaunch" | "PrivateVaultLaunch", { abi: Abi; bytecode: Hex }>;

/** For the owner: seal USDC too, give its vault a private side, and open the auditors' book. Two confirmations from their own wallet. */
export function SecondSetup() {
  const { address } = useAccount(), side = usePrivate(), tx = useTx(), chain = usePublicClient({ chainId: CHAIN.id }), [auditor, setAuditor] = useState("");
  const usdc = side?.usdc, book = side?.book, whole = !!usdc?.desk && !!book, vault = PUBLISHED_VAULTS.USDC, text = side ? JSON.stringify(side, null, 2) : "", inCode = !!PUBLISHED?.usdc?.desk && !!PUBLISHED.book, typed = auditor.trim();
  const go = async () => {
    const built = (await import("@/config/private-contracts.json")).default as unknown as Built, money = side!.money;
    const made = (at: Address, abi: Abi, names: string[]) => Promise.all(names.map((functionName) => chain!.readContract({ address: at, abi, functionName }) as Promise<Address>));
    let half: SecondDraft | null = usdc && book ? { chainId: deployment.chainId, beside: money, usdc: usdc.money, book } : null;
    const first: Step = {
      label: "Sealed USDC and the auditors’ book", note: "Publishes one contract that makes two. It costs a little test BNB.", wait: "",
      call: async () => ({ ...built.SecondLaunch, args: [VENUS.USDC.underlying, "Sealed USDC", "sUSDC", deployment.registry, typed ? [typed] : [], typed ? ["Demo auditor"] : []] }),
    };
    const second: Step = {
      label: "The private side of the USDC Vault", note: "Publishes one more contract that makes two: the sealed shares and the desk.", wait: "Reading where the first two are.",
      call: async (last) => {
        // Saved as soon as they exist, so declining the second one never means publishing the first again.
        if (last?.contractAddress) { const [coin, at] = await made(last.contractAddress, built.SecondLaunch.abi, ["coin", "book"]); half = { chainId: deployment.chainId, beside: money, usdc: coin, book: at }; saveSecondDraft(half); }
        return { ...built.PrivateVaultLaunch, args: [vault, half!.usdc, "Sealed USDC Vault", "sVaultUSDC", RULES.window, RULES.patience, RULES.minOrders, RULES.minOrder] };
      },
    };
    const r = await tx.runAll([...(half ? [] : [first]), second], { title: "Publish sealed USDC and the auditors’ book", done: "They’re on testnet, and they work in this browser now." });
    if (!r?.contractAddress || !half) return;
    const [shares, desk] = await made(r.contractAddress, built.PrivateVaultLaunch.abi, ["shares", "desk"]);
    saveSecondDraft({ ...(half as SecondDraft), shares, desk });
  };
  return (
    <section className="panel gap s" data-guide="second-setup">
      <div className="setuphead"><Iso name="access" size={72} /><div><h2>Sealed USDC, and the auditors’ book</h2><p>Seal USDC the way you seal USDT, and earn in the USDC Vault in private. And only auditors you accept can ask somebody to share.</p></div></div>
      {whole ? (
        <>
          {inCode ? <Msg kind="ok" icon={<Icon name="Seal" />}>It’s in the code, so it works for everyone.</Msg> : <><Msg kind="ok" icon={<Icon name="Seal" />}>It works in this browser now. To switch it on for everyone, these lines go into <code>web/src/config/private.bscTestnet.json</code>.</Msg><pre className="code">{text}</pre></>}
          <div className="btns">{!inCode && <CopyButton text={text} label="Copy these lines" />}<Link className="btn line sm" href={privateLink("USDC")}>Open the private USDC vault</Link><Link className="btn line sm" href="/app/manager">See the auditors</Link><a className="btn line sm" href={`${explorer}/address/${book}`} target="_blank" rel="noreferrer">See the book on BscScan, {shortAddr(book!)}</a></div>
        </>
      ) : side && vault ? (
        <>
          {!usdc && <PersonField id="demo-auditor" label="Demo auditor (you can leave this empty)" value={auditor} onChange={(v) => { setAuditor(v); tx.reset(); }} me={address} hint="Another wallet of yours that plays the auditor on testnet. You can add or remove auditors later on the Manager desk." />}
          <Kv rows={[["Confirmations", usdc ? "1" : "2"], ["Costs about", usdc ? "0.007 test BNB" : "0.012 test BNB"], ["Wallets needed per batch", String(RULES.minOrders)], ["Who can read amounts", "Only the person who holds them"], ["Who picks the auditors", "The wallet that runs the investor list"], ["Who can change the rest", "Nobody, and that includes you"]]} />
          <button type="button" className="btn full" disabled={tx.busy || (!!typed && !isPerson(typed, address))} onClick={() => void go()}>{tx.busy ? "Working…" : usdc ? "Carry on" : "Publish both"}</button>
        </>
      ) : <Msg icon={<Icon name="Info" />}>It needs sealed USDT and the USDC Vault first. Publish those above and below, then come back here.</Msg>}
      <TxNote state={tx.state} />
    </section>
  );
}
