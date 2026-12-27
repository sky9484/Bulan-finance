"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Address } from "viem";
import { useAccount, usePublicClient } from "wagmi";
import { BOTH } from "@/lib/both";
import { deployment, fundByKey } from "@/lib/deployment";
import { shortAddr } from "@/lib/format";
import { askSignIn } from "@/lib/look";
import { LOOP_HELPER } from "@/lib/loopKeep";
import { onThisComputer, saveDraft, usePrivate } from "@/lib/private";
import { type Built, type HalfFund, inARow, privateLeft, privateSteps, RULES } from "@/lib/publishing";
import { HELPER } from "@/lib/ranges";
import { cleanSide, type PrivateSide, PUBLISHED } from "@/lib/sealed";
import { useMounted } from "@/lib/useMounted";
import { useTx, type Step } from "@/lib/useTx";
import { ALL_OPEN } from "@/lib/vaults";
import { CHAIN } from "@/lib/wagmi";
import { CopyButton } from "../CopyButton";
import { BothSetup } from "./BothSetup";
import { HelperSetup } from "./HelperSetup";
import { PrivateVaultSetup } from "./PrivateVaultSetup";
import { SecondSetup } from "./SecondSetup";
import { FixedSetup } from "./FixedSetup";
import { VaultSetup } from "./VaultSetup";
import { OwnFunds } from "./OwnFunds";
import { Icon } from "../icons";
import { TxNote } from "../TxNote";
import { Kv, Msg } from "../ui";

/** What we have so far, so a closed tab doesn't mean starting again. */
type Half = { chainId: number; by: Address; block: number; money?: Address; memory?: Address; funds: Record<string, HalfFund> };
const SLOT = "bulan.setup.v2";
/** One fund is enough to switch the private side on. The others can follow any time. */
const START = deployment.funds.find((f) => f.key === "money-market")?.key ?? deployment.funds[0].key;
/** The funds whose private orders aren't out yet, and whether everything else we wrote already is. */
const OTHERS = deployment.funds.filter((f) => !PUBLISHED?.funds[f.key]), REST_OUT = !!PUBLISHED?.vault && !!PUBLISHED.memory && !!PUBLISHED.usdc?.desk && !!PUBLISHED.book && !!PUBLISHED.papers && !!PUBLISHED.moon && !!BOTH && !!HELPER && !!LOOP_HELPER && ALL_OPEN;
/** What's already in the code comes first, so another browser never publishes a second sealed USDT. */
function read(by: Address): Half {
  const live = Object.fromEntries(Object.entries(PUBLISHED?.funds ?? {}).map(([k, f]) => [k, { ...f, router: fundByKey(k)!.router, linked: true }]));
  const start: Half = { chainId: deployment.chainId, by, block: PUBLISHED?.block ?? 0, money: PUBLISHED?.money, memory: PUBLISHED?.memory, funds: live };
  try {
    const h = JSON.parse(localStorage.getItem(SLOT) ?? "null") as Half | null;
    if (h && h.chainId === start.chainId && h.by === by && (!start.money || h.money?.toLowerCase() === start.money.toLowerCase())) {
      // Private contracts belong to one router. If the funds were published again since, the old ones are no use to the new.
      const still = Object.fromEntries(Object.entries(h.funds).filter(([k, f]) => !f.router || f.router === fundByKey(k)?.router));
      return { ...h, ...(PUBLISHED && { block: start.block, memory: start.memory }), funds: { ...still, ...live } };
    }
  } catch { /* start again */ }
  return start;
}

