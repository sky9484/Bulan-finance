"use client";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAccount, usePublicClient, useReadContract, useReadContracts } from "wagmi";
import type { PublicClient } from "viem";
import { OpenWithdrawals } from "@/components/OpenWithdrawals";
import { FaucetButton } from "@/components/FaucetButton";
import { Questions } from "@/components/Questions";
import { TxNote } from "@/components/TxNote";
import { WhoSees } from "@/components/WhoSees";
import { Icon } from "@/components/icons";
import { FromTo } from "@/components/FromTo";
import { Iso } from "@/components/Marks";
import { Figure } from "@/components/private/parts";
import { PrivateOrder } from "@/components/private/PrivateOrder";
import { AmountField, Choice, Drawing, Kv, Mine, Msg, Moonlight, Skel, StatusTag, Tag } from "@/components/ui";
import { erc20Abi, registryAbi, routerAbi } from "@/lib/abi";
import { Art } from "@/lib/art";
import { deployment, explorer, fundByKey, isDeployed } from "@/lib/deployment";
import { useFill } from "@/lib/fill";
import { ago, fmtAmount, parseAmount, shortAddr, withSlippage } from "@/lib/format";
import { buyOrderId, clearBuyOrder, newOrderId, rememberWithdrawal } from "@/lib/orders";
import { SHORT } from "@/lib/brand";
import { FUND_INFO } from "@/lib/explain";
import { usePrivate } from "@/lib/private";
import { fundMeta, RUN_BY, SHELF } from "@/lib/products";
import { toPlain, toSealed } from "@/lib/sealed";
import { usePress, useWho } from "@/lib/look";
import { useWaiting } from "@/lib/useDesk";
import { useFunds } from "@/lib/useFunds";
import { useSealed } from "@/lib/useSealed";
import { useTx, type Step } from "@/lib/useTx";
import { CHAIN } from "@/lib/wagmi";

const ZERO = "0x0000000000000000000000000000000000000000" as const;
const plain18 = (v: bigint) => fmtAmount(v, 18, 18).replace(/,/g, "").replace(/\.?0+$/, "");

