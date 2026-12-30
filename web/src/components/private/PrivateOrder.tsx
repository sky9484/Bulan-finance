"use client";
import Link from "next/link";
import { useState } from "react";
import { createPortal } from "react-dom";
import { zeroHash, type Hex } from "viem";
import { useAccount, usePublicClient, useReadContract, useReadContracts } from "wagmi";
import { routerAbi } from "@/lib/abi";
import type { FundDeployment } from "@/lib/deployment";
import { parseAmount } from "@/lib/format";
import { openAndPay, payTheRest } from "@/lib/handout";
import { usePress } from "@/lib/look";
import { deskAbi, sealedAbi, SEALED_DECIMALS, toPlain, toSealed, reach } from "@/lib/sealed";
import { useDesk, type Batch } from "@/lib/useDesk";
import { useHandout } from "@/lib/useHandout";
import { useMine, useOpened, useSealed } from "@/lib/useSealed";
import { type Call, type Say, useTx, type Step } from "@/lib/useTx";
import { CHAIN } from "@/lib/wagmi";
import { doneByHand } from "@/lib/watch";
import { Icon } from "../icons";
import { TxNote } from "../TxNote";
import { AmountField, Kv, Mine, Msg, Skel } from "../ui";
import { Figure, money, OpenBar, plainMoney, Rest, SealFirst, sealSteps, span, useNow } from "./parts";

