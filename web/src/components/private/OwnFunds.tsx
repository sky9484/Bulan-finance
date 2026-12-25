"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { type Abi, type Address, type Hex, parseEther } from "viem";
import { useAccount, useBalance, useReadContracts } from "wagmi";
import { erc20Abi, oracleAbi, vaultAbi } from "@/lib/abi";
import { deployment, explorer } from "@/lib/deployment";
import { fmtAmount, shortAddr } from "@/lib/format";
import { useYields } from "@/lib/live";
import { filesFor, launchArgs, type Opening, type OwnSet, type Rate, readLaunch } from "@/lib/own";
import { type Built, inARow, privateLeft, privateSteps } from "@/lib/publishing";
import { PUBLISHED } from "@/lib/sealed";
import { useTx, type Step } from "@/lib/useTx";
import { useVault } from "@/lib/useVault";
import { CopyButton } from "../CopyButton";
import { Icon } from "../icons";
import { TxNote } from "../TxNote";
import { Kv, Msg } from "../ui";

const SLOT = "bulan.own.v1";
/** The fund that gets private orders straight away. The others can have them later, in the box below this one. */
const FIRST = "money-market";
/** What all six transactions cost. MetaMask offers 1 gwei on this network, ten times what the network asks for. */
const FEES = "0.025";
function read(by: Address): OwnSet | null {
  try { const s = JSON.parse(localStorage.getItem(SLOT) ?? "null") as OwnSet | null; return s && s.chainId === deployment.chainId && s.by === by && s.funds.length === deployment.funds.length ? s : null; } catch { return null; }
}

