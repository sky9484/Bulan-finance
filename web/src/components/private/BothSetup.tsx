"use client";
import Link from "next/link";
import type { Abi, Hex } from "viem";
import { BOTH, BOTH_NAME, bothArgs } from "@/lib/both";
import { explorer } from "@/lib/deployment";
import { shortAddr } from "@/lib/format";
import { helperLines, saveHelper, useHelper } from "@/lib/helpers";
import { useTx } from "@/lib/useTx";
import { CopyButton } from "../CopyButton";
import { Icon } from "../icons";
import { Iso } from "../Marks";
import { TxNote } from "../TxNote";
import { Kv, Msg } from "../ui";

/** For the owner: put the contract that splits one deposit on testnet, with one confirmation from their own wallet. */
export function BothSetup() {
  const both = useHelper("both"), ranges = useHelper("ranges"), loops = useHelper("loops"), tx = useTx(), text = helperLines({ ranges, loops, both });
  const go = async () => {
    const r = await tx.runAll([{
      label: BOTH_NAME, note: "Publishes one small contract. It costs a little test BNB.", wait: "",
      call: async () => ({ ...((await import("@/config/both-sides.json")).default as unknown as { abi: Abi; bytecode: Hex }), args: bothArgs() }),
    }], { title: `Publish ${BOTH_NAME}`, done: `It’s on testnet. ${BOTH_NAME} works in this browser now.` });
    if (r?.contractAddress) saveHelper("both", r.contractAddress);
  };
  return (
    <section className="panel gap s" data-guide="both-setup">
      <div className="setuphead"><Iso name="both" size={72} /><div><h2>{BOTH_NAME}</h2><p>One deposit, split between the Stablecoin Vault and a fund. The contract has no owner, takes no fee and keeps nothing.</p></div></div>
      {both ? (
        <>
          {BOTH ? <Msg kind="ok" icon={<Icon name="Seal" />}>It’s in the code, so it works for everyone.</Msg> : <Msg kind="ok" icon={<Icon name="Seal" />}>It works in this browser now. To switch it on for everyone, these lines go into <code>web/src/config/helpers.bscTestnet.json</code>.</Msg>}
          {!BOTH && <pre className="code">{text}</pre>}
          <div className="btns">{!BOTH && <CopyButton text={text} label="Copy these lines" />}<Link className="btn line sm" href="/app/both">Open {BOTH_NAME}</Link><a className="btn line sm" href={`${explorer}/address/${both}`} target="_blank" rel="noreferrer">See it on BscScan, {shortAddr(both)}</a></div>
        </>
      ) : (
        <>
          <Kv rows={[["Confirmations", "1"], ["Costs about", "0.001 test BNB"], ["What it can use", "Your vault and your three funds"], ["Who can change it after", "Nobody, and that includes you"]]} />
          <button type="button" className="btn full" disabled={tx.busy} onClick={() => void go()}>{tx.busy ? "Working…" : `Publish ${BOTH_NAME}`}</button>
        </>
      )}
      <TxNote state={tx.state} />
    </section>
  );
}
