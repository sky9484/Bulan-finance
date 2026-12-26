"use client";
import Link from "next/link";
import type { Abi, Hex } from "viem";
import { usePublicClient } from "wagmi";
import { deployment, explorer } from "@/lib/deployment";
import { shortAddr } from "@/lib/format";
import { useTx } from "@/lib/useTx";
import { saveVaults, useVaultBook } from "@/lib/vaultBook";
import { bookFrom, launchAbi, launchPlans, PUBLISHED_VAULTS, VAULTS } from "@/lib/vaults";
import { CHAIN } from "@/lib/wagmi";
import { CopyButton } from "../CopyButton";
import { Icon } from "../icons";
import { Iso } from "../Marks";
import { TxNote } from "../TxNote";
import { Kv, Msg } from "../ui";

/** For the owner: put the vaults that lend on Venus on testnet, all four with one confirmation. */
export function VaultSetup() {
  const book = useVaultBook(), tx = useTx(), chain = usePublicClient({ chainId: CHAIN.id }), lend = VAULTS.filter((v) => v.market), ready = lend.every((v) => book[v.id]), inCode = lend.every((v) => PUBLISHED_VAULTS[v.id]);
  const text = JSON.stringify({ chainId: deployment.chainId, vaults: Object.fromEntries(lend.map((v) => [v.id, book[v.id]])) }, null, 2);
  const go = async () => {
    const r = await tx.runAll([{
      label: "The four vaults", note: "Publishes one contract that makes all four. It costs a little test BNB.", wait: "",
      call: async () => ({ ...((await import("@/config/vault-launch.json")).default as unknown as { abi: Abi; bytecode: Hex }), args: [launchPlans()] }),
    }], { title: "Publish the vaults", done: "They’re on testnet. The vaults work in this browser now." });
    if (r?.contractAddress) saveVaults(bookFrom(await chain!.readContract({ address: r.contractAddress, abi: launchAbi, functionName: "vaults" })));
  };
  return (
    <section className="panel gap s" data-guide="vault-setup">
      <h2>More vaults</h2>
      <p>Four vaults that lend on Venus by themselves. Nobody owns them, they take no fee, and once they’re out, nobody can change them. That includes you.</p>
      <div className="vmini">{lend.map((v) => <span key={v.id}><Iso name={v.art} size={62} /><b>{v.name}</b><small>{book[v.id] ? <a href={`${explorer}/address/${book[v.id]}`} target="_blank" rel="noreferrer">{shortAddr(book[v.id]!)}</a> : "Not published"}</small></span>)}</div>
      {ready ? (
        <>
          {inCode ? <Msg kind="ok" icon={<Icon name="Seal" />}>They’re in the code, so they work for everyone.</Msg> : <Msg kind="ok" icon={<Icon name="Seal" />}>They work in this browser now. To switch them on for everyone, these lines go into <code>web/src/config/vaults.bscTestnet.json</code>.</Msg>}
          {!inCode && <pre className="code">{text}</pre>}
          <div className="btns">{!inCode && <CopyButton text={text} label="Copy these lines" />}<Link className="btn line sm" href="/app/vault">Open Vaults</Link></div>
        </>
      ) : (
        <>
          <Kv rows={[["Confirmations", "1"], ["Costs about", "0.007 test BNB, or less"], ["Who owns them after", "Nobody"]]} />
          <button type="button" className="btn full" disabled={tx.busy} onClick={() => void go()}>{tx.busy ? "Working…" : "Publish the four vaults"}</button>
        </>
      )}
      <TxNote state={tx.state} />
    </section>
  );
}
