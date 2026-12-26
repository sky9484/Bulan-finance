"use client";
import Link from "next/link";
import { fmtPct } from "@/lib/format";
import { useTreasuries, useVaultRates } from "@/lib/live";
import { COIN_HOMES } from "@/lib/treasuries";
import { CoinDot } from "./CoinDot";
import { Skel, StatusTag } from "./ui";

/** What a coin earns lent out, beside what the same coin earns when it helps run its own chain. */
export function CoinHomes() {
  const q = useTreasuries(), rates = useVaultRates().data?.rates;
  return (
    <section className="panel gap s" data-guide="homes">
      <div className="sh"><h2>A better home for each coin</h2><StatusTag s="Live rates" /></div>
      <p>Few people borrow BNB or Solana, so lending them pays almost nothing. Staking pays more, because the coin helps run its own chain.</p>
      <table className="stack homes"><thead><tr><th scope="col">Coin</th><th scope="col">Lent, as our vaults do</th><th scope="col">Its better home</th><th scope="col">1,000 dollars of it adds a year</th></tr></thead>
        <tbody>{COIN_HOMES.map((h) => {
          const lent = (h.vault ? rates?.[h.vault]?.now : null) ?? (h.now.pool ? q.data?.pools[h.now.pool]?.rate : null) ?? null, better = h.next ? q.data?.pools[h.next.pool]?.rate ?? null : null, wait = q.isLoading ? <Skel /> : "—";
          return (
            <tr key={h.coin}>
              <th scope="row"><span className="coinname"><CoinDot sym={h.coin === "Bitcoin" ? "BTC" : h.coin} size={32} />{h.coin}</span></th>
              <td data-l="Lent, as our vaults do" className="num">{lent === null ? wait : fmtPct(lent)}</td>
              <td data-l="Its better home">{h.next ? <span><b className="num">{better === null ? wait : fmtPct(better)}</b><small>{h.next.how}, on {h.next.chain}</small></span> : <span><b>A fund that pays for bitcoin</b><small>We’re talking to a licensed manager. Nothing is agreed</small></span>}</td>
              <td data-l="1,000 dollars of it adds a year" className="num">{lent === null || (h.next && better === null) ? wait : h.next ? `$${((1000 * lent) / 100).toFixed(2)} → $${((1000 * better!) / 100).toFixed(2)}` : `$${((1000 * lent) / 100).toFixed(2)}`}</td>
            </tr>
          );
        })}</tbody></table>
      <p className="note">You’d still carry the coin’s own price, and the risk that the staking service fails. We’ll move a vault only after someone outside has audited it, and only into a new vault: yours never changes under you. Today you can hold those coins yourself through <Link href="/app/swap">Swap</Link> on mainnet.</p>
    </section>
  );
}
