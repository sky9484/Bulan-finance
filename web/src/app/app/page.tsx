"use client";
import { SHORT } from "@/lib/brand";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { useReadContract } from "wagmi";
import { OpenWithdrawals } from "@/components/OpenWithdrawals";
import { SealedRows } from "@/components/private/SealedRows";
import { LiveMoon } from "@/components/LiveMoon";
import { NextStep } from "@/components/profile/FirstSteps";
import { RatePeek } from "@/components/RatePeek";
import { Iso } from "@/components/Marks";
import { Kv, Mine, Msg, Skel } from "@/components/ui";
import { coinsOf } from "@/components/vaults/parts";
import { units, usd } from "@/components/venusParts";
import { erc20Abi } from "@/lib/abi";
import type { IsoName } from "@/lib/art";
import { BOTH_NAME } from "@/lib/both";
import { deployment, isDeployed } from "@/lib/deployment";
import { type Fill, MINE, sendFill } from "@/lib/fill";
import { fmtAmount, fmtPct } from "@/lib/format";
import { useHelper } from "@/lib/helpers";
import { useAssets, useVenusRates } from "@/lib/live";
import { useWho } from "@/lib/look";
import { sideAt } from "@/lib/nav";
import { coin3At, pairName, pairPath } from "@/lib/pool3";
import { usePrivate } from "@/lib/private";
import { fundMeta, SHELF, SIDES } from "@/lib/products";
import { between, coins, SPOT, spotOf } from "@/lib/ranges";
import { useFunds } from "@/lib/useFunds";
import { useRangeWorth, useUsd } from "@/lib/useRanges";
import { useVaults } from "@/lib/useVaults";
import { useVenus } from "@/lib/useVenus";
import { LOOP_IDS, toUsd, VENUS_ASSETS } from "@/lib/venus";

/** What people do most, each with one figure that's true right now. */
function Shortcuts() {
  const rates = useVenusRates(), assets = useAssets(), { funds } = useFunds(), both = useHelper("both");
  const bnb = assets.data?.quotes.find((q) => q.ticker === "BNB")?.price, navs = funds.map((f) => f.nav).filter((n) => n !== undefined);
  const all: [string, string, IsoName, string][] = [
    ["/app/money", "Money", "wallet", "Add it, or send it out"],
    ["/app/markets", "Buy a fund", "funds", navs.length ? `From $${fmtAmount(navs.reduce((a, b) => (a < b ? a : b)), 18, 2)} a unit` : "Three demo funds"],
    ["/app/lend", "Lend and borrow", "lend", rates.data ? `USDT pays ${fmtPct(rates.data.USDT.supply)} a year` : "Interest on your coins"],
    // Swap also has a button of its own at the top of every page, so it's the one that makes room.
    both ? ["/app/both", BOTH_NAME, "both", "One deposit, split in two"] : ["/app/swap", "Swap", "swap", bnb ? `One BNB is $${bnb.toLocaleString("en-US", { maximumFractionDigits: 0 })}` : "One coin for another"],
  ];
  return <nav className="act" aria-label="Quick actions" data-guide="quick">{all.map(([href, name, art, line]) => <Link key={href} href={href} data-side={sideAt(href)}><span><b>{name}</b><small>{line}</small></span><Iso name={art} size={92} /></Link>)}</nav>;
}

/** The two things people do with something they hold. The form on that page is already set to the one you press. */
type Todo = readonly [name: string, href: string, fill?: Fill];
const Go = ({ what, todo }: { what: string; todo: readonly Todo[] }) => (
  <td className="goto"><span>{todo.map(([name, href, fill]) => <Link key={name} href={href} aria-label={`${name}: ${what}`} onClick={() => fill && sendFill(fill.act === "adjust" ? href + MINE : href, fill)}>{name}</Link>)}</span></td>
);

/** How everything you own is split between the two sides and plain cash. The figures under it say the same in words. */
function Split({ parts }: { parts: (readonly [string, bigint])[] }) {
  const all = parts.reduce((t, [, v]) => t + v, 0n);
  return <div className="split" aria-hidden="true">{all > 0n && parts.filter(([, v]) => v > 0n).map(([k, v]) => <i key={k} className={k} style={{ flexGrow: Math.max(Number((v * 1000n) / all), 12) }} />)}</div>;
}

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
  const sealedSide = usePrivate();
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
      <div className="g2">
        <div className="cert pcert" data-guide="total"><div className="in">
          <LiveMoon defi={known ? inDefi : 0n} tradfi={known ? inFunds : 0n} known={known} />
          <div><p>Your total</p><p className="big d num">{net < 0n && known ? "−" : ""}{show(net < 0n ? -net : net)}</p></div>
          <Split parts={[["defi", known ? inDefi : 0n], ["tradfi", known ? inFunds : 0n], ["ready", known ? cash : 0n]]} />
          <dl className="rowx">
            <div><dt className="sidedot">{SIDES.defi.name}</dt><dd className="num">{show(inDefi)}</dd></div>
            <div><dt className="sidedot tradfi">{SIDES.tradfi.name}</dt><dd className="num">{show(inFunds)}</dd></div>
            <div><dt className="sidedot ready">Ready to use</dt><dd className="num">{show(cash)}</dd></div>
            <div><dt>Owed</dt><dd className="num">{show(v.debtUsd)}</dd></div>
          </dl>
          <p className="note">Test tokens with no real value. Read from BNB Chain, not from a {SHORT} database.</p>
        </div></div>
        <section className="panel">
          <h2>What the public sees</h2>
          <p>{sealedSide ? "Only what you haven’t sealed. Anyone with your address can look it up." : "Today, everything. Anyone with your wallet address can look up each amount on this page."}</p>
          <Kv rows={[sealedSide ? ["Sealed money", "That it’s there"] : null, [sealedSide ? "Plain fund units" : "Fund units", "Wallet and amount"], sealedSide?.vault ? ["Vault", "Wallet and amount, unless you picked Private"] : null, [sealedSide?.vault ? "Savings, pools, loans" : "Vault, savings, pools, loans", "Wallet and amount"], ["Your name", "Never on chain"]]} />
          <p className="note">{sealedSide ? <><Link href="/app/sealed">Seal some money</Link> to hide the amount. Venus stays public.</> : "Private orders come next. They cover the amounts for funds. Venus stays public."}</p>
        </section>
      </div>
      <NextStep />
      <Shortcuts />
      {deployment.funds.map((d) => <OpenWithdrawals key={d.key} fund={d} onChange={() => { f.refetch(); qc.invalidateQueries({ queryKey: ["receipts"] }); }} />)}
      <SealedRows />
      <section className="panel" data-guide="held">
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
      <RatePeek />
    </div>
  );
}
