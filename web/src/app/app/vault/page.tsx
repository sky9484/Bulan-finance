"use client";
import { SHORT } from "@/lib/brand";
import Link from "next/link";
import { useState } from "react";
import { useAccount } from "wagmi";
import { Compare } from "@/components/Compare";
import { FaucetButton } from "@/components/FaucetButton";
import { FromTo } from "@/components/FromTo";
import { Questions } from "@/components/Questions";
import { RateChart } from "@/components/RateChart";
import { TxNote } from "@/components/TxNote";
import { VaultTour } from "@/components/VaultTour";
import { Icon } from "@/components/icons";
import { Iso } from "@/components/Marks";
import { AmountField, Choice, Kv, Mine, Msg, Moonlight, Skel, StatusTag, Tag, Value } from "@/components/ui";
import { erc20Abi, vaultAbi } from "@/lib/abi";
import { deployment, explorer } from "@/lib/deployment";
import { useFill } from "@/lib/fill";
import { fmtAmount, fmtPct, parseAmount, shortAddr } from "@/lib/format";
import { useVenusRates } from "@/lib/live";
import { usePress } from "@/lib/look";
import { useTx, type Step } from "@/lib/useTx";
import { SHARE_DECIMALS, useVault } from "@/lib/useVault";

const plain18 = (v: bigint) => fmtAmount(v, 18, 18).replace(/,/g, "").replace(/\.?0+$/, "");
const money = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const TIMES = [["1", "1 month"], ["6", "6 months"], ["12", "1 year"]] as const;