/** For the owner, on their own computer: a fresh investor list, vault and set of funds that only their wallet runs. We never see a key. */
export function OwnFunds({ onWaiting }: { onWaiting: (waiting: boolean) => void }) {
  const { address } = useAccount(), tx = useTx(), v = useVault(), yields = useYields();
  const [set, setSet] = useState<OwnSet | null>(null);
  const inCode = set?.vault.toLowerCase() === deployment.vault.toLowerCase(), waiting = !!set && !inCode;
  useEffect(() => setSet(address ? read(address) : null), [address]);
  useEffect(() => onWaiting(waiting), [waiting, onWaiting]);
  const q = useReadContracts({ contracts: deployment.funds.flatMap((f) => [{ address: f.oracle, abi: oracleAbi, functionName: "nav" } as const, { address: f.share, abi: erc20Abi, functionName: "balanceOf", args: [address!] } as const]), query: { enabled: !!address } });
  const bnb = useBalance({ address, chainId: deployment.chainId, query: { enabled: !!address } }).data?.value;
  if (!address) return null;

  const mine = deployment.roles?.deployer?.toLowerCase() === address.toLowerCase();
  const navs = deployment.funds.map((_, i) => q.data?.[i * 2]?.result as bigint | undefined), units = deployment.funds.some((_, i) => ((q.data?.[i * 2 + 1]?.result as bigint | undefined) ?? 0n) > 0n);
  const ready = navs.every((n) => !!n) && v.ready, out = !set && !!v.position && v.position > 0n, n = deployment.funds.length;
  const left = (out ? 1 : 0) + (set ? 0 : 1) + (PUBLISHED ? privateLeft(set?.side) : 0);
  const m = yields.data?.markets.find((x) => x.id === "venus-usdt-bsc"), rate: Rate = m?.status === "live" && m.apy ? { bps: Math.round(m.apy * 100), source: `DefiLlama ${m.pool} @ ${m.asOf}` } : { bps: 0, source: "" };

  const go = async () => {
    const [launch, built] = await Promise.all([import("@/config/treasury-launch.json").then((x) => x.default as unknown as { abi: Abi; bytecode: Hex }), import("@/config/private-contracts.json").then((x) => x.default as unknown as Built)]);
    let s = set && structuredClone(set);
    const side: OwnSet["side"] = s?.side ?? { key: FIRST };
    const row = inARow(() => { if (!s) return; try { localStorage.setItem(SLOT, JSON.stringify(s)); } catch { /* no storage */ } setSet(structuredClone(s)); });
    const steps: Step[] = [];
    if (!s) {
      const opening = deployment.funds.map((f, i): Opening => ({ key: f.key, name: f.name, symbol: f.symbol, market: f.market, ccy: f.ccy, nav: navs[i]! }));
      if (out) steps.push({ label: `Take ${fmtAmount(v.position)} USDT out of the old vault`, call: { address: deployment.vault, abi: vaultAbi, functionName: "redeem", args: [v.shares!, address, address] } });
      steps.push(row.step(`Investor list, vault and ${n} funds`, "Everything in one transaction, or nothing at all.", () => ({ ...launch, args: launchArgs(address, deployment.stable, rate, opening) }), (r) => {
        const got = readLaunch(r, opening);
        if (!got) throw new Error("BNB Chain didn’t return every address. Look at this transaction on BscScan before you try again.");
        s = { chainId: deployment.chainId, by: address, block: Number(r.blockNumber), at: new Date().toISOString(), launch: got.launch, registry: got.registry, vault: got.vault, rate, funds: opening.map(({ nav, ...f }, i) => ({ ...f, nav: String(nav), ...got.parts[i] })), side };
      }));
    }
    const f = deployment.funds.find((x) => x.key === side.key)!;
    if (PUBLISHED) steps.push(...privateSteps(row, built, address, () => PUBLISHED!.money, { name: f.name, symbol: f.symbol, router: () => s!.funds.find((x) => x.key === side.key)!.router }, side));
    row.settle(await tx.runAll(steps, { title: "Publish your own funds", done: "They’re on testnet, and only your wallet runs them." }));
    await Promise.all([v.refetch(), q.refetch()]);
  };

  const text = set ? JSON.stringify(filesFor(set, deployment.stable, PUBLISHED), null, 2) : "", link = (a: Address) => <a key={a} href={`${explorer}/address/${a}`} target="_blank" rel="noreferrer">{shortAddr(a)}</a>;
  return (
    <div className="g2" data-guide="own-funds">
      <section className="panel gap s">
        <h2>Your own funds</h2>
        {inCode || (mine && !set) ? (
          <>
            <Msg kind="ok" icon={<Icon name="Seal" />}>The funds in the app are yours. Only this wallet runs them.</Msg>
            <p>Post prices, pay withdrawals and add interest on the Manager desk. Every one of those is a request in your own wallet.</p>
            <Link className="btn full" href="/app/manager">Open the Manager desk</Link>
          </>
        ) : (
          <>
            <p>{!set ? `A fresh investor list, vault and ${n} funds that only this wallet runs. They open at the prices the funds have now.` : left ? "The funds are published. Private orders are still to come, and it carries on from where you stopped." : "All of it is published. Only this wallet runs it."}</p>
            <Kv rows={[["Wallet", shortAddr(address)], ["Confirmations left", left ? `${left}, about ${Math.max(1, Math.ceil(left / 3))} min` : "None"], !set && ["Network fees, about", `${FEES} test BNB`], ["Posts prices, pays withdrawals, adds interest", "This wallet"], ["Can print or take fund units", "Nobody"]]} />
            {out && <Msg>First, your {fmtAmount(v.position)} USDT comes out of the old vault, back to your wallet.</Msg>}
            {!set && units && <Msg kind="warn">You still hold units in the old funds. Ask for them back first, because the app will stop showing them.</Msg>}
            {!set && bnb !== undefined && bnb < parseEther(FEES) && <Msg kind="warn">This wallet has {fmtAmount(bnb, 18, 4)} test BNB, which may not be enough. <a href="https://www.bnbchain.org/en/testnet-faucet" target="_blank" rel="noreferrer">Get some free</a> first.</Msg>}
            {!set && <Msg kind="warn">On testnet this wallet plays the trustee too. Payments for units land in it, and you pay withdrawals from it.</Msg>}
            {q.isError && <Msg kind="err">Couldn’t read the last prices from BNB Chain. We’ll keep trying.</Msg>}
            <button type="button" className="btn full" disabled={!left || tx.busy || (!set && !ready)} onClick={() => void go()}><Icon name="Seal" />{tx.busy ? "Working…" : !left ? "All published" : set ? "Carry on" : "Publish my own funds"}</button>
            <TxNote state={tx.state} />
          </>
        )}
      </section>
      <section className="panel gap s">
        {set && !inCode ? (
          <>
            <h2>{left ? "Published so far" : "Ready for the code"}</h2>
            <Kv rows={[["Investor list", link(set.registry)], ["Stablecoin Vault", link(set.vault)], ...set.funds.map((f): [string, React.ReactNode] => [f.name, link(f.router)]), ["Published by", link(set.launch)]]} />
            <p>Until these addresses are in the code, the app keeps using the old set.</p>
            <CopyButton text={text} label="Copy the addresses" />
          </>
        ) : (
          <>
            <h2>{inCode || mine ? "Who can do what" : "What happens to the old ones"}</h2>
            {inCode || mine ? <Kv rows={[["This wallet", "Prices, withdrawals, interest, the fee, who may invest"], ["Biggest fee it can set", "1%"], ["Biggest move one price can make", "5%, until this wallet changes it"], ["Fund units", "Only a paid order makes them"], ["Money in the vault", "Only its owner takes it out"]]} /> : (
              <ol className="does">
                <li><b>The old funds stay where they are</b><p>Nothing can be deleted from a chain. The app just stops using them.</p></li>
                <li><b>Your USDT and sealed money stay too</b><p>They don’t depend on the old funds, and nobody else can move them.</p></li>
                <li><b>Then the addresses go into the code</b><p>Until then, the app keeps using the old set.</p></li>
              </ol>
            )}
          </>
        )}
      </section>
    </div>
  );
}
