"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useReadContract } from "wagmi";
import { OpenWithdrawals } from "@/components/OpenWithdrawals";
import { SealedRows } from "@/components/private/SealedRows";
import { LiveMoon } from "@/components/LiveMoon";
import { NextStep } from "@/components/profile/FirstSteps";
import { Icon } from "@/components/icons";
import { Iso } from "@/components/Marks";
import { SwapTile } from "@/components/QuickSwap";
import { Tile } from "@/components/TileGrid";
import { Mine, Msg, Skel } from "@/components/ui";
import { coinsOf } from "@/components/vaults/parts";
import { units, usd } from "@/components/venusParts";
import { erc20Abi } from "@/lib/abi";
import { BOTH_NAME } from "@/lib/both";
import { deployment, isDeployed } from "@/lib/deployment";
import { type Fill, MINE, sendFill } from "@/lib/fill";
import { fmtAmount } from "@/lib/format";
import { useWho } from "@/lib/look";
import { SIDE_HOME } from "@/lib/nav";
import { coin3At, pairName, pairPath } from "@/lib/pool3";
import { fundMeta, SHELF } from "@/lib/products";
import { between, coins, SPOT, spotOf } from "@/lib/ranges";
import { useFunds } from "@/lib/useFunds";
import { useRangeWorth, useUsd } from "@/lib/useRanges";
import { useVaults } from "@/lib/useVaults";
import { useVenus } from "@/lib/useVenus";
import { LOOP_IDS, toUsd, VENUS_ASSETS } from "@/lib/venus";

/** The four things people do most. Taking out starts with what you hold, because it depends on where the money is. */
const Shortcuts = () => (
  <nav className="panel tiles4 quick" aria-label="Quick actions" data-guide="quick">
    <Tile art="add" name="Add" href="/app/money" /><Tile art="send" name="Send" href="/app/money/send" /><SwapTile />
    <Tile art="wallet" name="Take out" label="Take out: go to what you hold" onPress={() => document.getElementById("held")?.scrollIntoView({ block: "center", behavior: "smooth" })} />
  </nav>
);

/** Which side of the moon to earn on, with what you have there already. The third choice is both at once. */
function Where({ defi, tradfi }: { defi: ReactNode; tradfi: ReactNode }) {
  const sides = [["defi", SIDE_HOME.defi, "Vaults, pools, lending", defi], ["tradfi", SIDE_HOME.tradfi, "Funds, bonds, stocks", tradfi]] as const;
  return (
    <section className="where" aria-labelledby="where" data-guide="where">
      <h2 id="where" className="asks">Where do you want to earn?</h2>
      <div>{sides.map(([side, n, says, has]) => <Link key={side} href={n.href} data-side={side}><Iso name={n.art} size={64} /><span><b>{n.label}</b><small>{says}</small></span><span className="num">{has}</span></Link>)}</div>
      <Link href="/app/both" className="whereboth"><Iso name="both" size={64} /><span><b>{BOTH_NAME}</b><small>One deposit, split between the two.</small></span><Icon name="Next" /></Link>
    </section>
  );
}

/** The two things people do with something they hold. The form on that page is already set to the one you press. */
type Todo = readonly [name: string, href: string, fill?: Fill];
const Go = ({ what, todo }: { what: string; todo: readonly Todo[] }) => (
  <td className="goto"><span>{todo.map(([name, href, fill]) => <Link key={name} href={href} aria-label={`${name}: ${what}`} onClick={() => fill && sendFill(fill.act === "adjust" ? href + MINE : href, fill)}>{name}</Link>)}</span></td>
);

