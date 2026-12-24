"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Abi, Address, Hex, TransactionReceipt } from "viem";
import { useAccount, usePublicClient } from "wagmi";
import { deployment, fundByKey } from "@/lib/deployment";
import { shortAddr } from "@/lib/format";
import { onThisComputer, saveDraft } from "@/lib/private";
import { cleanSide, type PrivateFund, type PrivateSide, PUBLISHED } from "@/lib/sealed";
import { useMounted } from "@/lib/useMounted";
import { useTx, type Step } from "@/lib/useTx";
import { CHAIN } from "@/lib/wagmi";
import { CopyButton } from "../CopyButton";
import { HelperSetup } from "./HelperSetup";
import { Icon } from "../icons";
import { TxNote } from "../TxNote";
import { Kv, Msg } from "../ui";

/** The rules every private desk is born with. Nobody can change them later. */
export const RULES = { window: 300, patience: 86_400, minOrders: 3, minOrder: 1_000_000n } as const;
type Built = Record<"SealedUSDT" | "MemoryBook" | "SealedUnits" | "BuyDesk" | "ExitDesk", { abi: Abi; bytecode: Hex }>;
/** What we have so far, so a closed tab doesn't mean starting again. `linked` is the last step of each fund. */
type Half = { chainId: number; by: Address; block: number; money?: Address; memory?: Address; funds: Record<string, Partial<PrivateFund> & { linked?: boolean }> };
const SLOT = "bulan.setup.v1";
/** One fund is enough to switch the private side on. The others can follow any time. */
const START = deployment.funds.find((f) => f.key === "money-market")?.key ?? deployment.funds[0].key;
/** What's already in the code comes first, so another browser never publishes a second sealed USDT. */
function read(by: Address): Half {
  const live = Object.fromEntries(Object.entries(PUBLISHED?.funds ?? {}).map(([k, f]) => [k, { ...f, linked: true }]));
  const start: Half = { chainId: deployment.chainId, by, block: PUBLISHED?.block ?? 0, money: PUBLISHED?.money, memory: PUBLISHED?.memory, funds: live };
  try {
    const h = JSON.parse(localStorage.getItem(SLOT) ?? "null") as Half | null;
    if (h && h.chainId === start.chainId && h.by === by && (!start.money || h.money?.toLowerCase() === start.money.toLowerCase())) return { ...h, ...(PUBLISHED && { block: start.block, memory: start.memory }), funds: { ...h.funds, ...live } };
  } catch { /* start again */ }
  return start;
}

