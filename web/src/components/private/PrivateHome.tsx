"use client";
import { PRIVATE_AT } from "@/lib/nav";
import { usePrivate } from "@/lib/private";
import { toSealed } from "@/lib/sealed";
import { useSealed } from "@/lib/useSealed";
import { Leads } from "../Leads";
import { Kv, Mine, Skel } from "../ui";
import { Figure, money, OpenBar } from "./parts";

/** One question and four answers. Above them: how many of your dollars are hidden, and how many anyone can count. */
export function PrivateHome() {
  const side = usePrivate(), s = useSealed(), dollars = s.held.filter((h) => h.id === "usdt" || h.id === "usdc");
  const sum = (all: (bigint | undefined)[]) => (all.length && all.every((x) => x !== undefined) ? all.reduce<bigint>((t, x) => t + x!, 0n) : undefined);
  const hidden = sum(dollars.map((h) => h.value)), open = sum(dollars.map((h) => (h.plainBalance === undefined ? undefined : toSealed(h.plainBalance, h.places))));
  return (
    <div className="gap narrow">
      {side && <section className="cert pcert hides" data-guide="private-sums"><div className="in">
        <dl><div><dt>Hidden</dt><dd className="num"><Figure value={hidden} unit="USD" w={130} /></dd></div>
        <div><dt>Everyone can see</dt><dd className="num">{open === undefined ? <Skel w={130} /> : <Mine>{money(open)} USD</Mine>}</dd></div></dl>
        <OpenBar s={s} what="what’s hidden" />
        <p className="note">Your test USDT and USDC, sealed and plain.</p>
      </div></section>}
      <h2 className="asks">What do you want to do?</h2>
      <Leads from={PRIVATE_AT} />
      <details className="panel"><summary>What the public sees</summary>
        <p>{side ? "Only what you haven’t sealed. Anyone with your address can look it up." : "Today, everything. Anyone with your wallet address can look up each amount."}</p>
        <Kv rows={[side ? ["Sealed money", "That it’s there"] : null, [side ? "Plain fund units" : "Fund units", "Wallet and amount"], side?.vault ? ["Vault", "Wallet and amount, unless you picked Only me"] : null, [side?.vault ? "Savings, pools, loans" : "Vault, savings, pools, loans", "Wallet and amount"], ["Your name", "Never on chain"]]} />
        <p className="note">Venus and PancakeSwap always stay public.</p>
      </details>
    </div>
  );
}
