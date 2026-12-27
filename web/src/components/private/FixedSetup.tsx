"use client";
import { useState, useSyncExternalStore } from "react";
import type { Abi, Address, Hex } from "viem";
import { useAccount } from "wagmi";
import { countryName } from "@/lib/audit";
import { deployment } from "@/lib/deployment";
import { MANAGER, ROUTER3 } from "@/lib/pool3";
import { type FixedDraft, readFixedDraft, saveFixedDraft } from "@/lib/private";
import { bookArgs, inARow, type LastBuilt, madeBy, madeVaults, moonArgs, usdcVaultArgs } from "@/lib/publishing";
import { PUBLISHED } from "@/lib/sealed";
import { useAudit } from "@/lib/useAudit";
import { useTx } from "@/lib/useTx";
import { launchPlans } from "@/lib/vaults";
import { CopyButton } from "../CopyButton";
import { Icon } from "../icons";
import { Iso } from "../Marks";
import { TxNote } from "../TxNote";
import { Kv, Msg } from "../ui";

type Code = { abi: Abi; bytecode: Hex };
const WHAT = [["Payday and the family book", "moon"], ["The auditors’ book", "book"], ["Auto-rebalance for pools", "ranges"], ["The four lending vaults", "vaults"], ["The private side of the USDC Vault", "desk"]] as const;
/** For the owner: puts the contracts our own review corrected on testnet. One confirmation each, from their own wallet, and it carries on where it stopped. */
export function FixedSetup() {
  const { address } = useAccount(), audit = useAudit(), tx = useTx(), [, again] = useState(0), here = useSyncExternalStore(() => () => {}, () => true, () => false), now = PUBLISHED;
  if (!here || !address || !now?.moon || !now.usdc || now.earlier) return null;
  const kept = readFixedDraft(), mine = kept && kept.earlier === now.moon && kept.chainId === deployment.chainId ? kept : null, so: FixedDraft = { ...mine, chainId: deployment.chainId, earlier: now.moon };
  const left = WHAT.filter(([, k]) => !so[k]), known = audit.auditors.filter((a) => a.accepted), text = JSON.stringify(so, null, 2);
  const go = async () => {
    const built = (await import("@/config/private-contracts.json")).default as unknown as LastBuilt, range = (await import("@/config/range-helper.json")).default as unknown as Code, vaults = (await import("@/config/vault-launch.json")).default as unknown as Code, row = inARow(() => { saveFixedDraft({ ...so }); again((n) => n + 1); });
    const steps = [
      ...(so.moon ? [] : [row.publish(WHAT[0][0], () => ({ ...built.MoonLaunch, args: moonArgs(now, address, Math.floor(Date.now() / 1000)) }), (at) => { [so.family, so.moon] = madeBy(at, 2); }, "Publishes one contract that makes two. It costs a little test BNB.")]),
      ...(so.book ? [] : [row.publish(WHAT[1][0], () => ({ ...built.AuditBook, args: bookArgs(known) }), (at) => { so.book = at; })]),
      ...(so.ranges ? [] : [row.publish(WHAT[2][0], () => ({ ...range, args: [MANAGER, ROUTER3] }), (at) => { so.ranges = at; })]),
      ...(so.vaults ? [] : [row.publish(WHAT[3][0], () => ({ ...vaults, args: [launchPlans()] }), (at) => { so.vaults = madeVaults(at); }, "Publishes one contract that makes all four.")]),
      ...(so.desk ? [] : [row.publish(WHAT[4][0], () => ({ ...built.PrivateVaultLaunch, args: usdcVaultArgs(so.vaults!.USDC, now.usdc!.money) }), (at) => { [so.shares, so.desk] = madeBy(at, 2); }, "Publishes one contract that makes two, for the new USDC vault.")]),
    ];
    row.settle(await tx.runAll(steps, { title: "Publish the corrected contracts", done: "All of them are on testnet. Now copy the lines below." }) || null);
  };
  return (
    <section className="panel gap s" data-guide="fixed-setup">
      <div className="setuphead"><Iso name="access" size={72} /><div><h2>Corrected contracts</h2><p>Our own review found weak spots in five places. Nobody had used those contracts yet, so new ones can simply take their place.</p></div></div>
      <ul className="does">{WHAT.map(([name, k]) => <li key={k}><b>{name}</b><p>{so[k] ? "Published" : "Not yet"}</p></li>)}</ul>
      {!left.length ? (
        <><Msg kind="ok" icon={<Icon name="Seal" />}>All of them are on testnet. The app uses them once these lines are in the code.</Msg><pre className="code">{text}</pre><div className="btns"><CopyButton text={text} label="Copy these lines" /></div></>
      ) : (
        <>
          <Kv rows={[["Confirmations", String(left.length)], ["Costs", "Up to 0.01 test BNB each"], ["Auditors who stay accepted", !audit.ready ? "Reading them" : known.length ? known.map((a) => `${a.name}, ${countryName(a.country)}`).join(". ") : "None yet"], ["Your funds, orders and sealed USDT", "Stay exactly as they are"]]} />
          {audit.ready && !audit.keeper && <Msg kind="warn">This isn’t the wallet that looks after Bulan. Our part of the interest goes to whichever wallet publishes, so switch to the owner’s wallet first.</Msg>}
          <button type="button" className="btn full" disabled={tx.busy || !audit.ready || !audit.keeper} onClick={() => void go()}>{tx.busy ? "Working…" : left.length < WHAT.length ? "Carry on" : "Publish them"}</button>
        </>
      )}
      <TxNote state={tx.state} />
    </section>
  );
}