export default function VaultPage() {
  const { address } = useAccount(), press = usePress();
  const v = useVault();
  const rates = useVenusRates();
  const tx = useTx();
  const [mode, setMode] = useState<"in" | "out">("in");
  const [input, setInput] = useState("");
  const [months, setMonths] = useState<"1" | "6" | "12">("12");
  const [plan, setPlan] = useState("1000");

  const vault = { address: deployment.vault, abi: vaultAbi } as const;
  const amount = parseAmount(input);
  const have = mode === "in" ? v.wallet : v.position;
  const problem = amount && have !== undefined && amount > have ? (mode === "in" ? `You have ${fmtAmount(v.wallet)} test USDT.` : `You have ${fmtAmount(v.position)} test USDT in the vault.`) : null;
  const shares = amount && v.price ? (amount * 10n ** BigInt(SHARE_DECIMALS)) / v.price : undefined;
  const venus = rates.data?.USDT.supply;
  const planned = Number(parseAmount(plan, 2) ?? 0n) / 100;
  const ran = v.rateAt ? new Date(v.rateAt * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : null;

  const change = (f: () => void) => { f(); setInput(""); tx.reset(); };
  useFill("/app/vault", (f) => { setMode(f.act === "out" ? "out" : "in"); setInput(f.amount ?? ""); tx.reset(); });
  const go = async () => {
    if (!amount || !address || v.shares === undefined) return;
    const steps: Step[] = mode === "in"
      ? [
          ...(v.allowance < amount ? [{ label: `Approve ${fmtAmount(amount)} test USDT`, call: { address: deployment.stable, abi: erc20Abi, functionName: "approve", args: [deployment.vault, amount] } } as Step] : []),
          { label: "Put it in the vault", call: { ...vault, functionName: "deposit", args: [amount, address] } },
        ]
      // Taking everything out gives back every share, so no dust is left behind.
      : [amount === v.position ? { label: "Take it all out", call: { ...vault, functionName: "redeem", args: [v.shares, address, address] } } : { label: "Take it out", call: { ...vault, functionName: "withdraw", args: [amount, address, address] } }];
    if (await tx.runAll(steps, { title: mode === "in" ? `Put ${fmtAmount(amount)} USDT in the vault` : `Take ${fmtAmount(amount)} USDT out of the vault`, done: mode === "in" ? "Done. The shares are in your wallet." : "It’s back in your wallet." })) setInput("");
    await v.refetch();
  };

  return (
    <div className="gap">
      {v.isError && <Msg kind="err">Couldn’t read the vault from BNB Chain. We’ll keep trying.</Msg>}
      <div className="g2 pairup">
        <div className="gap">
          <div className="cert pcert" data-guide="vault-mine"><div className="in">
            <Moonlight />
            <div>
              <Iso name="vault" size={92} />
              <p>Your money in the vault</p>
              <p className="big d num">{v.position !== undefined ? <Mine>{fmtAmount(v.position)} USDT</Mine> : v.isError ? "unavailable" : <Skel w={220} />}</p>
              <p className="tags"><StatusTag s="Testnet" /><Tag kind="conv">Conventional</Tag><Tag>No fee</Tag></p>
            </div>
            <dl className="rowx">
              <div><dt>Your shares</dt><dd className="num">{v.shares !== undefined ? <Mine>{fmtAmount(v.shares, SHARE_DECIMALS, 2)}</Mine> : <Skel />}</dd></div>
              <div><dt>Share price</dt><dd className="num">{v.price !== undefined ? fmtAmount(v.price, 18, 4) : <Skel />}</dd></div>
              <div><dt>Everyone’s total</dt><dd className="num">{v.total !== undefined ? `${fmtAmount(v.total)} USDT` : <Skel />}</dd></div>
              <div><dt>Venus pays today</dt><dd className="num"><Value v={venus} loading={rates.isLoading}>{fmtPct(venus)}</Value></dd></div>
            </dl>
          </div></div>
          {v.quiet && (
            <Msg kind="warn" icon={<Icon name="Clock" />}><b>No interest is being added right now.</b> {ran ? `Our team last added it on ${ran}, at ${fmtPct(v.rate)} a year.` : "Our team hasn’t added any yet."} You can still put test USDT in and take it out.</Msg>
          )}
          <section className="panel later"><h2>What Venus has paid for USDT</h2><RateChart h={340} /></section>
        </div>
        <div className="gap">
        <section className="panel gap s" data-form>
          <h2>{mode === "in" ? "Put USDT in" : "Take USDT out"}</h2>
          <div data-guide="vault-way"><Choice label="Direction" value={mode} onChange={(x) => change(() => setMode(x))} options={[["in", "Put in"], ["out", "Take out"]] as const} /></div>
          <AmountField id="vault-amt" label="Amount" unit="USDT" value={input} onChange={(x) => { setInput(x); tx.reset(); }} onPart={(p) => have !== undefined && setInput(plain18((have * BigInt(p)) / 100n))} disabled={!v.ready || tx.busy}
            hint={have === undefined ? "Reading your balance…" : <Mine>{mode === "in" ? `In your wallet: ${fmtAmount(v.wallet)} test USDT` : `In the vault: ${fmtAmount(v.position)} test USDT`}</Mine>} />
          <Kv rows={mode === "in"
            ? [["Shares you get, about", shares ? fmtAmount(shares, SHARE_DECIMALS, 2) : "—"], ["Fee", "None"], ["Take it out", "Any time"]]
            : [["Shares you give back, about", shares ? fmtAmount(shares, SHARE_DECIMALS, 2) : "—"], ["Fee", "None"], ["Arrives", "In the same transaction"]]} />
          <FromTo to="vault" name="The vault" back={mode === "out"} />
          {problem && <Msg kind="err">{problem}</Msg>}
          <button className="btn full" data-guide="vault-go" {...press(!!v.ready && !!amount && !problem && !tx.busy, go)}><Icon name="Vault" />{tx.busy ? "Working…" : mode === "in" ? "Put it in" : "Take it out"}</button>
          <TxNote state={tx.state} success={mode === "in" ? "Done. The shares are in your wallet." : "It’s back in your wallet."} />
          {mode === "in" && <p className="note">You approve this exact amount, never an unlimited one.</p>}
          {mode === "in" && v.wallet === 0n && <FaucetButton onDone={() => v.refetch()} />}
        </section>
        <section className="panel gap s later">
          <h2>What could it earn?</h2>
          <AmountField id="plan" label="Amount" unit="USDT" value={plan} onChange={setPlan} />
          <Choice label="For how long" value={months} onChange={setMonths} options={TIMES} />
          <div className="result"><span>At today’s Venus rate, about</span><b className="d num">{venus === undefined ? (rates.isError ? "unavailable" : <Skel />) : planned ? `${money((planned * venus * Number(months)) / 1200)} USDT` : "—"}</b></div>
          <p className="note">An estimate, as if today’s rate never changed. It will. Test interest has no value.</p>
        </section>
        </div>
      </div>

      <section className="panel"><h2>Follow your money</h2><VaultTour /></section>

      <div className="g2">
        <section className="panel">
          <h2>Who can do what</h2>
          <Kv rows={[
            ["You", "Put in, take out and send your shares"],
            ["Our team", "Add interest and note a rate. They can’t take deposits out"],
            [SHORT, "No way to move your deposit. The code can’t be changed"],
            ["Outside audit", "Not yet"],
            ["Your shares", "A standard ERC-4626 share, in your own wallet"],
            ["Contract", <a key="c" href={`${explorer}/address/${deployment.vault}`} target="_blank" rel="noreferrer">{shortAddr(deployment.vault)} on BscScan</a>],
          ]} />
        </section>
        <section className="panel gap s">
          <h2>Before real money</h2>
          <ul className="does">
            <li><b>Lend on Venus</b><p>The vault earns the real rate by itself.</p></li>
            <li><b>Seal every share</b><p>The public sees the total, not your part.</p></li>
            <li><b>Outside audit</b><p>Someone else checks the contract.</p></li>
            <li><b>Legal check</b><p>A pooled vault may count as a fund under local law.</p></li>
          </ul>
        </section>
      </div>

      <section className="panel"><h2>Which one fits?</h2><Compare /><p className="tags"><Link className="btn line sm" href="/app/markets">See the funds</Link><Link className="btn line sm" href="/app/lend">Open Save</Link></p></section>
      <section className="panel"><h2>Questions about the vault</h2><Questions ids={["vault", "vault-yield", "vault-or-save", "custody", "risk"]} /></section>
    </div>
  );
}
