"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Compare } from "@/components/Compare";
import { Icon } from "@/components/icons";
import { Questions } from "@/components/Questions";
import { Kv, Msg } from "@/components/ui";
import { VaultDesk } from "@/components/vaults/Desk";
import { VaultPicker } from "@/components/vaults/Picker";
import { VaultTour } from "@/components/VaultTour";
import { SHORT } from "@/lib/brand";
import { explorer } from "@/lib/deployment";
import { lendTour } from "@/lib/explain";
import { useFill } from "@/lib/fill";
import { fmtPct, shortAddr } from "@/lib/format";
import { useVaultRates } from "@/lib/live";
import { useVault } from "@/lib/useVault";
import { useVaults } from "@/lib/useVaults";
import { vaultBy, type VaultId } from "@/lib/vaults";

const START = { act: "in", amount: "", n: 0 } as const;
type Form = { act: "in" | "out"; amount: string; n: number };

export default function VaultsPage() {
  const vaults = useVaults(), rates = useVaultRates(), ours = useVault();
  const [id, setId] = useState<VaultId>("USDT"), [form, setForm] = useState<Form>(START);
  // A link can name the vault it means, such as /app/vault?v=USDC.
  useEffect(() => { const v = vaultBy(new URLSearchParams(location.search).get("v")); if (v) setId(v.id); }, []);
  const pick = (next: VaultId) => { setId(next); setForm((f) => ({ act: "in", amount: "", n: f.n + 1 })); history.replaceState(null, "", next === "USDT" ? location.pathname : `?v=${next}`); };
  useFill("/app/vault", (f) => { const v = vaultBy(f.coin); if (v) setId(v.id); setForm((x) => ({ act: f.act === "out" ? "out" : "in", amount: f.amount ?? "", n: x.n + 1 })); });

  const v = vaults.all.find((x) => x.spec.id === id)!, { spec } = v, lends = !!spec.market;
  const ran = ours.rateAt ? new Date(ours.rateAt * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : null;
  const quiet = !lends && ours.quiet ? <Msg kind="warn" icon={<Icon name="Clock" />}><b>No interest is being added right now.</b> {ran ? `Our team last added it on ${ran}, at ${fmtPct(ours.rate)} a year.` : "Our team hasn’t added any yet."} You can still put test USDT in and take it out.</Msg> : null;
  const rate = rates.data?.rates[id];

  return (
    <div className="gap">
      {vaults.isError && <Msg kind="err">Couldn’t read every vault from BNB Chain. We’ll keep trying.</Msg>}
      <VaultPicker all={vaults.all} rates={rates.data?.rates} waiting={rates.isLoading} pick={id} onPick={pick} />
      <VaultDesk key={id} v={v} rate={rate} waiting={rates.isLoading} note={quiet} fill={form} refetch={async () => { await Promise.all([vaults.refetch(), ours.refetch()]); }} />

      <section className="panel"><h2>Follow your money</h2><VaultTour key={lends ? id : "own"} today={lends ? lendTour(spec.sym) : undefined} /></section>

      <div className="g2">
        <section className="panel">
          <h2>Who can do what</h2>
          <Kv rows={[
            ["You", "Put in, take out and send your shares"],
            lends ? ["Our team", "Nothing. This vault has no owner and no switch"] : ["Our team", "Add interest and note a rate. They can’t take deposits out"],
            lends ? ["Venus", "Lends the coins to borrowers, under its own rules"] : [SHORT, "No way to move your deposit. The code can’t be changed"],
            ["Outside audit", "Not yet"],
            ["Your shares", "A standard ERC-4626 share, in your own wallet"],
            v.at ? ["Contract", <a key="c" href={`${explorer}/address/${v.at}`} target="_blank" rel="noreferrer">{shortAddr(v.at)} on BscScan</a>] : null,
          ]} />
        </section>
        <section className="panel gap s">
          <h2>{lends ? "What could go wrong" : "Before real money"}</h2>
          <ul className="does">{(lends ? [
            ["A fault in the code", "In Venus or in our vault. Nobody outside has audited ours yet."],
            ["Borrowers can’t pay", "Venus holds more than they borrow, but a crash can be faster than its sales."],
            ["Everyone leaves at once", "You may wait until borrowers pay back."],
            spec.dollar ? ["The coin slips", `${spec.sym} is meant to stay at $1. Nothing guarantees it.`] : ["The price falls", `You get ${spec.sym} back, whatever it’s worth that day.`],
          ] : [
            ["Lend on Venus", "The other vaults here already do. This one follows Venus’s rate, and our team pays it."],
            ["Seal every share", "The public sees the total, not your part."],
            ["Outside audit", "Someone else checks the contract."],
            ["Legal check", "A pooled vault may count as a fund under local law."],
          ]).map(([b, p]) => <li key={b}><b>{b}</b><p>{p}</p></li>)}</ul>
        </section>
      </div>

      <section className="panel"><h2>Which one fits?</h2><Compare /><p className="tags"><Link className="btn line sm" href="/app/markets">See the funds</Link><Link className="btn line sm" href="/app/lend">Open Lend and borrow</Link></p></section>
      <section className="panel"><h2>Questions about vaults</h2><Questions ids={["vault", "vault-yield", "vault-or-save", "custody", "risk"]} /></section>
    </div>
  );
}