/** Seal an order, wait for a crowd, open one total, collect your share. Nobody learns what you put in. `slot` is where the batches go. */
export function PrivateOrder({ fund, side: way, slot, start = "", onChange }: { fund: FundDeployment; side: "buy" | "out"; slot: HTMLElement | null; /** An amount the assistant filled in. */ start?: string; /** The page has public numbers of its own, such as all units issued. */ onChange?: () => Promise<unknown> }) {
  const { address } = useAccount(), s = useSealed(), tx = useTx(), now = useNow(), opened = useOpened(), reads = usePublicClient({ chainId: CHAIN.id }), press = usePress();
  const contracts = s.side?.funds[fund.key], desk = way === "buy" ? contracts?.buy : contracts?.exit, d = useDesk(desk);
  const [input, setInput] = useState(start);
  const from = s.held.find((h) => h.id === (way === "buy" ? "usdt" : fund.key)), to = s.held.find((h) => h.id === (way === "buy" ? fund.key : "usdt"));
  const waitingFor = d.past.filter((b) => b.state === "closing");
  const orders = useReadContracts({ contracts: way === "out" ? waitingFor.map((b) => ({ address: desk, abi: deskAbi, functionName: "redemptionOf", args: [b.id] }) as const) : [], query: { enabled: way === "out" && waitingFor.length > 0, refetchInterval: 6_000 } });
  const asked = waitingFor.map((_, i) => orders.data?.[i]?.result as Hex | undefined);
  const paid = useReadContracts({ contracts: asked.map((id) => ({ address: fund.router, abi: routerAbi, functionName: "redemptions", args: [id ?? zeroHash] }) as const), query: { enabled: way === "out" && asked.some((x) => x && x !== zeroHash), refetchInterval: 6_000 } });
  const amount = parseAmount(input, SEALED_DECIMALS);
  // The desk buys through the same contract as everyone else, so the fee and the price are the ones it quotes.
  const quote = useReadContract({ address: fund.router, abi: routerAbi, functionName: "quote", args: [toPlain(amount ?? 0n)], query: { enabled: way === "buy" && !!amount } });
  useMine(desk, [d.now, ...d.past].map((x) => (x?.isIn ? x.mine : undefined)));
  const b = d.now, need = d.minOrders ?? 3, full = !!b && b.wallets >= need, over = !!b && b.closesAt > 0 && now >= b.closesAt, blocked = d.past[0]?.state === "closing";
  // The last finished one shows for everybody. It proves the point: one total opened, and no order ever did.
  const last = d.past.find((x) => x.state === "done" && x.total > 0n), next = waitingFor[0] ?? (full && over ? b : undefined);
  // Whoever opens a batch hands everyone their part at the same time, so nobody has to come back.
  const crowd = useHandout("fund", desk, next, !!next), rest = useHandout("fund", desk, last, !!last);
  if (!desk || !from || !to) return null;

  const { sealed: have, plain, all, short } = reach(from, amount), unit = from.unit, about = amount ? (quote.data as readonly bigint[] | undefined)?.[0] : undefined;
  const small = !!amount && d.minOrder !== undefined && amount < d.minOrder;
  const problem = !amount ? null : small ? `The smallest order that counts is ${money(d.minOrder!)} ${unit}.` : all !== undefined && amount > all ? `You have ${money(all)} ${unit}, sealed and plain together.` : null;
  const again = async () => { await Promise.all([d.refetch(), s.refetch(), rest.refetch(), onChange?.()]); };
  /** Everything done at the desk goes through here, so the bell stays quiet about what they just did themselves. */
  const run = (steps: Step[], words: Say) => doneByHand(async () => { const ok = await tx.runAll(steps, words); await again(); return ok; });
  const send = async () => {
    if (!amount || problem || have === undefined || !address) return;
    if (await tx.runAll([...(short > 0n ? sealSteps(from, short, address) : []), { label: "Send your sealed order", note: "Everyone can see that you took part. Nobody can see how much.", call: async () => ({ address: from.token, abi: sealedAbi, functionName: "confidentialTransferAndCall", args: [desk, ...(await s.zama.seal(from.token, amount)), "0x"] }) }],
      { title: way === "buy" ? `Buy ${fund.name} in private` : `Withdraw from ${fund.name} in private`, done: `Your sealed order is in. Anyone can close the batch once ${need} wallets are in and ${Math.round(Number(d.window ?? 300n) / 60)} minutes have passed.` })) setInput("");
    await again();
  };
  /** A withdrawal goes to the trustee first, so there's nothing to hand out until they've answered. `refused` means they said no, or never paid. */
  const openStep = (id: bigint, { label = "Open the total", answered = way === "buy", refused = false } = {}): Step => ({
    label: answered && crowd.people?.length ? `${label}, and hand everyone their part` : label,
    note: `Only the sum of all orders opens. Zama signs a proof, and the contract checks it.${answered && crowd.people?.length ? " Then each wallet gets its own part, still sealed." : ""}`, wait: "Zama is opening the total, and only the total. This takes up to a minute.",
    ...openAndPay(reads!, address!, { kind: "fund", desk, id }, answered ? crowd.people : null, async () => {
      const request = await reads!.readContract({ address: desk, abi: deskAbi, functionName: "unwrapRequestId", args: [id] });
      const handle = await reads!.readContract({ address: from.token, abi: sealedAbi, functionName: "unwrapAmount", args: [request] });
      const { value, proof } = await s.zama.total(handle);
      return { call: { address: desk, abi: deskAbi, functionName: "dispatchBatchCallback", args: [id, value, proof] } as unknown as Call, off: refused || value === 0n };
    }),
  });
  const close = (b: Batch) => run([{ label: "Close the batch", note: "Adds up every order while they’re still sealed.", call: { address: desk, abi: deskAbi, functionName: "dispatchBatch" } }, openStep(b.id)], { title: `Close batch ${b.id}`, done: way === "buy" ? "Bought as one order. Everyone can collect their units." : "The total went to the trustee. Everyone gets paid after that." });
  const finish = (b: Batch, end?: { refused: boolean }) => run([openStep(b.id, end && { label: "Finish the batch", answered: true, ...end })], { title: end ? "Finish the batch" : `Open the total of batch ${b.id}`, done: "Done. Look below for your share." });
  const handRest = (b: Batch) => run([{ label: "Hand everyone their part", note: "Each wallet gets what its own order bought, still sealed. Nobody else can be paid.", wait: "Looking up who’s still waiting.", ...payTheRest(reads!, { kind: "fund", desk, id: b.id }, rest.people ?? []) }], { title: `Hand out batch ${b.id}` });
  const collect = async (b: Batch) => { if (address) await run([{ label: `Collect your ${to.unit === "units" ? "units" : "USDT"}`, call: { address: desk, abi: deskAbi, functionName: "claim", args: [b.id, address] } as unknown as Call }], { done: "Collected. It’s in your sealed balance." }); };
  const back = (b: Batch) => run([{ label: "Take your order back", call: { address: desk, abi: deskAbi, functionName: "quit", args: [b.id] } as unknown as Call }], { done: "It’s back in your sealed balance." });

  const mineIn = (x: Batch) => <Figure value={x.mine ? (opened[x.mine] as bigint | undefined) : undefined} unit={unit} w={80} />;
  const show = d.past.filter((x) => x.isIn || x.state === "closing" || x === last).slice(0, 4);
  const batches = (
    <>
      <section className="batch" aria-label="This batch">
        {!b ? <Skel w={200} /> : (
          <>
            <div className="batchhead"><b>Batch {String(b.id)}</b><span>{b.wallets === 0 ? "Nobody in yet" : over ? (full ? "Ready to close" : "Waiting for others") : `Closes in ${span(b.closesAt - now)}`}</span></div>
            <div className="crowd" role="img" aria-label={`${b.wallets} wallets in, ${need} needed`}>{Array.from({ length: Math.max(need, Math.min(b.wallets, 12)) }, (_, i) => <i key={i} className={i < b.wallets ? "in" : ""} />)}</div>
            <p className="note">{full ? `${b.wallets} wallets are in. Only their total will open.` : `Needs ${need} wallets, so no single order can be guessed. ${b.wallets ? `${need - b.wallets} more to go.` : ""}`}</p>
            {b.isIn && <Kv rows={[["Your order", mineIn(b)]]} />}
            {(b.isIn || (over && full)) && <div className="btns">
              {over && full && <button type="button" className="btn sm" disabled={tx.busy || blocked} onClick={() => void close(b)}>Close it and open the total</button>}
              {b.isIn && <button type="button" className="btn line sm" disabled={tx.busy} onClick={() => void back(b)}>Take my order back</button>}
            </div>}
            {over && full && blocked && <p className="note">Batch {String(b.id - 1n)} has to finish first.</p>}
          </>
        )}
      </section>
      {show.map((x) => {
        const i = waitingFor.indexOf(x), order = i >= 0 ? asked[i] : undefined, sent = !!order && order !== zeroHash;
        const status = sent ? Number((paid.data?.[i]?.result as readonly unknown[] | undefined)?.[3] ?? 1) : 0;
        const late = d.patience !== undefined && now > x.closedAt + Number(d.patience);
        return (
          <section className="batch" key={String(x.id)} aria-label={`Batch ${x.id}`}>
            <div className="batchhead"><b>Batch {String(x.id)}</b><span>{x.state === "done" ? (x.isIn ? "Ready to collect" : "Finished") : x.state === "off" ? "Called off" : sent && status === 1 ? "The trustee pays next" : sent ? "The trustee answered" : "Total not open yet"}</span></div>
            <p className="note">{x.state === "done" ? `Total opened: ${money(x.total)} ${unit}, from ${x.wallets} wallets.${x.isIn ? "" : " No single order ever opened."}` : x.state === "off" ? "It didn’t go through, so everyone gets their own money back." : sent ? `Total asked for: ${money(x.total)} ${unit}. It finishes after the trustee pays${late ? ", or you can call it off now" : ""}.` : "All orders are added up. Anyone can open the total now."}</p>
            {x.isIn && <Kv rows={[["Your order", mineIn(x)]]} />}
            {(x.isIn || x.state !== "done") && <div className="btns">
              {x.state === "done" && x.isIn && <button type="button" className="btn sm" disabled={tx.busy} onClick={() => void collect(x)}>Collect my {to.unit === "units" ? "units" : "USDT"}</button>}
              {x.state === "off" && <button type="button" className="btn sm" disabled={tx.busy} onClick={() => void back(x)}>Take my money back</button>}
              {x.state === "closing" && !sent && <button type="button" className="btn sm" disabled={tx.busy} onClick={() => void finish(x)}>Open the total</button>}
              {x.state === "closing" && sent && (status !== 1 || late) && <button type="button" className="btn sm" disabled={tx.busy} onClick={() => void finish(x, { refused: status !== 2 })}>Finish the batch</button>}
            </div>}
            {x === last && <Rest owed={rest.owed} me={address} busy={tx.busy} pay={() => void handRest(x)} />}
          </section>
        );
      })}
    </>
  );
  return (
    <>
      {d.isError && <Msg kind="err">Couldn’t read the private desk from BNB Chain. We’ll keep trying.</Msg>}
      <AmountField id="priv-amt" label="Amount" unit={unit === "USDT" ? "USDT" : "units"} value={input} disabled={tx.busy} onChange={(v) => { setInput(v); tx.reset(); }} onPart={all ? (p) => setInput(plainMoney(((have || all) * BigInt(p)) / 100n)) : undefined}
        hint={have === undefined ? "Open your sealed balance first, so you don’t send an order it can’t cover." : <Mine>Sealed: {money(have)} {unit}{plain > 0n && <>. Plain: {money(plain)}</>}</Mine>} />
      <Kv rows={[["Shows in public", "That you took part"], ["Stays sealed", "Your amount, always"], way === "buy" ? ["You get, about", about !== undefined ? `${money(toSealed(about), 4)} units` : "—"] : ["Paid by", "The trustee, at the price that day"]]} />
      {have === undefined && <OpenBar s={s} what="your sealed balance" />}
      {short > 0n && !problem && <SealFirst short={short} unit={unit} />}
      {all === 0n && (b?.isIn
        ? <Msg>{way === "buy" ? "All your sealed USDT is" : "All your sealed units are"} in this batch.</Msg>
        : <Msg>{way === "buy" ? <>You have no USDT yet. <Link href="/app/money">Get free test coins</Link> first.</> : "You have no units of this fund yet."}</Msg>)}
      {problem && <Msg kind="err">{problem}</Msg>}
      <button type="button" className="btn full" {...press(!!amount && !problem && !!all && !tx.busy, send)}><Icon name="Seal" />{tx.busy ? "Working…" : way === "buy" ? "Seal and send the order" : "Seal and ask to withdraw"}</button>
      <TxNote state={tx.state} />
      {slot && createPortal(batches, slot)}
    </>
  );
}
