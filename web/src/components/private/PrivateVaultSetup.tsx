"use client";
import Link from "next/link";
import type { Abi, Address, Hex } from "viem";
import { usePublicClient } from "wagmi";
import { deployment, explorer } from "@/lib/deployment";
import { shortAddr } from "@/lib/format";
import { saveVaultDraft, usePrivate } from "@/lib/private";
import { RULES } from "@/lib/publishing";
import { PUBLISHED } from "@/lib/sealed";
import { useTx } from "@/lib/useTx";
import { CHAIN } from "@/lib/wagmi";
import { CopyButton } from "../CopyButton";
import { Icon } from "../icons";
import { Iso } from "../Marks";
import { TxNote } from "../TxNote";
import { Kv, Msg } from "../ui";

/** For the owner: give the Stablecoin Vault its private side, with one confirmation from their own wallet. */
export function PrivateVaultSetup() {
  const side = usePrivate(), tx = useTx(), chain = usePublicClient({ chainId: CHAIN.id }), vault = side?.vault, text = side ? JSON.stringify(side, null, 2) : "";
  const go = async () => {
    const built = (await import("@/config/private-contracts.json")).default.PrivateVaultLaunch as unknown as { abi: Abi; bytecode: Hex }, money = side!.money;
    const r = await tx.runAll([{
      label: "The private vault", note: "Publishes one contract that makes two: the sealed shares and the desk. It costs a little test BNB.", wait: "",
      call: async () => ({ ...built, args: [deployment.vault, money, "Sealed Stablecoin Vault", "sVault", RULES.window, RULES.patience, RULES.minOrders, RULES.minOrder] }),
    }], { title: "Publish the private vault", done: "It’s on testnet. The private vault works in this browser now." });
    if (!r?.contractAddress) return;
    const [shares, desk] = await Promise.all((["shares", "desk"] as const).map((functionName) => chain!.readContract({ address: r.contractAddress!, abi: built.abi, functionName }) as Promise<Address>));
    saveVaultDraft({ shares, desk }, money);
  };
  return (
    <section className="panel gap s" data-guide="pvault-setup">
      <div className="setuphead"><Iso name="sealed" size={72} /><div><h2>Private vault</h2><p>Earn in the Stablecoin Vault while nobody can read how much you put in. People going in and out meet while everything is still sealed, and only their difference opens.</p></div></div>
      {vault ? (
        <>
          {PUBLISHED?.vault ? <Msg kind="ok" icon={<Icon name="Seal" />}>It’s in the code, so it works for everyone.</Msg> : <Msg kind="ok" icon={<Icon name="Seal" />}>It works in this browser now. To switch it on for everyone, these lines go into <code>web/src/config/private.bscTestnet.json</code>.</Msg>}
          {!PUBLISHED?.vault && <pre className="code">{text}</pre>}
          <div className="btns">{!PUBLISHED?.vault && <CopyButton text={text} label="Copy these lines" />}<Link className="btn line sm" href="/app/vault?private">Open the private vault</Link><a className="btn line sm" href={`${explorer}/address/${vault.desk}`} target="_blank" rel="noreferrer">See the desk on BscScan, {shortAddr(vault.desk)}</a></div>
        </>
      ) : side ? (
        <>
          <Kv rows={[["Confirmations", "1"], ["Costs about", "0.007 test BNB"], ["Wallets needed per batch", String(RULES.minOrders)], ["A batch stays open", `${RULES.window / 60} minutes`], ["Who can read amounts", "Only the person who holds them"], ["Who can change it after", "Nobody, and that includes you"]]} />
          <button type="button" className="btn full" disabled={tx.busy} onClick={() => void go()}>{tx.busy ? "Working…" : "Publish the private vault"}</button>
        </>
      ) : <Msg icon={<Icon name="Info" />}>It needs sealed USDT first. Publish that above, then come back here.</Msg>}
      <TxNote state={tx.state} />
    </section>
  );
}
