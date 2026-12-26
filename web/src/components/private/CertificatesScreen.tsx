"use client";
import Link from "next/link";
import { useState } from "react";
import { type Address, type Hex, zeroAddress } from "viem";
import { useAccount, useReadContracts } from "wagmi";
import { useFill } from "@/lib/fill";
import { parseAmount, shortAddr } from "@/lib/format";
import { usePress } from "@/lib/look";
import { SEALED_DECIMALS, sealedAbi } from "@/lib/sealed";
import { useOpened, useSealed, type Held } from "@/lib/useSealed";
import { useTx } from "@/lib/useTx";
import { Icon } from "../icons";
import { Seal } from "../landing/Pictures";
import { TxNote } from "../TxNote";
import { AmountField, Choice, Drawing, Kv, Msg } from "../ui";
import { Art } from "@/lib/art";
import { Figure, isPerson, money, PersonField } from "./parts";

type Cert = { id: bigint; book: Held; holder: Address; reader: Address; issuedAt: number; price: bigint; figure: Hex; answer: Hex };

function useCertificates(books: Held[]) {
  const { address } = useAccount(), me = address ?? zeroAddress;
  const ids = useReadContracts({ contracts: books.flatMap((b) => [{ address: b.token, abi: sealedAbi, functionName: "certificatesBy", args: [me] } as const, { address: b.token, abi: sealedAbi, functionName: "certificatesFor", args: [me] } as const]), query: { enabled: !!address && books.length > 0, refetchInterval: 15_000 } });
  const list = books.flatMap((b, i) => (["by", "for"] as const).flatMap((side, j) => ((ids.data?.[i * 2 + j]?.result as readonly bigint[] | undefined) ?? []).slice(0, 12).map((id) => ({ id, book: b, side }))));
  const all = useReadContracts({ contracts: list.map((c) => ({ address: c.book.token, abi: sealedAbi, functionName: "certificate", args: [c.id] }) as const), query: { enabled: list.length > 0, staleTime: Infinity } });
  const certs = list.flatMap((c, i) => {
    const r = all.data?.[i]?.result as unknown as { holder: Address; reader: Address; issuedAt: number; price: bigint; figure: Hex; answer: Hex } | undefined;
    return r ? [{ ...r, issuedAt: Number(r.issuedAt), id: c.id, book: c.book, side: c.side }] : [];
  }).sort((a, b) => b.issuedAt - a.issuedAt || Number(b.id - a.id));
  return { mine: certs.filter((c) => c.side === "by"), sent: certs.filter((c) => c.side === "for"), loading: ids.isLoading || (list.length > 0 && all.isLoading), isError: ids.isError, refetch: ids.refetch };
}

