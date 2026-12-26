"use client";
import Link from "next/link";
import { useState } from "react";
import { createPortal } from "react-dom";
import { type Hex, zeroHash } from "viem";
import { useAccount, usePublicClient } from "wagmi";
import { sendFill } from "@/lib/fill";
import { parseAmount } from "@/lib/format";
import { openAndPay, payTheRest } from "@/lib/handout";
import { usePress } from "@/lib/look";
import { type PrivateAt, SEALED_DECIMALS, sealedAbi, sharesAt, usdtAt, vaultDeskAbi } from "@/lib/sealed";
import { useHandout } from "@/lib/useHandout";
import { useMine, useOpened, useSealed } from "@/lib/useSealed";
import { type Call, type Say, useTx, type Step } from "@/lib/useTx";
import { useVaultDesk, type VaultBatch } from "@/lib/useVaultDesk";
import { CHAIN } from "@/lib/wagmi";
import { doneByHand } from "@/lib/watch";
import { Icon } from "../icons";
import { TxNote } from "../TxNote";
import { AmountField, Kv, Mine, Msg, Skel } from "../ui";
import { Figure, money, OpenBar, plainMoney, Rest, span, useNow } from "./parts";

const wallets = (n: number) => `${n} wallet${n === 1 ? "" : "s"}`;
/** With people on both sides it's what's left after they paid each other. With one side it's simply their sum. */
export const whatOpens = (b: Pick<VaultBatch, "goingIn" | "goingOut">) => (b.goingIn && b.goingOut ? "difference" : "total");
/** What the public learned from a finished batch, in one sentence. */
export const whatOpened = (b: VaultBatch, coin = "USDT") => `Only the ${whatOpens(b)} opened: ${b.movedOut > 0n ? `${money(b.movedOut)} shares came out` : `${money(b.movedIn)} ${coin} went in`}, from ${wallets(b.wallets)}.`;

/**
 * Into the vault, or out of it, without showing how much. People going both ways share a batch and pay each other inside it, still sealed.
 * Only what's left over opens, and only that touches the vault. `slot` is where the batches go.
 */
