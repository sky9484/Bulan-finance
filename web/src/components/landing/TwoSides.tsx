"use client";
import Link from "next/link";
import { useState } from "react";
import { Art, type IsoName } from "@/lib/art";
import { fmtPct } from "@/lib/format";
import { useVenusRates } from "@/lib/live";
import { SHELF, SIDES, type Shelf, type Side } from "@/lib/products";
import { useVault } from "@/lib/useVault";
import { Icon, type IconName } from "../icons";
import { Iso } from "../Marks";
import { Choice, Drawing, StatusTag, Tag, type Status } from "../ui";

type Good = { href?: string; art: IsoName; name: string; text: string; status: Status; shelves: Shelf[]; rate?: "vault" | "save"; /** Only shown when someone asks for Shariah, so "Both" stays on one screen. */ only?: true };
const GOODS: Record<Side, Good[]> = {
  defi: [
    { href: "/app/vault", art: "vault", name: "Stablecoin Vault", text: "One share that grows with interest.", status: "Testnet", shelves: ["conv"], rate: "vault" },
    { href: "/app/yield", art: "yield", name: "Rates", text: "Lock a rate, or let it float.", status: "Live rates", shelves: ["conv"] },
    { href: "/app/lend", art: "lend", name: "Lend and borrow", text: "Earn on coins, or borrow against them.", status: "Testnet", shelves: ["conv"], rate: "save" },
    { href: "/app/loop", art: "loop", name: "Multiply", text: "Save, borrow and save again.", status: "Testnet", shelves: ["conv"] },
    { href: "/app/pools", art: "pools", name: "Pools", text: "Earn a fee on every trade.", status: "Live rates", shelves: ["conv"] },
    { href: "/app/swap", art: "swap", name: "Swap", text: "Change one coin for another.", status: "Testnet", shelves: ["conv"] },
    { art: "shariahcash", name: "Shariah Cash Vault", text: "The simple vault, without interest.", status: "Planned", shelves: ["shariah"], only: true },
  ],
  tradfi: [
    { href: "/app/funds/money-market", art: "money", name: "Money Market Fund", text: "Malaysia. Bank deposits and bills.", status: "Testnet", shelves: ["conv"] },
    { href: "/app/funds/govt-bond", art: "bond", name: "Government Bond Fund", text: "Indonesia. Loans to the government.", status: "Testnet", shelves: ["conv"] },
    { href: "/app/funds/shariah-income", art: "shariah", name: "Shariah Income Fund", text: "Malaysia. Income without interest.", status: "Testnet", shelves: ["shariah"] },
    { art: "bank", name: "Bank pools", text: "Stablecoin pools run by banks.", status: "Planned", shelves: ["conv"] },
    { href: "/app/stocks", art: "stocks", name: "Stocks", text: "Open a chart and draw on it.", status: "Live prices", shelves: ["conv", "shariah"] },
    { href: "/app/stocks?tab=halal", art: "halal", name: "Halal check", text: "Official Shariah rulings on coins.", status: "Live prices", shelves: ["shariah"] },
  ],
};
const FACTS: Record<Side, [IconName, string][]> = {
  defi: [["Code", "Run by code"], ["People", "Open to anyone"], ["Clock", "Rates move all day"]],
  tradfi: [["Bank", "Licensed managers"], ["People", "Approved investors"], ["Clock", "Priced each business day"]],
};
const ORDER: Side[] = ["defi", "tradfi"];

/** The same bend as the logo, between the two halves. It stretches with the panel, so the lines keep their weight. */
const River = () => (
  <svg viewBox="0 0 120 400" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 0H22V120C22 186 78 214 78 280V400H0Z" fill="var(--o0)" /><path d="M120 0H42V120C42 186 98 214 98 280V400H120Z" fill="var(--s0)" />
    <path d="M22 0H42V120C42 186 98 214 98 280V400H78V280C78 214 22 186 22 120Z" fill="var(--y0)" />
    <path d="M22 0V120C22 186 78 214 78 280V400M42 0V120C42 186 98 214 98 280V400" fill="none" stroke="var(--ink)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
  </svg>
);

export function TwoSides() {
  const [show, setShow] = useState<"all" | Shelf>("all");
  const [side, setSide] = useState<Side>("defi"); // a phone shows one half at a time
  const { data } = useVenusRates();
  const vault = useVault();
  const rate = (g: Good) => {
    if (!data || !g.rate || (g.rate === "vault" && vault.quiet)) return null;
    const { USDT, USDC } = data;
    return g.rate === "vault" ? fmtPct(USDT.supply) : fmtPct(Math.max(USDT.supply, USDC.supply));
  };
  return (
    <>
      <div className="head"><div><h2>Two sides of the moon.</h2><p>Open markets on one side, licensed funds on the other. One wallet holds both.</p></div><Choice label="Show" value={show} onChange={setShow} options={[["all", "Both"], ["conv", "Conventional"], ["shariah", "Shariah"]] as const} /></div>
      <div className="moon2" data-side={side}>
        <div className="sidepick" role="group" aria-label="Side of the moon">{ORDER.map((s) => <button key={s} className={s} aria-pressed={side === s} onClick={() => setSide(s)}>{SIDES[s].name}</button>)}<Drawing className="joiner" svg={Art.medal()} /></div>
        {ORDER.map((s) => {
          const goods = GOODS[s].filter((g) => (show === "all" ? !g.only : g.shelves.includes(show)));
          return (
            <section key={s} className={`half ${s}`} aria-label={SIDES[s].name}>
              <header><Iso name={SIDES[s].art} size={64} /><div><h3 className="d">{SIDES[s].name}</h3><p>{SIDES[s].what}</p></div>{s === "defi" && show !== "shariah" && <Tag kind="conv">{SHELF.conv}</Tag>}</header>
              <ul className="wares">{goods.map((g) => {
                const r = rate(g);
                const In = <><Iso name={g.art} size={46} /><span><b>{g.name}</b><small>{g.rate === "vault" && vault.quiet ? "One share. No interest is being added right now." : g.text}</small><span className="tags">{r && <span className="ratepill"><b className="num">{r}</b> a year, variable</span>}<StatusTag s={g.status} />{g.shelves.length === 1 && (s === "tradfi" || g.only) && <Tag kind={g.shelves[0]}>{SHELF[g.shelves[0]]}</Tag>}</span></span></>;
                return <li key={g.name}>{g.href ? <Link href={g.href}>{In}</Link> : <div>{In}</div>}</li>;
              })}</ul>
              {show === "shariah" && s === "defi" ? <p className="facts">The rest of this side earns interest, so it’s left out here.</p>
                : <ul className="facts">{FACTS[s].map(([i, t]) => <li key={t}><Icon name={i} />{t}</li>)}</ul>}
            </section>
          );
        })}
        <div className="river" aria-hidden="true"><River /><Drawing className="joiner" svg={Art.medal()} /></div>
      </div>
    </>
  );
}
