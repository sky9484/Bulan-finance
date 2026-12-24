"use client";
import Link from "next/link";
import type { Abi, Hex } from "viem";
import { deployment, explorer } from "@/lib/deployment";
import { shortAddr } from "@/lib/format";
import { MANAGER, ROUTER3 } from "@/lib/pool3";
import { HELPER, RULE } from "@/lib/ranges";
import { saveHelper, useHelper } from "@/lib/usePool3";
import { useTx } from "@/lib/useTx";
import { CopyButton } from "../CopyButton";
import { Icon } from "../icons";
import { TxNote } from "../TxNote";
import { Kv, Msg } from "../ui";

/** For the owner: put the contract that keeps price ranges in range on testnet. One confirmation, from their own wallet. */
export function HelperSetup() {
  const at = useHelper(), tx = useTx(), text = JSON.stringify({ chainId: deployment.chainId, address: at }, null, 2);
  const go = async () => {
    const built = (await import("@/config/range-helper.json")).default as unknown as { abi: Abi; bytecode: Hex };
    const r = await tx.runAll([{ label: "Range helper", note: "Publishes one contract. It costs a little test BNB.", wait: "", call: async () => ({ ...built, args: [MANAGER, ROUTER3] }) }], { title: "Publish the range helper", done: "It’s on testnet. “Keep it in range for me” works in this browser now." });
    if (r?.contractAddress) saveHelper(r.contractAddress);
  };
  return (
    <section className="panel gap s" data-guide="helper-setup">
      <h2>The range helper</h2>
      <p>It keeps people’s pool ranges around today’s price while they’re away. It has no owner and takes no fee, and it can only move ranges people put under its watch.</p>
      {at ? (
        <>
          {HELPER ? <Msg kind="ok" icon={<Icon name="Seal" />}>It’s in the code, so it works for everyone.</Msg> : <Msg kind="ok" icon={<Icon name="Seal" />}>It works in this browser now. To switch it on for everyone, these lines go into <code>web/src/config/ranges.bscTestnet.json</code>.</Msg>}
          <pre className="code">{text}</pre>
          <div className="btns"><CopyButton text={text} label="Copy these lines" /><a className="btn line sm" href={`${explorer}/address/${at}`} target="_blank" rel="noreferrer">See {shortAddr(at)} on BscScan</a><Link className="btn line sm" href="/app/pools">Open Pools</Link></div>
        </>
      ) : (
        <>
          <Kv rows={[["Confirmations", "1"], ["Costs about", "0.003 test BNB"], ["Longest it may watch a range", `${RULE.days} days`], ["Most one move may ever cost", "3%"]]} />
          <button type="button" className="btn full" disabled={tx.busy} onClick={() => void go()}>{tx.busy ? "Working…" : "Publish the helper"}</button>
        </>
      )}
      <TxNote state={tx.state} />
    </section>
  );
}