export default function FundPage() {
  const { key } = useParams<{ key: string }>();
  const fund = fundByKey(key);
  const { address } = useAccount(), reader = useWho();
  const client = usePublicClient({ chainId: CHAIN.id });
  const qc = useQueryClient();
  const { funds, isError, refetch } = useFunds();
  const s = funds.find((f) => f.key === key);
  // What you picked lives in the page's address, so a refresh keeps it and other pages can link straight to it.
  const asked = useSearchParams(), mode = asked.get("do") === "out" ? "out" : "buy", who = asked.has("private") ? "me" : "all";
  const go = (to: { mode?: "buy" | "out"; who?: "all" | "me" }) => { const q = [(to.who ?? who) === "me" && "private", (to.mode ?? mode) === "out" && "do=out"].filter(Boolean).join("&"); history.replaceState(null, "", location.pathname + (q && `?${q}`)); };
  const [input, setInput] = useState("");
  const [note, setNote] = useState("");
  const sealedSide = usePrivate()?.funds[key], hidden = !!sealedSide && who === "me";
  const mine = useSealed().held.find((h) => h.id === key), [slot, setSlot] = useState<HTMLDivElement | null>(null);
  const tx = useTx(), press = usePress();
  // An order of yours never looks lost: the page opens where it waits, unless a link or you picked something else.
  const waiting = useWaiting(sealedSide), touched = useRef(false);
  useEffect(() => { touched.current = false; }, [address]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (waiting && !touched.current && !asked.toString()) go({ who: "me", mode: waiting }); }, [waiting, address]);

  const reads = useReadContracts({
    contracts: [
      { address: deployment.registry, abi: registryAbi, functionName: "isEligible", args: [reader ?? ZERO] },
      { address: deployment.registry, abi: registryAbi, functionName: "selfCertifyEnabled" },
      { address: deployment.stable, abi: erc20Abi, functionName: "balanceOf", args: [reader ?? ZERO] },
      { address: deployment.stable, abi: erc20Abi, functionName: "allowance", args: [reader ?? ZERO, fund?.router ?? ZERO] },
      { address: fund?.share ?? ZERO, abi: erc20Abi, functionName: "totalSupply" },
    ],
    query: { enabled: isDeployed && !!fund && !!reader, refetchInterval: 20_000 },
  });
  const [eligible, selfCert, wallet, allowance, supply] = (reads.data ?? []).map((r) => r.result) as [boolean?, boolean?, bigint?, bigint?, bigint?];

  const [start, setStart] = useState({ amount: "", n: 0 }), prefill = (amount: string) => setStart((x) => ({ amount, n: x.n + 1 }));
  useFill(`/app/funds/${key}`, (f) => { touched.current = true; go({ mode: f.act === "out" ? "out" : "buy", who: f.hidden ? "me" : "all" }); setInput(f.hidden ? "" : (f.amount ?? "")); prefill(f.hidden ? (f.amount ?? "") : ""); setNote(""); tx.reset(); });
  const amount = parseAmount(input);
  const buyable = mode === "buy" && !!amount && !!s && !s.stale;
  const quote = useReadContract({ address: fund?.router, abi: routerAbi, functionName: "quote", args: [amount ?? 0n], query: { enabled: isDeployed && !!fund && buyable } });
  const [units, fee, price] = (buyable ? (quote.data ?? []) : []) as readonly bigint[];

  if (!fund) {
    return <div className="gap"><div className="panel gap s"><p>This fund isn’t part of the testnet.</p><Link className="btn" href="/app/markets">See all funds</Link></div></div>;
  }

  const meta = fundMeta(fund.key);
  const info = FUND_INFO[fund.key], preview = meta.later && <Msg icon={<Icon name="Clock" />}>{meta.later}</Msg>;
  const have = mode === "buy" ? wallet : s?.units;
  const problem = amount && have !== undefined && amount > have ? (mode === "buy" ? `You have ${fmtAmount(wallet)} test USDT.` : `You hold ${fmtAmount(s?.units, 18, 4)} units.`) : null;
  const worth = s?.units !== undefined && s.nav ? (s.units * s.nav) / 10n ** 18n : undefined;
  const change = (to: Parameters<typeof go>[0]) => { touched.current = true; go(to); setInput(""); prefill(""); setNote(""); tx.reset(); };
  const refresh = async () => { await Promise.all([reads.refetch(), refetch(), qc.invalidateQueries({ queryKey: ["withdrawals"] }), qc.invalidateQueries({ queryKey: ["receipts"] })]); };

  const certify = async () => {
    if (await tx.run({ address: deployment.registry, abi: registryAbi, functionName: "selfCertify" }, "Pass the demo check", { done: "Your wallet is approved for the demo funds." })) { await reads.refetch(); tx.reset(); }
  };
  const buy = async () => {
    if (!amount || !units || !address || !client) return;
    setNote("");
    const order = await buyOrderId(client as PublicClient, fund.router, address).catch(() => null);
    if (!order) return setNote("Couldn’t reach BNB Chain. Nothing was sent. Try again.");
    if (order.alreadySent) { await refresh(); return setNote("Your last order already went through. Check your units before you buy again."); }
    const steps: Step[] = [
      ...((allowance ?? 0n) < amount ? [{ label: `Approve ${fmtAmount(amount)} test USDT`, call: { address: deployment.stable, abi: erc20Abi, functionName: "approve", args: [fund.router, amount] } } as Step] : []),
      { label: "Buy the units", call: { address: fund.router, abi: routerAbi, functionName: "subscribe", args: [amount, withSlippage(units), order.id] } },
    ];
    if (await tx.runAll(steps, { title: `Buy ${fund.name} for ${fmtAmount(amount)} USDT`, done: "Done. The units are in your wallet." })) { clearBuyOrder(fund.router, address); setInput(""); }
    await refresh();
  };
  const withdraw = async () => {
    if (!amount || !address) return;
    const id = newOrderId();
    rememberWithdrawal(fund.router, address, id);
    if (await tx.run({ address: fund.router, abi: routerAbi, functionName: "requestRedeem", args: [amount, id] }, `Withdraw ${fmtAmount(amount, 18, 4)} units`, { done: "Sent. It shows as waiting until the trustee pays." })) setInput("");
    await refresh();
  };

  return (
    <div className="gap">
      {preview}
      {isError && <Msg kind="err">Couldn’t read this fund from BNB Chain. We’ll keep trying.</Msg>}
      <div className="g2 pairup">
        <div className="gap">
          <div className="cert pcert"><div className="in">
            <Moonlight />
            <div>
              <Iso name={meta.emblem} size={92} />
              <p>{fund.market}. {RUN_BY}.</p>
              <p className="d h34">Your certificate</p>
              <p className="tags"><StatusTag s="Testnet" /><Tag kind={meta.shelf}>{SHELF[meta.shelf]}</Tag><Tag>{meta.kind}</Tag><Tag>Demo prices</Tag></p>
            </div>
            <dl className="rowx">
              <div><dt>{hidden ? "Your sealed units" : "Your units"}</dt><dd className="num">{hidden ? <Figure value={mine?.value} unit="" digits={4} /> : s?.units !== undefined ? <Mine>{fmtAmount(s.units, 18, 4)}</Mine> : <Skel />}</dd></div>
              <div><dt>Worth</dt><dd className="num">{hidden ? <Figure value={mine?.value !== undefined && s?.nav ? toSealed((toPlain(mine.value) * s.nav) / 10n ** 18n) : undefined} unit="USDT" w={90} /> : worth !== undefined ? <Mine>${fmtAmount(worth)}</Mine> : "—"}</dd></div>
              <div><dt>Unit price</dt><dd className="num">{s?.nav ? fmtAmount(s.nav, 18, 4) : "—"}</dd></div>
              <div><dt>Price posted</dt><dd>{s?.asOf ? ago(s.asOf) : "—"}</dd></div>
              <div><dt>All units issued</dt><dd className="num">{supply !== undefined ? fmtAmount(supply, 18, 2) : "—"}</dd></div>
            </dl>
          </div></div>
          {hidden ? <div className="gap" ref={setSlot} /> : <OpenWithdrawals fund={fund} onChange={refresh} />}
          {info && (
            <section className="panel later">
              <h2>What this kind of fund does</h2>
              <Kv rows={[["What it holds", info.holds], ["How it earns", info.earns], ["Can it fall?", info.falls], ["Suits", info.suits]]} />
              <p className="note">This describes funds of this type. The testnet fund is a demo and holds nothing.</p>
            </section>
          )}
          <section className="panel later">
            <h2>Who does what</h2>
            <Kv rows={[["Fund manager", "Runs the fund, checks investors and signs the price"], ["Trustee", "Keeps the fund’s assets and pays withdrawals"], [SHORT, "Writes the software. Never holds your money"]]} />
            <p className="note">On testnet, one of our own wallets plays the manager and the trustee.</p>
          </section>
        </div>
        <section className="panel gap s" data-form>
          <h2>{mode === "buy" ? "Buy units" : "Withdraw"}</h2>
          <Choice label="Direction" value={mode} onChange={(x) => change({ mode: x })} options={[["buy", "Buy"], ["out", "Withdraw"]] as const} />
          {sealedSide && <WhoSees hidden={who === "me"} onChange={(x) => change({ who: x ? "me" : "all" })} sealed="Sealed. The fund’s manager can still count your units." />}
          {mode === "buy" && s && s.nav !== undefined && s.stale && <Msg kind="warn" icon={<Icon name="Clock" />}><b>Buying is paused.</b> The unit price is more than {s.maxAge ? Math.round(s.maxAge / 86400) : 7} days old, and the contract refuses old prices. It opens again when the manager posts a new one on the <Link href="/app/manager">Manager desk</Link>. You can still withdraw.</Msg>}
          {mode === "buy" && eligible === undefined && reads.isLoading ? <><Skel w={240} /><Skel w={180} /></> : mode === "buy" && eligible === false && address ? (
            <>
              <p>Real funds check who you are once. On testnet it’s one button, and nobody asks for documents.</p>
              <button className="btn full" disabled={!selfCert || tx.busy} onClick={certify}><Icon name="Seal" />{tx.busy ? "Working…" : selfCert ? "Pass the demo check" : "The manager approves wallets"}</button>
            </>
          ) : hidden ? <PrivateOrder key={`${mode}${start.n}`} fund={fund} side={mode} slot={slot} start={start.amount} onChange={refresh} /> : (
            <>
              <AmountField id="fund-amt" label="Amount" unit={mode === "buy" ? "USDT" : "units"} value={input} onChange={(v) => { touched.current = true; setInput(v); setNote(""); tx.reset(); }} onPart={(p) => have !== undefined && setInput(plain18((have * BigInt(p)) / 100n))} disabled={have === undefined || tx.busy}
                hint={have === undefined ? "Reading your balance…" : <Mine>{mode === "buy" ? `In your wallet: ${fmtAmount(wallet)} test USDT` : `You hold: ${fmtAmount(s?.units, 18, 4)} units`}</Mine>} />
              {mode === "buy" ? (
                <Kv rows={[
                  ["Units you get, about", units ? fmtAmount(units, 18, 4) : "—"],
                  ["At least", units ? fmtAmount(withSlippage(units), 18, 4) : "—"],
                  ["Unit price", price ? fmtAmount(price, 18, 4) : "—"],
                  [`Fee${s?.feeBps !== undefined ? `, ${(s.feeBps / 100).toFixed(2)}%` : ""}`, fee !== undefined ? `${fmtAmount(fee, 18, 4)} USDT` : "—"],
                ]} />
              ) : (
                <Kv rows={[
                  ["Worth at the last price", amount && s?.nav ? `$${fmtAmount((amount * s.nav) / 10n ** 18n)}` : "—"],
                  ["Paid by", "The trustee, at the price that day"],
                  ["Until then", "Your units are locked. You can cancel"],
                ]} />
              )}
              <FromTo to={meta.emblem} name="The trustee" back={mode === "out"} />
              {problem && <Msg kind="err">{problem}</Msg>}
              {mode === "buy"
                ? <button className="btn full" {...press(!!amount && !problem && !!units && !tx.busy, buy)}>{tx.busy ? "Working…" : "Buy units"}</button>
                : <button className="btn full" {...press(!!amount && !problem && !tx.busy, withdraw)}>{tx.busy ? "Working…" : "Ask to withdraw"}</button>}
            </>
          )}
          {note && <Msg kind="warn">{note}</Msg>}
          {!hidden && <TxNote state={tx.state} success={mode === "buy" ? "Done. The units are in your wallet." : "Sent. It shows as waiting until the trustee pays."} />}
          {hidden ? <Msg icon={<Icon name="Lock" />}>Zama keeps your amount sealed from start to finish. The fund’s manager can read how many units you hold, because a fund has to keep that list. On testnet that’s us.</Msg>
            : <Msg icon={<Icon name="Eye" />}>This order is public: anyone can see your wallet and the amount. {sealedSide ? "Pick Only me to seal it." : "Private orders come next."}</Msg>}
          {mode === "buy" && !hidden && wallet === 0n && <FaucetButton onDone={() => reads.refetch()} />}
        </section>
      </div>
      <section className="panel">
        <h2>How your money moves</h2>
        <div className="flow">
          {((hidden ? [["seal", "You seal an amount", "Your browser encrypts it before it leaves."], ["batch", "Others join", "Orders wait until at least three wallets are in."], ["total", "One total opens", "The trustee is paid once, for everyone."], ["units", "Collect your units", "They arrive sealed, in your own wallet."]] : [["seal", "You sign", "You approve the exact amount, then buy."], ["total", "The trustee is paid", "It goes straight there. Our contract keeps nothing."], ["units", "Units arrive", "In your own wallet, at the price the manager signed."], ["batch", "Withdraw", "Units lock until the trustee pays. Cancel any time before."]]) as ["seal" | "batch" | "total" | "units", string, string][]).map(([d, t, p]) => (
            <div key={t}><Drawing svg={Art.step[d]()} /><b>{t}</b><p>{p}</p></div>
          ))}
        </div>
      </section>
      <section className="panel">
        <h2>Check it yourself</h2>
        <Kv rows={([["Orders", fund.router], ["Unit price", fund.oracle], ["Units", fund.share]] as const).map(([l, a]): [string, React.ReactNode] => [`${l} contract`, <a key={a} href={`${explorer}/address/${a}`} target="_blank" rel="noreferrer">{shortAddr(a)}</a>])} />
        <p className="note">Our team posts these unit prices for the demo. They aren’t real fund data. The contract refuses prices that are old, repeated or jump too far.</p>
      </section>
      <section className="panel"><h2>Questions about funds</h2><Questions ids={["price", "withdraw", "identity", "shariah", "risk"]} /></section>
    </div>
  );
}
