"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useAccount, usePublicClient } from "wagmi";
import { useFill } from "@/lib/fill";
import { fmtAmount, parseAmount } from "@/lib/format";
import { checkTo, isContract, mostOf, SENDABLE, SENDABLES, type Sendable, transferAbi } from "@/lib/sendOut";
import { useTx, type Step } from "@/lib/useTx";
import { CHAIN } from "@/lib/wagmi";
import { Icon } from "./icons";
import { TxNote } from "./TxNote";
import { AmountField, Choice, Mine, Msg, StatusTag } from "./ui";

const plain = (v: bigint, d: number) => fmtAmount(v, d, d).replace(/,/g, "").replace(/\.?0+$/, "");

/** From your own wallet to anywhere: an exchange, a friend, another wallet of yours. */
export function SendOut({ held, onDone }: { held: Partial<Record<Sendable, bigint>>; onDone: () => void }) {
  const { address } = useAccount(), client = usePublicClient({ chainId: CHAIN.id }), tx = useTx();
  const [coin, setCoin] = useState<Sendable>("tUSDT"), [text, setText] = useState(""), [who, setWho] = useState("");
  const { at, decimals } = SENDABLE[coin], have = held[coin], most = have === undefined ? undefined : mostOf(coin, have), amount = parseAmount(text, decimals);
  const show = (v: bigint) => fmtAmount(v, decimals, coin === "tBNB" ? 4 : 2), to = checkTo(who, address), okay = to && "to" in to ? to.to : null, bad = to && "problem" in to ? to.problem : null;
  // Asked only once the address is whole. An exchange's address can be a contract too, so this warns and doesn't forbid.
  const code = useQuery({ queryKey: ["code", okay], enabled: !!okay && !!client, staleTime: 60_000, queryFn: async () => isContract(await client!.getCode({ address: okay! })) });
  const short = amount && most !== undefined && amount > most ? (coin === "tBNB" ? `You can send ${show(most)} tBNB. A little stays for the network fee.` : `You have ${show(most)} ${coin}.`) : null;
  const edit = (f: () => void) => { f(); tx.reset(); };
  useFill("/app/add", (f) => { const c = SENDABLES.find((x) => x === f.coin); if (c) setCoin(c); setText(f.amount ?? ""); setWho(f.who ?? ""); tx.reset(); });

  const go = async () => {
    if (!amount || !okay) return;
    const label = `Send ${plain(amount, decimals)} ${coin}`;
    const step: Step = { label, note: `To ${okay}. This can’t be undone.`, wait: "", call: async () => (at ? { address: at, abi: transferAbi, functionName: "transfer", args: [okay, amount] } : { to: okay, value: amount }) };
    if (await tx.runAll([step], { title: label, done: "Sent. It’s in their wallet." })) { setText(""); setWho(""); }
    onDone();
  };
  return (
    <section className="panel sendout" data-form data-guide="send">
      <div><div className="sh"><h2>Send money out</h2><StatusTag s="Testnet" /></div><p>Straight from your wallet to an exchange, a friend, or another wallet of yours.</p></div>
      <div className="gap s">
      <Choice label="Coin" value={coin} onChange={(c) => edit(() => { setCoin(c); setText(""); })} options={SENDABLES.map((c) => [c, c] as const)} />
      <AmountField id="out-amt" label="Amount" unit={coin} value={text} onChange={(t) => edit(() => setText(t))} onMax={() => most !== undefined && edit(() => setText(plain(most, decimals)))} disabled={tx.busy} hint={have === undefined ? "Reading your balance…" : <Mine>In your wallet: {show(have)} {coin}</Mine>} />
      </div>
      <div className="gap s">
      <div className="field">
        <label htmlFor="out-to">Send to</label>
        <div className="inp t"><input id="out-to" autoComplete="off" spellCheck={false} placeholder="0x…" value={who} disabled={tx.busy} onChange={(e) => edit(() => setWho(e.target.value))} aria-invalid={!!bad} aria-describedby="out-to-hint" /></div>
        <p className={`note${bad ? " bad" : ""}`} id="out-to-hint">{bad ?? "A wallet on BNB testnet. Paste it, then check the first and last four."}</p>
      </div>
      {okay && code.data && <Msg kind="warn" icon={<Icon name="Warning" />}>This address is a contract, not a plain wallet. Send there only if its owner gave it to you for this coin.</Msg>}
      {short && <Msg kind="err">{short}</Msg>}
      <button type="button" className="btn full" disabled={!amount || !okay || !!short || most === undefined || tx.busy} onClick={go}><Icon name="Send" />{tx.busy ? "Working…" : "Send it"}</button>
      <TxNote state={tx.state} success="Sent. It’s in their wallet." />
      </div>
    </section>
  );
}