export default function PortfolioPage() {
  const address = useWho();
  const qc = useQueryClient();
  const f = useFunds();
  const v = useVenus();
  const vaults = useVaults(), usdOf = useUsd();
  // At today's market price. Venus's testnet has prices of its own, and some of them are far from real.
  const inVaults = vaults.all.filter((x) => (x.position ?? 0n) > 0n).map((x) => { const c = coin3At(x.spec.coin), one = x.spec.dollar ? 1 : c && usdOf(c); return { x, worth: one === undefined ? undefined : BigInt(Math.round((Number(x.position) / 10 ** x.spec.places) * one * 1e6)) * 10n ** 12n }; });
  const vaultsRead = vaults.all.every((x) => !x.at || x.position !== undefined);
  const ranges = useRangeWorth();
  const wallet = useReadContract({ address: deployment.stable, abi: erc20Abi, functionName: "balanceOf", args: [address ?? "0x0000000000000000000000000000000000000000"], query: { enabled: isDeployed && !!address, refetchInterval: 20_000 } });

  const held = deployment.funds.map((d) => {
    const s = f.funds.find((x) => x.key === d.key);
    return { d, s, worth: s?.units !== undefined && s.nav !== undefined ? (s.units * s.nav) / 10n ** 18n : undefined };
  });
  const known = held.every((h) => h.worth !== undefined) && wallet.data !== undefined && v.ready && vaultsRead && (ranges.ready || ranges.isError);
  const inFunds = held.reduce((t, h) => t + (h.worth ?? 0n), 0n);
  const venusCash = VENUS_ASSETS.reduce((t, a) => t + toUsd(v.markets[a].wallet, v.markets[a].price), 0n);
  const cash = (wallet.data ?? 0n) + venusCash;
  const inDefi = inVaults.reduce((t, h) => t + (h.worth ?? 0n), 0n) + v.savedUsd + ranges.total;
  const net = inFunds + inDefi + cash - v.debtUsd;
  const failed = f.isError || v.isError || vaults.isError || wallet.isError || ranges.isError;
  const mine = held.filter((h) => (h.s?.units ?? 0n) > 0n);
  const show = (x: bigint) => (known ? <Mine>{usd(x)}</Mine> : failed ? "unavailable" : <Skel />);

  return (
    <div className="gap">
      {failed && <Msg kind="err">Some balances couldn’t be read from BNB Chain. We’ll keep trying.</Msg>}
      <div className="cert pcert hometotal" data-guide="total"><div className="in">
        <LiveMoon defi={known ? inDefi : 0n} tradfi={known ? inFunds : 0n} known={known} />
        <div><p>Your total</p><p className="big d num">{net < 0n && known ? "−" : ""}{show(net < 0n ? -net : net)}</p></div>
        <dl className="rowx"><div><dt className="sidedot ready">Ready to use</dt><dd className="num">{show(cash)}</dd></div>{v.debtUsd > 0n && <div><dt>Owed</dt><dd className="num">{show(v.debtUsd)}</dd></div>}</dl>
        <p className="note">Test tokens with no real value.</p>
      </div></div>
      <Shortcuts />
      <Where defi={show(inDefi)} tradfi={show(inFunds)} />
      <NextStep />
      {deployment.funds.map((d) => <OpenWithdrawals key={d.key} fund={d} onChange={() => { f.refetch(); qc.invalidateQueries({ queryKey: ["receipts"] }); }} />)}
      <SealedRows />
      <section className="panel" id="held" data-guide="held">
        <h2>What you hold</h2>
        <table className="stack">
          <thead><tr><th>Holding</th><th>Type</th><th>Amount</th><th>Value</th><th><span className="sr">What you can do</span></th></tr></thead>
          <tbody>
            {mine.map(({ d, s, worth }) => (
              <tr key={d.key}><th scope="row" className="sidedot tradfi"><Link href={`/app/funds/${d.key}`}>{d.name}</Link></th><td data-l="Type">{SHELF[fundMeta(d.key).shelf]}</td><td data-l="Amount" className="num"><Mine>{fmtAmount(s?.units, 18, 4)} units</Mine></td><td data-l="Value" className="num"><Mine>{worth !== undefined ? usd(worth) : "—"}</Mine></td><Go what={d.name} todo={[["Buy more", `/app/funds/${d.key}`, { act: "buy" }], ["Take out", `/app/funds/${d.key}`, { act: "out" }]]} /></tr>
            ))}
            {inVaults.map(({ x, worth }) => { const { id, name, sym } = x.spec, at = id === "USDT" ? "/app/vault" : `/app/vault?v=${id}`; return (
              <tr key={id}><th scope="row" className="sidedot"><Link href={at}>{name}</Link></th><td data-l="Type">Conventional</td><td data-l="Amount" className="num"><Mine>{coinsOf(x.position, x.spec)} {sym}</Mine></td><td data-l="Value" className="num"><Mine>{worth !== undefined ? usd(worth) : "—"}</Mine></td><Go what={name} todo={[["Add", "/app/vault", { act: "in", coin: id }], ["Take out", "/app/vault", { act: "out", coin: id }]]} /></tr>
            ); })}
            {ranges.all.map(({ h, worth }) => (
              <tr key={String(h.id)}><th scope="row" className="sidedot"><Link href={pairPath(h.pair)}>{pairName(h.pair)} range</Link><small className="num">{between(h.range, h.pair.b.sym)}</small></th><td data-l="Type">{SPOT[spotOf(h)].tag}</td><td data-l="Amount" className="num"><Mine>{coins(h.a + h.feeA, h.pair.a)} {h.pair.a.sym}, {coins(h.b + h.feeB, h.pair.b)} {h.pair.b.sym}</Mine></td><td data-l="Value" className="num"><Mine>{worth !== undefined ? usd(worth) : "—"}</Mine></td><Go what={`${pairName(h.pair)} range, ${between(h.range, h.pair.b.sym)}`} todo={[["Adjust", pairPath(h.pair), { act: "adjust", id: String(h.id) }]]} /></tr>
            ))}
            {v.ready && VENUS_ASSETS.filter((a) => v.markets[a].supplied > 0n).map((a) => (
              <tr key={a}><th scope="row" className="sidedot"><Link href="/app/lend">{a} saved on Venus</Link></th><td data-l="Type">Conventional</td><td data-l="Amount" className="num"><Mine>{units(v.markets[a].supplied)}</Mine></td><td data-l="Value" className="num"><Mine>{usd(toUsd(v.markets[a].supplied, v.markets[a].price))}</Mine></td><Go what={`${a} saved on Venus`} todo={[["Add", "/app/lend", { act: "save", coin: a }], ["Take out", "/app/lend", { act: "out", coin: a }]]} /></tr>
            ))}
            {v.ready && LOOP_IDS.map((c) => ({ c, worth: toUsd(v.coins[c].supplied, v.coins[c].price) })).filter((x) => x.worth > 10n ** 16n).map(({ c, worth }) => (
              <tr key={c}><th scope="row" className="sidedot"><Link href="/app/loop?side=conv">{c} from Multiply</Link></th><td data-l="Type">Conventional</td><td data-l="Amount" className="num"><Mine>{fmtAmount(v.coins[c].supplied, 18, c === "BTC" ? 8 : 4)}</Mine></td><td data-l="Value" className="num"><Mine>{usd(worth)}</Mine></td><Go what={`${c} loop`} todo={[["Adjust", "/app/loop", { act: "adjust" }]]} /></tr>
            ))}
            {v.ready && VENUS_ASSETS.filter((a) => v.markets[a].debt > 0n).map((a) => (
              <tr key={`${a}-debt`}><th scope="row" className="sidedot"><Link href="/app/lend?do=borrow">{a} you owe</Link></th><td data-l="Type">Loan</td><td data-l="Amount" className="num"><Mine>−{units(v.markets[a].debt)}</Mine></td><td data-l="Value" className="num"><Mine>−{usd(toUsd(v.markets[a].debt, v.markets[a].price))}</Mine></td><Go what={`${a} you owe`} todo={[["Pay back", "/app/lend", { act: "repay", coin: a }]]} /></tr>
            ))}
            {(wallet.data ?? 0n) > 0n && <tr><th scope="row">Test USDT for funds</th><td data-l="Type">Cash</td><td data-l="Amount" className="num"><Mine>{fmtAmount(wallet.data)}</Mine></td><td data-l="Value" className="num"><Mine>{usd(wallet.data!)}</Mine></td><td /></tr>}
            {v.ready && VENUS_ASSETS.filter((a) => v.markets[a].wallet > 0n).map((a) => (
              <tr key={`${a}-cash`}><th scope="row">Test {a} for Venus</th><td data-l="Type">Cash</td><td data-l="Amount" className="num"><Mine>{units(v.markets[a].wallet)}</Mine></td><td data-l="Value" className="num"><Mine>{usd(toUsd(v.markets[a].wallet, v.markets[a].price))}</Mine></td><td /></tr>
            ))}
          </tbody>
        </table>
        {known && mine.length === 0 && cash === 0n && v.savedUsd === 0n && !inVaults.length && !ranges.all.length && <p>Nothing here yet. <Link href="/app/money">Get free test tokens</Link> to start.</p>}
      </section>
    </div>
  );
}
