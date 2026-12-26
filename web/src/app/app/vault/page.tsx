"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { useAccount } from "wagmi";
import { CoinHomes } from "@/components/CoinHomes";
import { Compare } from "@/components/Compare";
import { Icon } from "@/components/icons";
import { Questions } from "@/components/Questions";
import { Kv, Msg, Skel } from "@/components/ui";
import { VaultDesk, type Way } from "@/components/vaults/Desk";
import { VaultPicker } from "@/components/vaults/Picker";
import { VaultTour } from "@/components/VaultTour";
import { SHORT } from "@/lib/brand";
import { explorer } from "@/lib/deployment";
import { lendTour, sealedTour } from "@/lib/explain";
import { useFill } from "@/lib/fill";
import { fmtPct, shortAddr } from "@/lib/format";
import { useVaultRates } from "@/lib/live";
import { usePrivate } from "@/lib/private";
import { privateVaults } from "@/lib/sealed";
import { useVault } from "@/lib/useVault";
import { useVaultWaiting } from "@/lib/useVaultDesk";
import { useVaults } from "@/lib/useVaults";
import { vaultBy, type VaultId } from "@/lib/vaults";

/** What the assistant filled in. The rest of what someone picked is in the page's address. */
const START = { amount: "", n: 0 };

export default function VaultPage() {
  return <Suspense fallback={<div className="panel"><Skel w={220} /></div>}><VaultScreen /></Suspense>;
}
function VaultScreen() {
  const vaults = useVaults(), rates = useVaultRates(), ours = useVault(), secrets = privateVaults(usePrivate()), { address } = useAccount();
  // What you picked lives in the page's address, so a refresh keeps it and other pages can link straight to it: /app/vault?v=USDC, or ?v=USDC&private&do=out.
  const asked = useSearchParams(), id: VaultId = vaultBy(asked.get("v"))?.id ?? "USDT", way: Way = { mode: asked.get("do") === "out" ? "out" : "in", hidden: asked.has("private") };
  const [fill, setFill] = useState(START), touched = useRef(false), sealed = secrets.find((p) => p.id === id);
  const go = (to: Partial<Way> & { id?: VaultId }) => {
    touched.current = true;
    const next = { id, ...way, ...to }, q = [next.id !== "USDT" && `v=${next.id}`, next.hidden && "private", next.mode === "out" && "do=out"].filter(Boolean).join("&");
    history.replaceState(null, "", location.pathname + (q && `?${q}`));
  };
  const pick = (next: VaultId) => { go({ id: next, mode: "in", hidden: false }); setFill((f) => ({ amount: "", n: f.n + 1 })); };
  useFill("/app/vault", (f) => { go({ id: vaultBy(f.coin)?.id ?? id, mode: f.act === "out" ? "out" : "in", hidden: !!f.hidden }); setFill((x) => ({ amount: f.amount ?? "", n: x.n + 1 })); });
  // A sealed order of yours never looks lost: the page opens where it waits, unless a link or you picked something else.
  const inUsdt = useVaultWaiting(secrets.find((p) => p.id === "USDT")?.desk), inUsdc = useVaultWaiting(secrets.find((p) => p.id === "USDC")?.desk), waits = inUsdt ?? inUsdc;
  useEffect(() => { touched.current = false; }, [address]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (waits && !touched.current && !asked.toString()) go({ id: inUsdt ? "USDT" : "USDC", mode: waits, hidden: true }); }, [waits, address]);

  const v = vaults.all.find((x) => x.spec.id === id)!, { spec } = v, lends = !!spec.market;
  const ran = ours.rateAt ? new Date(ours.rateAt * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : null;
  const quiet = !lends && ours.quiet ? <Msg kind="warn" icon={<Icon name="Clock" />}><b>No interest is being added right now.</b> {ran ? `Our team last added it on ${ran}, at ${fmtPct(ours.rate)} a year.` : "Our team hasn’t added any yet."} You can still put test USDT in and take it out.</Msg> : null;
  const rate = rates.data?.rates[id];

  return (
    <div className="gap">
      {vaults.isError && <Msg kind="err">Couldn’t read every vault from BNB Chain. We’ll keep trying.</Msg>}
      <VaultPicker all={vaults.all} rates={rates.data?.rates} waiting={rates.isLoading} pick={id} onPick={pick} />
      <VaultDesk key={id} v={v} rate={rate} waiting={rates.isLoading} note={quiet} way={way} onWay={(to) => { go(to); setFill((f) => ({ amount: "", n: f.n + 1 })); }} fill={fill} touch={() => { touched.current = true; }} refetch={async () => { await Promise.all([vaults.refetch(), ours.refetch()]); }} />

      <section className="panel"><h2>Follow your money</h2><VaultTour key={`${id}${way.hidden && sealed ? "private" : ""}`} today={lends ? lendTour(spec.sym) : undefined} next={lends ? sealedTour(spec.sym) : undefined} start={way.hidden && sealed ? "next" : "today"} live={!!sealed} /></section>

      <div className="g2">
        <section className="panel">
          <h2>Who can do what</h2>
          <Kv rows={[
            ["You", "Put in, take out and send your shares"],
            lends ? ["Our team", "Nothing. This vault has no owner and no switch"] : ["Our team", "Add interest and note a rate. They can’t take deposits out"],
            lends ? ["Venus", "Lends the coins to borrowers, under its own rules"] : [SHORT, "No way to move your deposit. The code can’t be changed"],
            sealed ? ["Your amount", "Sealed when you pick Private. Only you can read it"] : null,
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
            ...(sealed ? [] : [["Open the private version", "It’s built and tested. Then the public sees one figure per batch, not your part."]]),
            ["Outside audit", "Someone else checks the contract."],
            ["Legal check", "A pooled vault may count as a fund under local law."],
          ]).map(([b, p]) => <li key={b}><b>{b}</b><p>{p}</p></li>)}</ul>
        </section>
      </div>

      <CoinHomes />
      <section className="panel"><h2>Which one fits?</h2><Compare /><p className="tags"><Link className="btn sm" href="/app/both/fit">Work it out for me</Link><Link className="btn line sm" href="/app/markets">See the funds</Link><Link className="btn line sm" href="/app/lend">Open Lend and borrow</Link></p></section>
      <section className="panel"><h2>Questions about vaults</h2><Questions ids={["vault", "vault-yield", "vault-or-save", "custody", "risk"]} /></section>
    </div>
  );
}
