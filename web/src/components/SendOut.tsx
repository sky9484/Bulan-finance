"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useAccount, usePublicClient } from "wagmi";
import { useFill } from "@/lib/fill";
import { fmtAmount, parseAmount } from "@/lib/format";
import { checkFriend, cleanName, noteSent, useBook } from "@/lib/book";
import { usePress } from "@/lib/look";
import { useSafety } from "@/lib/safety";
import { checkTo, isContract, mostOf, SENDABLE, SENDABLES, type Sendable, transferAbi } from "@/lib/sendOut";
import { useSwap } from "@/lib/useSwap";
import { useTx, type Step } from "@/lib/useTx";
import { useVenus } from "@/lib/useVenus";
import { CHAIN } from "@/lib/wagmi";
import { FullAddr } from "./FullAddr";
import { Icon } from "./icons";
import { useSaveFriend } from "./settings/AddressBook";
import { TxNote } from "./TxNote";
import { AmountField, Choice, Mine, Msg, StatusTag } from "./ui";

const plain = (v: bigint, d: number) => fmtAmount(v, d, d).replace(/,/g, "").replace(/\.?0+$/, "");

/** The other half of Money: from your own wallet to a friend, or to another wallet of yours. */
export function SendOut() {
  const s = useSwap(), v = useVenus(), of = s.data?.held, held: Partial<Record<Sendable, bigint>> = { tBNB: of?.tBNB, tUSDT: of?.tUSDT, USDC: of?.USDC, USDT: v.ready ? v.markets.USDT.wallet : undefined };
  const { address } = useAccount(), client = usePublicClient({ chainId: CHAIN.id }), tx = useTx(), press = usePress();
  const [coin, setCoin] = useState<Sendable>("tUSDT"), [text, setText] = useState(""), [who, setWho] = useState("");
  const { at, decimals } = SENDABLE[coin], have = held[coin], most = have === undefined ? undefined : mostOf(coin, have), amount = parseAmount(text, decimals);
  const show = (v: bigint) => fmtAmount(v, decimals, coin === "tBNB" ? 4 : 2), to = checkTo(who, address), okay = to && "to" in to ? to.to : null, bad = to && "problem" in to ? to.problem : null;
  const book = useBook(), rules = useSafety(), saveIt = useSaveFriend(), [name, setName] = useState(""), says = okay && address ? checkFriend(okay, address, book, rules) : null, friends = book.filter((f) => f.name);
  // Asked only once the address is whole. An exchange's address can be a contract too, so this warns and doesn't forbid.
  const code = useQuery({ queryKey: ["code", okay], enabled: !!okay && !!client, staleTime: 60_000, queryFn: async () => isContract(await client!.getCode({ address: okay! })) });
  const short = amount && most !== undefined && amount > most ? (coin === "tBNB" ? `You can send ${show(most)} tBNB. A little stays for the network fee.` : `You have ${show(most)} ${coin}.`) : null;
  const edit = (f: () => void) => { f(); tx.reset(); };
  useFill("/app/money/send", (f) => { const c = SENDABLES.find((x) => x === f.coin); if (c) setCoin(c); setText(f.amount ?? ""); setWho(f.who ?? ""); tx.reset(); });

  const go = async () => {
    if (!amount || !okay || says?.stop) return;
    const label = `Send ${plain(amount, decimals)} ${coin}`;
    const step: Step = { label, note: `To ${okay}. This can’t be undone.`, call: at ? { address: at, abi: transferAbi, functionName: "transfer", args: [okay, amount] } : { to: okay, value: amount } };
    if (await tx.runAll([step], { title: label, done: "Sent. It’s in their wallet." })) { if (address) noteSent(address, okay); setText(""); if (says?.friend) setWho(""); }
    void s.refetch(); void v.refetch();
  };
  return (
    <section className="panel sendout" data-form data-guide="send">
      <div><div className="sh"><h2>From your wallet to theirs</h2><StatusTag s="Testnet" /></div><p>It goes straight there. These are test coins, so an exchange won’t take them.</p></div>
      <div className="gap s">
      <Choice label="Coin" value={coin} onChange={(c) => edit(() => { setCoin(c); setText(""); })} options={SENDABLES.map((c) => [c, c] as const)} />
      <AmountField id="out-amt" label="Amount" unit={coin} value={text} onChange={(t) => edit(() => setText(t))} onPart={(p) => most !== undefined && edit(() => setText(plain((most * BigInt(p)) / 100n, decimals)))} disabled={tx.busy} hint={have === undefined ? "Reading your balance…" : <Mine>In your wallet: {show(have)} {coin}</Mine>} />
      </div>
      <div className="gap s">
      <div className="field">
        <label htmlFor="out-to">Send to</label>
        {friends.length > 0 && <div className="chips" role="group" aria-label="People you saved">{friends.slice(0, 6).map((f) => <button key={f.address} type="button" aria-pressed={who.trim().toLowerCase() === f.address.toLowerCase()} disabled={tx.busy} onClick={() => edit(() => setWho(f.address))}>{f.name}</button>)}</div>}
        <div className="inp t"><input id="out-to" autoComplete="off" spellCheck={false} placeholder="0x…" value={who} disabled={tx.busy} onChange={(e) => edit(() => setWho(e.target.value))} aria-invalid={!!bad} aria-describedby="out-to-hint" /></div>
        <p className={`note${bad ? " bad" : ""}`} id="out-to-hint">{bad ?? (says?.friend ? `This is ${says.friend.name}.` : "A wallet on BNB testnet. Paste it, then compare every group below.")}</p>
        {okay && <FullAddr a={okay} />}
      </div>
      {says?.stop && <Msg kind="err" icon={<Icon name="Shield" />}>{says.stop}</Msg>}
      {says?.note && !says.stop && <Msg icon={<Icon name="Shield" />}>{says.note}</Msg>}
      {okay && !says?.friend && !/^Stop/.test(says?.stop ?? "") && (
        <form className="saveit" onSubmit={(e) => { e.preventDefault(); const n = cleanName(name).trim(); if (n) void saveIt(okay, n).then((yes) => { if (yes) setName(""); }); }}>
          <div className="inp t"><input aria-label="A name for this address" autoComplete="off" placeholder="Give it a name" value={name} onChange={(e) => setName(cleanName(e.target.value))} /></div><button type="submit" className="btn line sm" disabled={!name.trim() || tx.busy}>Save this address</button>
        </form>
      )}
      {okay && code.data && <Msg kind="warn" icon={<Icon name="Warning" />}>This address is a contract, not a plain wallet. Send there only if its owner gave it to you for this coin.</Msg>}
      {short && <Msg kind="err">{short}</Msg>}
      <button type="button" className="btn full" {...press(!!amount && !!okay && !says?.stop && !short && most !== undefined && !tx.busy, go)}><Icon name="Send" />{tx.busy ? "Working…" : "Send it"}</button>
      <TxNote state={tx.state} success="Sent. It’s in their wallet." />
      </div>
    </section>
  );
}
