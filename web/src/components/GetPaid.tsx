"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAccount, useReadContract } from "wagmi";
import { erc20Abi } from "@/lib/abi";
import { deployment, fundByKey, isDeployed } from "@/lib/deployment";
import { sendFill } from "@/lib/fill";
import { fmtAmount } from "@/lib/format";
import { useLastSplit } from "@/lib/lastSplit";
import { useWho } from "@/lib/look";
import { CopyButton } from "./CopyButton";
import { Icon } from "./icons";
import { Iso } from "./Marks";
import { Mine, Skel } from "./ui";

/** Your wallet is where pay can land. When it does, one press sends it the same way as last time. */
export function GetPaid() {
  const { address } = useAccount(), who = useWho(), router = useRouter(), last = useLastSplit(), fund = last ? fundByKey(last.fund) : undefined;
  const { data: ready } = useReadContract({ address: deployment.stable, abi: erc20Abi, functionName: "balanceOf", args: [who!], query: { enabled: isDeployed && !!who, refetchInterval: 15_000 } });
  const some = !!ready && ready >= 10n ** 18n, words = address ? `Please send USDT on BNB (testnet for now) to ${address}` : "";
  const split = () => { sendFill("/app/both", { act: "in", amount: String(Number(fmtAmount(ready!).replace(/,/g, ""))), ...(last && { split: last.defi, into: last.fund }) }); router.push("/app/both"); };
  return (
    <section className="panel gap s" id="paid" data-guide="get-paid">
      <div className="g2 paid">
        <div className="gap s">
          <div className="fithead"><Iso name="wallet" size={72} /><h2>Get paid here</h2></div>
          <p>Give this to your boss, a client or a friend. It lands in your own wallet, and nobody holds it on the way.</p>
          {address ? <div className="btns"><CopyButton text={words} label="Copy how to pay me" said="Copied, with your address" /><Link className="btn line sm" href="/app/profile">Show my address</Link></div> : <p className="note">Sign in, and your own address is ready to share.</p>}
        </div>
        <div className="gap s">
          <span className="lab">Ready in your wallet</span>
          <b className="d num h28">{!address ? "—" : ready === undefined ? <Skel w={120} /> : <Mine>{fmtAmount(ready)} USDT</Mine>}</b>
          <button type="button" className="btn" disabled={!some} onClick={split}><Icon name="Moon" />{last && fund ? `Split it like last time, ${last.defi} / ${100 - last.defi}` : "Split it between both sides"}</button>
          <p className="note">{last && fund ? `${last.defi}% to the vault, ${100 - last.defi}% to the ${fund.name}. You still check it and sign.` : "You pick the split once. Next time it’s one press, and you still sign."}</p>
        </div>
      </div>
      <p className="note">Paid in another coin, or on another chain? <a href="#from-label">Bring it in</a> as USDT first. That takes seconds on mainnet.</p>
    </section>
  );
}