export function CertificatesScreen() {
  const { address } = useAccount(), s = useSealed(), tx = useTx(), press = usePress(), c = useCertificates(s.held);
  const [tab, setTab] = useState<"mine" | "sent">("mine"), [pick, setPick] = useState("usdt"), [input, setInput] = useState(""), [to, setTo] = useState("");
  useFill("/app/certificates", (f) => { if (f.coin) setPick(f.coin); setInput(f.amount ?? ""); setTo(f.who ?? ""); tx.reset(); });
  const h = s.held.find((x) => x.id === pick) ?? s.held[0];
  if (!h) return null;
  const figure = parseAmount(input, SEALED_DECIMALS), empty = !!h.handle && /^0x0+$/.test(h.handle);
  const issue = async () => {
    if (!figure || !isPerson(to, address)) return;
    const reader = to.trim() as Address;
    if (await tx.runAll([{ label: "Issue the certificate", note: `${shortAddr(reader)} gets a sealed yes or no. Never your balance.`, call: async () => ({ address: h.token, abi: sealedAbi, functionName: "issueCertificate", args: [reader, ...(await s.zama.seal(h.token, figure))] }) }], { title: `Prove you hold at least ${money(figure)} ${h.dollar}`, done: "Issued. Only the two of you can open it." })) { setInput(""); setTo(""); setTab("mine"); }
    void c.refetch();
  };
  const list = tab === "mine" ? c.mine : c.sent;
  return (
    <div className="gap">
      <div className="g2">
        <section className="panel gap s" data-form>
          <h2>Prove you hold enough</h2>
          {s.held.length > 1 && <div className="field"><span id="cbook">Count</span><div className="chips" role="group" aria-labelledby="cbook">{s.held.map((x) => <button key={x.id} type="button" aria-pressed={x.id === h.id} onClick={() => setPick(x.id)}>{x.unit === x.dollar ? x.name : x.name.replace("Sealed ", "")}</button>)}</div></div>}
          <AmountField id="cert-amt" label="I hold at least" unit={h.dollar} value={input} onChange={(v) => { setInput(v); tx.reset(); }} hint={h.unit === h.dollar ? `Checked against your sealed ${h.dollar}.` : h.unit === "shares" ? "Checked against your sealed shares, at what the vault pays for them now." : "Checked against your sealed units, at the fund’s price today."} />
          <PersonField id="cert-to" label="Who may read it" value={to} onChange={(v) => { setTo(v); tx.reset(); }} me={address} hint="A landlord, a lender or a partner. Only this wallet and you can open it." />
          {empty && <Msg kind="warn">You have nothing sealed here yet, so the answer would be no. <Link href="/app/sealed">Seal some first</Link></Msg>}
          {!empty && h.value !== undefined && figure && h.unit === h.dollar && figure > h.value && <Msg kind="warn">You hold less than this, so the answer will be no.</Msg>}
          <button type="button" className="btn full" {...press(!!figure && isPerson(to, address) && !tx.busy, issue)}><Icon name="Seal" />Issue the certificate</button>
          <TxNote state={tx.state} />
        </section>
        <section className="panel gap s">
          <h2>Who sees what</h2>
          <Drawing svg={Art.icon.prove()} className="certart" />
          <Kv rows={[["Your reader", "Yes or no, and the figure"], ["Everyone", "That you two share a certificate"], ["Nobody", "Your balance"]]} />
          <p className="note">It’s true at the moment you issue it. Your money can move after that, and once someone has read a certificate you can’t take it back.</p>
        </section>
      </div>
      <section className="gap s">
        <Choice label="Certificates" value={tab} options={[["mine", `You issued${c.mine.length ? ` (${c.mine.length})` : ""}`], ["sent", `Sent to you${c.sent.length ? ` (${c.sent.length})` : ""}`]] as const} onChange={setTab} />
        {c.isError && <Msg kind="err">Couldn’t read certificates from BNB Chain. We’ll keep trying.</Msg>}
        {!c.loading && !list.length && <div className="panel"><p>{tab === "mine" ? "You haven’t issued one yet." : "Nobody has sent you one yet."}</p></div>}
        <div className="certs">{list.map((x) => <OneCertificate key={`${x.book.id}-${x.id}`} c={x} s={s} mine={tab === "mine"} />)}</div>
      </section>
    </div>
  );
}

function OneCertificate({ c, s, mine }: { c: Cert; s: ReturnType<typeof useSealed>; mine: boolean }) {
  const opened = useOpened(), answer = opened[c.answer] as boolean | undefined, figure = opened[c.figure] as bigint | undefined;
  const [busy, setBusy] = useState(false);
  return (
    <article className="cert proof"><div className="in">
      <div className="proofhead"><div><p>Certificate {String(c.id + 1n).padStart(4, "0")}</p><h3 className="d h34">{c.book.name.replace("Sealed ", "")}</h3></div><Seal /></div>
      <p className="d yesbig" aria-live="polite">{answer === undefined ? <span className="shut">Sealed</span> : answer ? "Yes" : "No"}</p>
      <p>{answer === undefined ? "Open it to see the answer." : answer ? "Held at least this much." : "Held less than this."}</p>
      <Kv rows={[["Figure", <Figure key="f" value={figure} unit={c.book.dollar} />], [mine ? "Reader" : "Holder", shortAddr(mine ? c.reader : c.holder)], ["Issued", new Date(c.issuedAt * 1000).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })], c.book.unit === c.book.dollar ? null : [c.book.unit === "shares" ? "Share price then" : "Unit price then", (Number(c.price) / 1e6).toFixed(4)]]} />
      {answer === undefined && <button type="button" className="btn line full" disabled={busy || !s.zama.ready} onClick={async () => { setBusy(true); await s.zama.open([{ handle: c.answer, contract: c.book.token }, { handle: c.figure, contract: c.book.token }]); setBusy(false); }}><Icon name="Eye" />{busy ? "Opening…" : "Open it"}</button>}
      {s.zama.error && answer === undefined && !busy && <Msg kind="err">{s.zama.error}</Msg>}
    </div></article>
  );
}