export function PrivateVault({ at, way, slot, start = "", onChange }: { /** Which vault. */ at: PrivateAt; way: "in" | "out"; slot: HTMLElement | null; /** An amount the assistant filled in. */ start?: string; onChange?: () => Promise<unknown> }) {
  const { desk, id: coin } = at, { address } = useAccount(), s = useSealed(desk), tx = useTx(), now = useNow(), opened = useOpened(), reads = usePublicClient({ chainId: CHAIN.id }), press = usePress();
  const d = useVaultDesk(desk), [input, setInput] = useState(start), from = s.held.find((h) => h.id === (way === "in" ? at.from : at.to));
  const orders = useMine(desk, [d.now, ...d.past].flatMap((b) => (b?.isIn ? [b.mine.money, b.mine.shares] : [])));
  const b = d.now, need = d.minOrders ?? 3, full = !!b && b.wallets >= need, over = !!b && b.closesAt > 0 && now >= b.closesAt, blocked = d.past[0]?.state === "closing";
  // The last finished one shows for everybody. It proves the point: one figure opened, and no order ever did.
  const last = d.past.find((x) => x.state === "done"), next = d.past.find((x) => x.state === "closing") ?? (full && over ? b : undefined);
  // Whoever opens a batch hands everyone their part at the same time, so nobody has to come back.
  const crowd = useHandout("vault", desk, next, !!next), rest = useHandout("vault", desk, last, !!last);
  if (!from) return null;

  const amount = parseAmount(input, SEALED_DECIMALS), have = from.value, unit = from.unit;
  const about = amount && d.price ? (way === "in" ? sharesAt(amount, d.price) : usdtAt(amount, d.price)) : undefined;
  const small = !!amount && d.minOrder !== undefined && amount < d.minOrder;
  const problem = !amount ? null : small ? `The smallest order that counts is ${money(d.minOrder!)} ${unit}.` : have !== undefined && amount > have ? `You have ${money(have)} ${unit} sealed.` : null;
  const again = async () => { await Promise.all([d.refetch(), s.refetch(), rest.refetch(), onChange?.()]); };
  /** Everything done at the desk goes through here, so the bell stays quiet about what they just did themselves. */
  const run = (steps: Step[], words: Say) => doneByHand(async () => { const ok = await tx.runAll(steps, words); await again(); return ok; });
  const send = async () => {
    if (!amount || problem || have === undefined) return;
    if (await tx.runAll([{ label: "Send your sealed order", note: "Everyone can see that you took part, and which way. Nobody can see how much.", call: async () => ({ address: from.token, abi: sealedAbi, functionName: "confidentialTransferAndCall", args: [desk, ...(await s.zama.seal(from.token, amount)), "0x"] }) }],
      { title: way === "in" ? `Put ${coin} in the ${at.name} in private` : `Take ${coin} out of the ${at.name} in private`, done: `Your sealed order is in. Anyone can close the batch once ${need} wallets are in and ${Math.round(Number(d.window ?? 300n) / 60)} minutes have passed.` })) setInput("");
    await again();
  };
  const openStep = (b: Pick<VaultBatch, "id" | "goingIn" | "goingOut">): Step => ({
    label: crowd.people?.length ? `Open the ${whatOpens(b)}, and hand everyone their part` : `Open the ${whatOpens(b)}`,
    note: `One figure for the whole batch. Zama signs a proof, and the contract checks it.${crowd.people?.length ? " Then each wallet gets its own part, still sealed." : ""}`, wait: `Zama is opening the ${whatOpens(b)}, and nothing else. This takes up to a minute.`,
    ...openAndPay(reads!, address!, { kind: "vault", desk, id: b.id }, crowd.people, async () => {
      const sealed = await reads!.readContract({ address: desk, abi: vaultDeskAbi, functionName: "toOpen", args: [b.id] });
      const [came, went] = await Promise.all(sealed.map(async (h): Promise<{ value: bigint; proof: Hex }> => (h === zeroHash ? { value: 0n, proof: "0x" } : s.zama.total(h))));
      return { call: { address: desk, abi: vaultDeskAbi, functionName: "finish", args: [b.id, came.value, came.proof, went.value, went.proof] } as unknown as Call };
    }),
  });
  const close = (b: VaultBatch) => run([{ label: "Close the batch", note: "Adds up both sides while they’re still sealed.", call: { address: desk, abi: vaultDeskAbi, functionName: "close" } }, openStep(b)], { title: `Close batch ${b.id}`, done: "Done. Everyone can collect their part." });
  const finish = (b: VaultBatch) => run([openStep(b)], { title: `Open the ${whatOpens(b)} of batch ${b.id}`, done: "Done. Look below for your part." });
  const collect = async (b: VaultBatch) => { if (address) await run([{ label: b.state === "off" ? "Take your money back" : "Collect your part", call: { address: desk, abi: vaultDeskAbi, functionName: "claim", args: [b.id, address] } as unknown as Call }], { done: b.state === "off" ? "It’s back in your sealed balance." : "Collected. It’s in your sealed balance." }); };
  const handRest = (b: VaultBatch) => run([{ label: "Hand everyone their part", note: "Each wallet gets what its own order bought, still sealed. Nobody else can be paid.", wait: "Looking up who’s still waiting.", ...payTheRest(reads!, { kind: "vault", desk, id: b.id }, rest.people ?? []) }], { title: `Hand out batch ${b.id}` });
  const back = () => run([{ label: "Take your order back", call: { address: desk, abi: vaultDeskAbi, functionName: "takeBack" } as unknown as Call }], { done: "It’s back in your sealed balance." });

  const seen = (h?: Hex) => (h ? (opened[h] as bigint | undefined) : undefined);
  const mine = (b: VaultBatch): ([string, React.ReactNode] | null)[] => [
    b.mine.money ? ["Your order, going in", <Figure key="i" value={seen(b.mine.money)} unit={coin} w={80} />] : null,
    b.mine.shares ? ["Your order, coming out", <Figure key="o" value={seen(b.mine.shares)} unit="shares" w={80} />] : null,
  ];
  const due = (b: VaultBatch): ([string, React.ReactNode] | null)[] => {
    const paid = seen(b.mine.money), shares = seen(b.mine.shares);
    return [
      b.mine.money ? ["You get", <Figure key="s" value={paid === undefined ? undefined : sharesAt(paid, b.inPrice)} unit="shares" w={80} />] : null,
      b.mine.shares ? [b.mine.money ? "And" : "You get", <Figure key="u" value={shares === undefined ? undefined : usdtAt(shares, b.outPrice)} unit={coin} w={80} />] : null,
    ];
  };
  const show = d.past.filter((x) => x.isIn || x.state === "closing" || x === last).slice(0, 4);
  const batches = (
    <>
      <section className="batch" aria-label="This batch">
        {!b ? <Skel w={200} /> : (
          <>
            <div className="batchhead"><b>Batch {String(b.id)}</b><span>{b.wallets === 0 ? "Nobody in yet" : over ? (full ? "Ready to close" : "Waiting for others") : `Closes in ${span(b.closesAt - now)}`}</span></div>
            <div className="crowd" role="img" aria-label={`${wallets(b.wallets)} in, ${need} needed`}>{Array.from({ length: Math.max(need, Math.min(b.wallets, 12)) }, (_, i) => <i key={i} className={i < b.wallets ? "in" : ""} />)}</div>
            <p className="note">{full ? `${b.wallets} wallets are in. Only their ${whatOpens(b)} will open.` : `Needs ${need} wallets, so no single order can be guessed. ${b.wallets ? `${need - b.wallets} more to go.` : ""}`}</p>
            {b.wallets > 0 && <Kv rows={[["Going in", wallets(b.goingIn)], ["Coming out", wallets(b.goingOut)], ...mine(b)]} />}
            {b.isIn && orders.shut && <button type="button" className="btn line sm" disabled={s.zama.busy} onClick={orders.show}><Icon name="Eye" />Open my order</button>}
            {(b.isIn || (over && full)) && <div className="btns">
              {over && full && <button type="button" className="btn sm" disabled={tx.busy || blocked} onClick={() => void close(b)}>Close it and open the {whatOpens(b)}</button>}
              {b.isIn && <button type="button" className="btn line sm" disabled={tx.busy} onClick={() => void back()}>Take my order back</button>}
            </div>}
            {over && full && blocked && <p className="note">Batch {String(b.id - 1n)} has to finish first.</p>}
          </>
        )}
      </section>
      {show.map((x) => {
        const late = x.state === "closing" && d.patience !== undefined && now > x.closedAt + Number(d.patience);
        return (
          <section className="batch" key={String(x.id)} aria-label={`Batch ${x.id}`}>
            <div className="batchhead"><b>Batch {String(x.id)}</b><span>{x.state === "done" ? (x.isIn ? "Ready to collect" : "Finished") : x.state === "off" ? "Called off" : "Not open yet"}</span></div>
            <p className="note">{x.state === "done" ? `${whatOpened(x, coin)}${x.isIn ? "" : " No single order ever opened."}`
              : x.state === "off" ? (x.movedIn || x.movedOut ? "The vault didn’t accept it, so everyone gets their own money back." : "Nothing opened. Too few orders were real, or both sides matched exactly. Everyone gets their own money back.")
              : late ? "It has waited a day. Opening it now finishes it, or gives everyone their money back." : `Both sides are added up. Anyone can open the ${whatOpens(x)} now.`}</p>
            {x.isIn && <Kv rows={[...mine(x), ...(x.state === "done" ? due(x) : [])]} />}
            {(x.isIn || x.state === "closing") && <div className="btns">
              {x.state === "closing" ? <button type="button" className="btn sm" disabled={tx.busy} onClick={() => void finish(x)}>Open the {whatOpens(x)}</button>
                : x.state === "off" ? <button type="button" className="btn sm" disabled={tx.busy} onClick={() => void collect(x)}>Take my money back</button>
                : <button type="button" className="btn sm" disabled={tx.busy} onClick={() => void collect(x)}>{x.mine.money && x.mine.shares ? "Collect both" : `Collect my ${x.mine.money ? "shares" : coin}`}</button>}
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
      <AmountField id="vault-amt" label="Amount" unit={unit} value={input} disabled={tx.busy} onChange={(v) => { setInput(v); tx.reset(); }} onPart={have ? (p) => setInput(plainMoney((have * BigInt(p)) / 100n)) : undefined}
        hint={have === undefined ? "Open your sealed balance first, so you don’t send an order it can’t cover." : <Mine>Sealed: {money(have)} {unit}</Mine>} />
      <Kv rows={[["Shows in public", "That you took part, and which way"], ["Stays sealed", "Your amount, always"], ["You get, about", about !== undefined ? `${money(about)} ${way === "in" ? "shares" : coin}` : "—"], ["Fee", "None"]]} />
      {have === undefined && <OpenBar s={s} what="your sealed balance" />}
      {have === 0n && ((way === "in" ? b?.mine.money : b?.mine.shares)
        ? <Msg>All your sealed {way === "in" ? `${coin} is` : "shares are"} in this batch.</Msg>
        : way === "in" ? <Msg>You have no sealed {coin}. <Link href="/app/sealed" onClick={() => sendFill("/app/sealed", { act: "seal", coin: at.from })}>Seal some</Link> first. Do it early, and seal more than you’ll put in.</Msg>
        : <Msg>You have no sealed shares yet. Put some in with Private, or <Link href="/app/sealed" onClick={() => sendFill("/app/sealed", { act: "seal", coin: at.to })}>seal shares</Link> you already hold.</Msg>)}
      {problem && <Msg kind="err">{problem}</Msg>}
      <button type="button" className="btn full" data-guide="vault-go" {...press(!!amount && !problem && !!have && !tx.busy, send)}><Icon name="Seal" />{tx.busy ? "Working…" : way === "in" ? "Seal it and put it in" : "Seal it and take it out"}</button>
      <TxNote state={tx.state} />
      {slot && createPortal(batches, slot)}
    </>
  );
}
