"use client";
import { useQueryClient } from "@tanstack/react-query";
import { keccak256, toBytes, zeroAddress } from "viem";
import { useAccount, useReadContract } from "wagmi";
import { erc20Abi, vaultAbi } from "@/lib/abi";
import { deployment } from "@/lib/deployment";
import { ago, fmtAmount, fmtPct } from "@/lib/format";
import { useYields } from "@/lib/live";
import { interestDue, LONGEST } from "@/lib/payouts";
import { useTx, type Step } from "@/lib/useTx";
import { useVault } from "@/lib/useVault";
import { Icon } from "./icons";
import { TxNote } from "./TxNote";
import { Kv, Msg, Skel, StatusTag, Value } from "./ui";

const KEEPER_ROLE = keccak256(toBytes("KEEPER_ROLE"));

/** For the wallet that looks after the test vault: pay in the interest it has earned since last time, and note today's rate. */
export function InterestDesk() {
  const { address } = useAccount(), v = useVault(), yields = useYields(), tx = useTx(), qc = useQueryClient();
  const may = useReadContract({ address: deployment.vault, abi: vaultAbi, functionName: "hasRole", args: [KEEPER_ROLE, address ?? zeroAddress], query: { enabled: !!address && !!deployment.roles?.keeper } });
  if (!may.data) return null;
  const m = yields.data?.markets.find((x) => x.id === "venus-usdt-bsc"), today = m?.status === "live" && m.apy ? m.apy : null;
  const since = v.rateAt ? Date.now() / 1000 - v.rateAt : 0, due = v.total !== undefined && v.rate !== null ? interestDue(v.total, BigInt(Math.round(v.rate * 100)), since) : 0n, short = v.wallet !== undefined && due > v.wallet;
  const go = async () => {
    if (!m || !today) return;
    const vault = { address: deployment.vault, abi: vaultAbi } as const;
    const steps: Step[] = [
      ...(due > v.allowance ? [{ label: `Allow ${fmtAmount(due, 18, 4)} USDT`, call: { address: deployment.stable, abi: erc20Abi, functionName: "approve", args: [deployment.vault, due] } } as Step] : []),
      { label: due ? "Add it, and note today’s rate" : "Note today’s rate", note: due ? "Everyone’s shares are worth a little more after this." : "Nothing is paid in. The vault just shows today’s rate.", call: { ...vault, functionName: "accrue", args: [due, BigInt(Math.round(today * 100)), `DefiLlama ${m.pool} @ ${m.asOf}`] } },
    ];
    await tx.runAll(steps, { title: due ? `Add ${fmtAmount(due, 18, 4)} USDT of interest` : "Note today’s rate", done: due ? "The interest is in the vault." : "The vault shows today’s rate." });
    await qc.invalidateQueries();
  };
  return (
    <section className="panel gap s" data-guide="interest">
      <div className="sh"><h2>The vault’s interest</h2><StatusTag s="Testnet" /></div>
      <Kv rows={[
        ["In the vault", v.total !== undefined ? `${fmtAmount(v.total)} USDT` : <Skel key="t" />],
        ["Rate it shows", v.rateAt && v.rate !== null ? `${fmtPct(v.rate)} a year, noted ${ago(v.rateAt)}` : "None yet"],
        ["Venus pays today", <Value key="r" v={today ?? undefined} loading={yields.isLoading}>{fmtPct(today)}</Value>],
        ["Earned since then", v.total !== undefined ? `${fmtAmount(due, 18, 4)} USDT` : <Skel key="d" />],
      ]} />
      {since > LONGEST && due > 0n && <p className="note">It has been over a month, so this pays for the last 31 days.</p>}
      {short && <Msg kind="err">This wallet has {fmtAmount(v.wallet)} USDT, which isn’t enough.</Msg>}
      <div className="deskgo">
        <button type="button" className="btn" disabled={!today || !v.ready || short || tx.busy} onClick={() => void go()}><Icon name="Vault" />{tx.busy ? "Working…" : due ? "Add the interest" : "Note today’s rate"}</button>
        <p className="note">{due ? "The interest comes from this wallet, at the rate the vault has been showing." : "Interest counts from this moment on."} Once a day is plenty.</p>
      </div>
      <TxNote state={tx.state} />
    </section>
  );
}