/** For the owner, on their own computer: put the private contracts on testnet from their own wallet. We never see a key. */
export function SetupScreen() {
  const { address } = useAccount(), reads = usePublicClient({ chainId: CHAIN.id }), mounted = useMounted(), tx = useTx(), now = usePrivate();
  const [half, setHalf] = useState<Half | null>(null), [pick, setPick] = useState<string[]>(!PUBLISHED ? [START] : REST_OUT ? OTHERS.map((f) => f.key) : []), [waiting, setWaiting] = useState(false);
  useEffect(() => { if (address) setHalf(read(address)); }, [address]);
  if (!mounted) return null;
  if (!onThisComputer()) return <div className="panel gap s"><h2>This page works on your own computer only</h2><p>It’s for the person who publishes the contracts.</p><Link className="btn" href="/app">Back to Home</Link></div>;
  if (!address) return <div className="panel gap s"><h2>Sign in first</h2><p>What you publish belongs to the wallet you sign in with.</p><button type="button" className="btn" onClick={askSignIn}><Icon name="Wallet" />Sign in</button></div>;
  if (!half) return null;

  const save = (h: Half) => { try { localStorage.setItem(SLOT, JSON.stringify(h)); } catch { /* no storage */ } setHalf({ ...h, funds: { ...h.funds } }); };
  const done = (k: string) => !!half.funds[k]?.linked;
  /** Works from the first contract on: sealed USDT and certificates don't need a fund. */
  const sideOf = (h: Half): PrivateSide | null => cleanSide({ chainId: h.chainId, block: h.block, money: h.money, memory: h.memory, funds: Object.fromEntries(Object.entries(h.funds).filter(([, f]) => f.linked).map(([k, f]) => [k, { units: f.units, buy: f.buy, exit: f.exit }])) });
  // The vaults' private sides, the auditors' book, the papers and full-moon savings have cards of their own below. Copying these lines must never drop them.
  const own = sideOf(half), side = own && now ? { ...own, ...(now.vault && { vault: now.vault }), ...(now.usdc && { usdc: now.usdc }), ...(now.book && { book: now.book }), ...(now.papers && { papers: now.papers }), ...(now.moon && { moon: now.moon, family: now.family }), ...(now.earlier && { earlier: now.earlier }) } : own;
  const left = pick.filter((k) => !done(k)), begun = left.some((k) => half.funds[k]?.units), count = (half.money ? 0 : 1) + (half.memory ? 0 : 1) + left.reduce((n, k) => n + privateLeft(half.funds[k]), 0);

  const go = async () => {
    const built = (await import("@/config/private-contracts.json")).default as unknown as Built;
    const h: Half = { ...half, funds: structuredClone(half.funds) };
    const row = inARow((r) => { if (!h.block) h.block = Number(r.blockNumber); save(h); const next = sideOf(h); if (next) saveDraft(next); });
    const steps: Step[] = [];
    if (!h.money) steps.push(row.publish("Sealed USDT", () => ({ ...built.SealedUSDT, args: [deployment.stable] }), (a) => { h.money = a; }));
    if (!h.memory) steps.push(row.publish("Assistant’s memory", () => ({ ...built.MemoryBook, args: [] }), (a) => { h.memory = a; }));
    for (const k of left) { const f = fundByKey(k)!; steps.push(...privateSteps(row, built, address, () => h.money!, { name: f.name, symbol: f.symbol, router: () => f.router }, (h.funds[k] ??= {}))); }
    const last = await tx.runAll(steps, { title: "Publish the private contracts", done: "They’re on testnet. Private screens work in this browser now." });
    row.settle(last);
    // A step can land after the wallet is closed, so check the chain before anyone presses again.
    if (!last) await reads?.getBlockNumber().catch(() => null);
  };
  const text = side ? JSON.stringify(side, null, 2) : "";
  return (
    <div className="gap">
      {/* What still has to be published comes first, so nobody has to look for it. Once it’s all out, it goes back to its place. */}
      <FixedSetup />
      {!REST_OUT && <SecondSetup />}
      <OwnFunds onWaiting={setWaiting} />
      {/* Private contracts belong to one set of funds. Between publishing a new set and using it, adding to the old one would be a waste. */}
      {waiting ? <Msg icon={<Icon name="Seal" />}>Private orders for the other funds come back here once your addresses are in the code.</Msg> : <>{PUBLISHED && <Msg icon={<Icon name="Seal" />}>{!OTHERS.length ? (REST_OUT ? "Everything we wrote is on testnet and in the code. There’s nothing left to publish." : "Every fund’s private contracts are in the code already. What still waits is at the top.") : REST_OUT ? `One thing is left to publish: private orders for ${OTHERS.map((f) => `the ${f.name}`).join(" and ")}. It takes ${OTHERS.length * 4} confirmations and about 0.0${OTHERS.length} test BNB. Everything else we wrote is on testnet already.` : `Sealed USDT is live${Object.keys(PUBLISHED.funds).length ? `, with ${Object.keys(PUBLISHED.funds).map((k) => fundByKey(k)!.name).join(" and ")}` : ""}. You can add the other funds here any time, with 4 confirmations each.`}</Msg>}
      <div className="g2">
        <section className="panel gap s">
          <h2>Publish from your own wallet</h2>
          <p>{!count ? "Nothing is waiting. Pick another fund to add it." : begun ? "It carries on from where you stopped." : `${!half.money && left.length === 1 ? "Start with one fund: " : ""}${count} confirmations in MetaMask, about ${Math.max(1, Math.ceil(count / 3))} minutes. Keep pressing Confirm until it says Done.`} You sign everything yourself, and it only costs free test BNB.</p>
          <div className="field"><span id="sfunds">Funds</span><div className="chips" role="group" aria-labelledby="sfunds">{deployment.funds.map((f) => <button key={f.key} type="button" disabled={done(f.key) || tx.busy} aria-pressed={done(f.key) || pick.includes(f.key)} onClick={() => setPick((p) => (p.includes(f.key) ? p.filter((x) => x !== f.key) : [...p, f.key]))}>{f.name}</button>)}</div></div>
          <Kv rows={[["Wallet", shortAddr(address)], ["Confirmations left", String(count)], ["Wallets needed per batch", String(RULES.minOrders)], ["A batch stays open", `${RULES.window / 60} minutes`], ["Smallest order", "1 USDT or 1 unit"], ["Keeps each fund’s register", "This wallet, for the demo"]]} />
          <Msg kind="warn">These rules can’t be changed after publishing. This wallet will be able to read every sealed balance of fund units, because a fund must know its holders. It can’t read sealed USDT, and it can’t move anything.</Msg>
          <button type="button" className="btn full" disabled={count === 0 || tx.busy} onClick={() => void go()}>{tx.busy ? "Working…" : count ? (begun || (half.money && !PUBLISHED) ? "Carry on" : "Publish") : "All published"}</button>
          <TxNote state={tx.state} />
        </section>
        <section className="panel gap s">
          <h2>{side && !PUBLISHED ? "Ready to use" : side ? "In the code" : "What happens next"}</h2>
          {side ? (
            <>
              <p>{PUBLISHED ? "These are live for everyone. After adding a fund, copy the addresses again into " : "Private screens work in this browser now. To switch them on for everyone, these addresses go into "}<code>web/src/config/private.bscTestnet.json</code>.</p>
              <pre className="code">{text}</pre>
              <div className="btns"><CopyButton text={text} label="Copy the addresses" /><Link className="btn line sm" href="/app/sealed">Seal some USDT</Link></div>
            </>
          ) : <ol className="does"><li><b>Sign each transaction</b><p>If you stop halfway, come back and press the button again. It carries on from where you were.</p></li><li><b>Try it here first</b><p>Sealed money and certificates open in this browser after the first one. Private orders open as each fund is done.</p></li><li><b>Copy the addresses</b><p>One small change to the code turns them on for everyone.</p></li></ol>}
        </section>
      </div></>}
      <PrivateVaultSetup />
      {REST_OUT && <SecondSetup />}
      <BothSetup />
      <VaultSetup />
      <HelperSetup />
    </div>
  );
}
