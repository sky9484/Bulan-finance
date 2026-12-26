"use client";
import Link from "next/link";
import type { Abi, Hex } from "viem";
import { explorer } from "@/lib/deployment";
import { shortAddr } from "@/lib/format";
import { helperLines, saveHelper, useHelper } from "@/lib/helpers";
import { SWAP_HELPER } from "@/lib/leverage";
import { LOOP_DAYS, LOOP_HELPER } from "@/lib/loopKeep";
import { MANAGER, ROUTER3 } from "@/lib/pool3";
import { HELPER, RULE, RUNS } from "@/lib/ranges";
import { type Step, useTx } from "@/lib/useTx";
import { COMPTROLLER } from "@/lib/venus";
import { CopyButton } from "../CopyButton";
import { Icon } from "../icons";
import { TxNote } from "../TxNote";
import { Kv, Msg } from "../ui";

type Built = { abi: Abi; bytecode: Hex };
/** For the owner: put the two contracts behind auto-rebalance on testnet, from their own wallet. One confirmation each. */
export function HelperSetup() {
  const ranges = useHelper("ranges"), loops = useHelper("loops"), tx = useTx(), both = !!ranges && !!loops, inCode = !!HELPER && !!LOOP_HELPER, text = helperLines({ ranges, loops, both: useHelper("both") });
  const go = async () => {
    const steps: Step[] = [
      ...(ranges ? [] : [{ label: "The pool helper", note: "Publishes one contract. It costs a little test BNB.", wait: "", call: async () => ({ ...((await import("@/config/range-helper.json")).default as unknown as Built), args: [MANAGER, ROUTER3] }) } as Step]),
      ...(loops ? [] : [{ label: "The loop helper", note: "Publishes one contract. It costs a little test BNB.", wait: "", call: async (last) => {
        // The first one is kept as soon as it's there, even if this one is declined.
        if (!ranges && last?.contractAddress) saveHelper("ranges", last.contractAddress);
        return { ...((await import("@/config/loop-helper.json")).default as unknown as Built), args: [COMPTROLLER, SWAP_HELPER] };
      } } as Step]),
    ];
    const r = await tx.runAll(steps, { title: "Publish auto-rebalance", done: "It’s on testnet. Auto-rebalance works in this browser now." });
    if (r?.contractAddress) saveHelper(loops ? "ranges" : "loops", r.contractAddress);
  };
  const left = Number(!ranges) + Number(!loops);
  return (
    <section className="panel gap s" data-guide="helper-setup">
      <h2>Auto-rebalance</h2>
      <p>Two small contracts. One keeps a pool range around today’s price. The other makes a loop smaller before Venus would sell. Neither has an owner or takes a fee, and they only act for people who asked.</p>
      {(ranges || loops) && (
        <>
          {inCode ? <Msg kind="ok" icon={<Icon name="Seal" />}>They’re in the code, so they work for everyone.</Msg> : both && <Msg kind="ok" icon={<Icon name="Seal" />}>They work in this browser now. To switch them on for everyone, these lines go into <code>web/src/config/helpers.bscTestnet.json</code>.</Msg>}
          {both && !RUNS && <Msg kind="warn">A small program has to start each move, and it isn’t running yet. It’s <code>npm run helpers</code> in the contracts folder, every few minutes, on a server. Give it a wallet of its own with a little test BNB. The README says how.</Msg>}
          {!inCode && <pre className="code">{text}</pre>}
          <div className="btns">{!inCode && <CopyButton text={text} label="Copy these lines" />}{([["pool", ranges], ["loop", loops]] as const).map(([name, at]) => at && <a key={name} className="btn line sm" href={`${explorer}/address/${at}`} target="_blank" rel="noreferrer">See the {name} helper, {shortAddr(at)}</a>)}</div>
        </>
      )}
      {left > 0 && (
        <>
          <Kv rows={[["Confirmations", String(left)], ["Costs about", `0.00${left * 3} test BNB`], ["Longest it may act", `${RULE.days} days for a range, ${LOOP_DAYS} for a loop`], ["Most it may ever cost, each time", "3%"]]} />
          <button type="button" className="btn full" disabled={tx.busy} onClick={() => void go()}>{tx.busy ? "Working…" : left === 2 ? "Publish both" : `Publish the ${ranges ? "loop" : "pool"} helper`}</button>
        </>
      )}
      {both && <div className="btns"><Link className="btn line sm" href="/app/pools">Open Pools</Link><Link className="btn line sm" href="/app/loop">Open Multiply</Link></div>}
      <TxNote state={tx.state} />
    </section>
  );
}