/** For the owner, on their own computer: put the private contracts on testnet from their own wallet. We never see a key. */
export function SetupScreen() {
  const { address } = useAccount(), reads = usePublicClient({ chainId: CHAIN.id }), mounted = useMounted(), tx = useTx();
  const [half, setHalf] = useState<Half | null>(null), [pick, setPick] = useState<string[]>(PUBLISHED ? [] : [START]);
  useEffect(() => { if (address) setHalf(read(address)); }, [address]);
  if (!mounted) return null;
  if (!onThisComputer()) return <div className="panel gap s"><h2>This page works on your own computer only</h2><p>It’s for the person who publishes the contracts.</p><Link className="btn" href="/app">Back to your portfolio</Link></div>;
  if (!address || !half) return null;

  const save = (h: Half) => { try { localStorage.setItem(SLOT, JSON.stringify(h)); } catch { /* no storage */ } setHalf({ ...h, funds: { ...h.funds } }); };
  const done = (k: string) => !!half.funds[k]?.linked;
  /** Works from the first contract on: sealed USDT and certificates don't need a fund. */
  const sideOf = (h: Half): PrivateSide | null => cleanSide({ chainId: h.chainId, block: h.block, money: h.money, memory: h.memory, funds: Object.fromEntries(Object.entries(h.funds).filter(([, f]) => f.linked).map(([k, f]) => [k, { units: f.units, buy: f.buy, exit: f.exit }])) });
  const side = sideOf(half);
  const left = pick.filter((k) => !done(k)), count = (half.money ? 0 : 1) + (half.memory ? 0 : 1) + left.reduce((n, k) => n + 4 - [half.funds[k]?.units, half.funds[k]?.buy, half.funds[k]?.exit].filter(Boolean).length, 0);

  const go = async () => {
    const built = (await import("@/config/private-contracts.json")).default as unknown as Built;
    const h: Half = { ...half, funds: structuredClone(half.funds) };
    let keep: ((r: TransactionReceipt) => void) | null = null;
    /** Note what the last step made before starting the next one. */
    const settle = (last: TransactionReceipt | null) => { if (last && keep) { keep(last); keep = null; if (!h.block) h.block = Number(last.blockNumber); save(h); const next = sideOf(h); if (next) saveDraft(next); } };
    const made = (r: TransactionReceipt) => { if (!r.contractAddress) throw new Error("BNB Chain didn’t return an address for the contract."); return r.contractAddress; };
    const publish = (label: string, name: keyof Built, args: () => readonly unknown[], set: (a: Address) => void): Step => ({
      label, note: "Publishes one contract. It costs a little test BNB.", wait: "",
      call: async (last) => { settle(last); keep = (r) => set(made(r)); return { ...built[name], args: args() }; },
    });
    const steps: Step[] = [];
    if (!h.money) steps.push(publish("Sealed USDT", "SealedUSDT", () => [deployment.stable], (a) => { h.money = a; }));
    if (!h.memory) steps.push(publish("Assistant’s memory", "MemoryBook", () => [], (a) => { h.memory = a; }));
    for (const k of left) {
      const f = fundByKey(k)!, mine = (h.funds[k] ??= {}), rules = [RULES.window, RULES.patience, RULES.minOrders, RULES.minOrder];
      if (!mine.units) steps.push(publish(`Sealed units, ${f.name}`, "SealedUnits", () => [`Sealed ${f.name}`, `s${f.symbol}`, f.router, address], (a) => { mine.units = a; }));
      if (!mine.buy) steps.push(publish(`Buying desk, ${f.name}`, "BuyDesk", () => [h.money, mine.units, f.router, ...rules], (a) => { mine.buy = a; }));
      if (!mine.exit) steps.push(publish(`Withdrawal desk, ${f.name}`, "ExitDesk", () => [mine.units, h.money, f.router, ...rules], (a) => { mine.exit = a; }));
      steps.push({ label: `Join them up, ${f.name}`, note: "Tells the units which desk may hand them back. Works once.", wait: "", call: async (last) => { settle(last); keep = () => { mine.linked = true; }; return { address: mine.units!, abi: built.SealedUnits.abi, functionName: "setExitDesk", args: [mine.exit!] }; } });
    }
    const last = await tx.runAll(steps, { title: "Publish the private contracts", done: "They’re on testnet. Private screens work in this browser now." });
    settle(last);
    // A step can land after the wallet is closed, so check the chain before anyone presses again.
    if (!last) await reads?.getBlockNumber().catch(() => null);
  };
  const text = side ? JSON.stringify(side, null, 2) : "";
  return (
    <div className="gap">
      {PUBLISHED && <Msg icon={<Icon name="Seal" />}>{deployment.funds.every((f) => PUBLISHED!.funds[f.key]) ? "Every private contract is already in the code. You don’t need this page." : `Sealed USDT is live${Object.keys(PUBLISHED.funds).length ? `, with ${Object.keys(PUBLISHED.funds).map((k) => fundByKey(k)!.name).join(" and ")}` : ""}. You can add the other funds here any time, with 4 confirmations each.`}</Msg>}
      <div className="g2">
        <section className="panel gap s">
          <h2>Publish from your own wallet</h2>
          <p>{!count ? "Nothing is waiting. Pick another fund to add it." : !half.money ? `${left.length === 1 ? "Start with one fund: " : ""}${count} confirmations in MetaMask, about ${Math.max(1, Math.ceil(count / 3))} minutes. Keep pressing Confirm until it says Done.` : "It carries on from where you stopped."} You sign everything yourself, and it only costs free test BNB.</p>
          <div className="field"><span id="sfunds">Funds</span><div className="chips" role="group" aria-labelledby="sfunds">{deployment.funds.map((f) => <button key={f.key} type="button" disabled={done(f.key) || tx.busy} aria-pressed={done(f.key) || pick.includes(f.key)} onClick={() => setPick((p) => (p.includes(f.key) ? p.filter((x) => x !== f.key) : [...p, f.key]))}>{f.name}</button>)}</div></div>
          <Kv rows={[["Wallet", shortAddr(address)], ["Confirmations left", String(count)], ["People needed per batch", String(RULES.minOrders)], ["A batch stays open", `${RULES.window / 60} minutes`], ["Smallest order", "1 USDT or 1 unit"], ["Keeps each fund’s register", "This wallet, for the demo"]]} />
          <Msg kind="warn">These rules can’t be changed after publishing. This wallet will be able to read every sealed balance of fund units, because a fund must know its holders. It can’t read sealed USDT, and it can’t move anything.</Msg>
          <button type="button" className="btn full" disabled={count === 0 || tx.busy} onClick={() => void go()}>{tx.busy ? "Working…" : count ? (half.money ? "Carry on" : "Publish") : "All published"}</button>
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
      </div>
      <HelperSetup />
    </div>
  );
}
