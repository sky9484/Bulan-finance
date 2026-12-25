"use client";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { zeroAddress } from "viem";
import { useAccount, usePublicClient, useReadContracts, useSignTypedData } from "wagmi";
import { erc20Abi, oracleAbi } from "@/lib/abi";
import { deployment, isDeployed } from "@/lib/deployment";
import { ago, fmtAmount, shortAddr } from "@/lib/format";
import { bundles, MANAGER_ROLE, priceMessage, readPrice, showChange, showPrice, type Signed, submitCall, together } from "@/lib/prices";
import { onThisComputer } from "@/lib/private";
import { useMounted } from "@/lib/useMounted";
import { type Call, type Step, useTx } from "@/lib/useTx";
import { useWallet } from "@/lib/useWallet";
import { CHAIN } from "@/lib/wagmi";
import { Icon } from "./icons";
import { TxNote } from "./TxNote";
import { Msg, Skel, StatusTag } from "./ui";

/** How many things we read for each fund. */
const PARTS = 7;

/** Each fund's unit price, and the place to post a new one. The boxes show only for a wallet the price contracts accept. */
export function PriceDesk() {
  const { address } = useAccount(), client = usePublicClient({ chainId: CHAIN.id }), { signTypedDataAsync } = useSignTypedData(), { name } = useWallet(), tx = useTx(), qc = useQueryClient(), mounted = useMounted();
  const [typed, setTyped] = useState<Record<string, string>>({});
  const q = useReadContracts({
    contracts: deployment.funds.flatMap((f) => [
      { address: f.oracle, abi: oracleAbi, functionName: "nav" } as const,
      { address: f.oracle, abi: oracleAbi, functionName: "asOf" } as const,
      { address: f.oracle, abi: oracleAbi, functionName: "maxAge" } as const,
      { address: f.oracle, abi: oracleAbi, functionName: "maxDeltaBps" } as const,
      { address: f.oracle, abi: oracleAbi, functionName: "hasRole", args: [MANAGER_ROLE, address ?? zeroAddress] } as const,
      { address: f.share, abi: erc20Abi, functionName: "totalSupply" } as const,
      { address: f.oracle, abi: oracleAbi, functionName: "eip712Domain" } as const,
    ]),
    query: { enabled: isDeployed, refetchInterval: 30_000 },
  });
  const now = Math.floor(Date.now() / 1000);
  const rows = deployment.funds.map((f, i) => {
    const at = (j: number) => q.data?.[i * PARTS + j]?.result, num = (j: number) => (at(j) === undefined ? undefined : Number(at(j)));
    const nav = at(0) as bigint | undefined, asOf = num(1), maxAge = num(2), most = num(3) ?? 0, may = at(4) === true, text = typed[f.key] ?? (nav ? showPrice(nav) : "");
    return { f, nav, asOf, maxAge, most, may, text, name: (at(6) as readonly string[] | undefined)?.[1], units: at(5) as bigint | undefined, read: readPrice(text, nav, most), open: nav === undefined || asOf === undefined || maxAge === undefined ? undefined : nav > 0n && now <= asOf + maxAge };
  });
  const mine = rows.filter((r) => r.may), wrong = mine.flatMap((r) => ("why" in r.read ? [`${r.f.name}: ${r.read.why}`] : []));
  const n = mine.length, oneGo = n > 1 && bundles(CHAIN.id), days = Math.round((mine[0]?.maxAge ?? 0) / 86_400);

  const post = async () => {
    if (!client || !address) return;
    const made = new Map<string, Signed>(), all = mine.flatMap((r) => ("value" in r.read ? [{ f: r.f, nav: r.read.value, name: r.name }] : []));
    const signs = all.map(({ f, nav, name }): Step => ({
      label: `Sign ${f.name} at ${showPrice(nav)}`,
      call: { sign: async () => {
        // The date comes from the chain, so a wrong clock on this device can't spoil a price.
        const [block, nonce] = await Promise.all([client.getBlock(), client.readContract({ address: f.oracle, abi: oracleAbi, functionName: "nextNonce" })]), update = { nav, asOf: block.timestamp, nonce };
        made.set(f.key, { oracle: f.oracle, update, signature: await signTypedDataAsync({ ...priceMessage(CHAIN.id, f.oracle, update, name), account: address }) });
      } },
    }));
    const note = "The contract checks who signed, the date and the size of the move.";
    const posts: Step[] = oneGo
      ? [{ label: `Post all ${all.length}`, note: `One transaction. ${note.replace("The contract", "Each contract")}`, wait: "", call: async () => {
          const signed = all.map((x) => made.get(x.f.key)!);
          // Asked one by one first, so a refusal comes with its own reason.
          await Promise.all(signed.map((s) => client.simulateContract({ ...submitCall(s), account: address })));
          return together(signed) as unknown as Call;
        } }]
      : all.map(({ f }): Step => ({ label: `Post ${f.name}`, note, wait: "", call: async () => submitCall(made.get(f.key)!) as unknown as Call }));
    if (await tx.runAll([...signs, ...posts], { title: n > 1 ? "Post today’s prices" : "Post today’s price", done: `Buying is open for the next ${days} days.` })) setTyped({});
    await qc.invalidateQueries();
  };

  return (
    <section className="panel gap s" data-guide="prices">
      <div className="sh"><h2>Unit prices</h2><StatusTag s="Testnet" /></div>
      {n > 0 && <p>You sign each price in {name}. No key is ever typed or saved here.</p>}
      {q.isError && <Msg kind="err">Couldn’t read the prices from BNB Chain. We’ll keep trying.</Msg>}
      <table className="stack desk">
        <thead><tr><th>Fund</th><th>Price now</th><th>Posted</th><th>Units issued</th><th>Buying</th>{n > 0 && <th>New price</th>}</tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.f.key}>
            <th scope="row">{r.f.name}</th>
            <td data-l="Price now" className="num">{r.nav !== undefined ? showPrice(r.nav) : q.isLoading ? <Skel /> : "—"}</td>
            <td data-l="Posted">{r.asOf ? ago(r.asOf) : "—"}</td>
            <td data-l="Units issued" className="num">{fmtAmount(r.units, 18, 2)}</td>
            <td data-l="Buying">{r.open === undefined ? "—" : r.open ? "Open" : "Paused, price too old"}</td>
            {n > 0 && <td data-l="New price">{r.may && (
              <span className="newprice">
                <span className="inp"><input inputMode="decimal" autoComplete="off" aria-label={`New price for ${r.f.name}, in USDT`} aria-invalid={"why" in r.read} disabled={tx.busy} value={r.text} onChange={(e) => { setTyped((t) => ({ ...t, [r.f.key]: e.target.value })); tx.reset(); }} /><b>USDT</b></span>
                <small>{"why" in r.read ? "Check this one" : showChange(r.read.change)}</small>
              </span>)}</td>}
          </tr>))}</tbody>
      </table>
      {n > 0 ? (
        <>
          {wrong.map((w) => <Msg key={w} kind="err">{w}</Msg>)}
          <div className="deskgo">
            <button type="button" className="btn" disabled={wrong.length > 0 || tx.busy} onClick={() => void post()}><Icon name="Seal" />{tx.busy ? "Working…" : n > 1 ? `Sign and post all ${n}` : "Sign and post it"}</button>
            <p className="note">{name[0].toUpperCase() + name.slice(1)} asks {n + (oneGo ? 1 : n)} times: {n} free signature{n > 1 ? "s" : ""}, then {oneGo || n === 1 ? "one transaction" : `${n} transactions`}. A price lasts {days} days and can move {(mine[0].most ?? 0) / 100}% at most.</p>
          </div>
          <TxNote state={tx.state} />
        </>
      ) : mounted && q.data && (
        <Msg icon={<Icon name="Lock" />}><b>Only the funds’ manager can post a price.</b>{deployment.roles && <> On testnet that’s the wallet {shortAddr(deployment.roles.manager)}.</>}{address && onThisComputer() && <> Its owner can let yours in, once, with <code>npm run let-post</code>.</>}</Msg>
      )}
    </section>
  );
}
