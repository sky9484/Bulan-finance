"use client";
import Link from "next/link";
import { useState } from "react";
import { Art } from "@/lib/art";
import { fmtPct } from "@/lib/format";
import { useVault } from "@/lib/useVault";
import { useVenusRates } from "@/lib/live";
import { SHELF, type Shelf } from "@/lib/products";
import { Choice, Drawing, StatusTag, Tag, type Status } from "../ui";

const BOTH: Shelf[] = ["shariah", "conv"];
type Good = { href: string; art: keyof typeof Art.icon; name: string; text: string; status: Status; shelves: Shelf[]; rate?: "vault" | "save" };
const EARN: Good[] = [
  { href: "/app/markets", art: "funds", name: "Funds and bonds", text: "Money market, Shariah income and government bond funds, each made to be run by a licensed manager. You earn when the unit price goes up.", status: "Testnet", shelves: BOTH },
  { href: "/app/vault", art: "vault", name: "Stablecoin Vault", text: "One share that grows with interest. Put USDT in and take it out any time. Sealing your share comes next.", status: "Testnet", shelves: ["conv"], rate: "vault" },
  { href: "/app/markets", art: "cash", name: "Shariah Cash Vault", text: "The same simple vault for people who avoid interest. It would hold Shariah money market units.", status: "Planned", shelves: ["shariah"] },
  { href: "/app/save", art: "save", name: "Save", text: "Lend USDC or USDT on Venus from your own wallet, and take it out any time.", status: "Testnet", shelves: ["conv"], rate: "save" },
  { href: "/app/loop", art: "loop", name: "Loop", text: "Save, borrow and save again. The app tells you when it would lose money.", status: "Testnet", shelves: ["conv"] },
];
const MORE: Good[] = [
  { href: "/app/borrow", art: "borrow", name: "Borrow", text: "Keep your savings and borrow against them. You see your limit before you sign.", status: "Testnet", shelves: ["conv"] },
  { href: "/app/swap", art: "swap", name: "Swap", text: "Change one stablecoin for another at a quoted price on PancakeSwap.", status: "Coming next", shelves: ["conv"] },
  { href: "/app/markets", art: "order", name: "Private orders", text: "Buy and withdraw without showing the public your amount.", status: "Coming next", shelves: BOTH },
  { href: "/app/certificates", art: "prove", name: "Certificates", text: "Prove you hold enough with a yes or no.", status: "Coming next", shelves: BOTH },
];

export function Products() {
  const [show, setShow] = useState<"all" | Shelf>("all");
  const { data } = useVenusRates();
  const vault = useVault();
  const on = (g: Good) => show === "all" || g.shelves.includes(show);
  const rate = (g: Good) => {
    if (!data || !g.rate) return null;
    if (g.rate === "vault") return vault.quiet ? null : `${fmtPct(data.USDT.supply)} a year`;
    return `${fmtPct(Math.min(data.USDT.supply, data.USDC.supply))} to ${fmtPct(Math.max(data.USDT.supply, data.USDC.supply))} a year`;
  };
  const card = (g: Good) => {
    const r = rate(g);
    return (
      <Link key={g.name} className={`good ${g.shelves.length > 1 ? "both" : g.shelves[0]}`} href={g.href}>
        <span className="pic"><Drawing svg={Art.icon[g.art]()} />{r && <span className="rate"><b className="num">{r}</b> today, variable</span>}</span>
        <span className="tx"><h4>{g.name}</h4><span>{g.text}{g.rate === "vault" && vault.quiet ? " The test vault isn’t adding interest right now." : ""}</span><span className="tags"><StatusTag s={g.status} />{g.shelves.map((x) => <Tag key={x} kind={x}>{SHELF[x]}</Tag>)}</span></span>
      </Link>
    );
  };
  const earn = EARN.filter(on), more = MORE.filter(on);
  return (
    <>
      <div className="shelfbar"><Choice label="Show" value={show} onChange={setShow} options={[["all", "Show everything"], ["shariah", "Shariah"], ["conv", "Conventional"]] as const} /></div>
      <h3 className="shelfname">Ways to earn</h3>
      <div className={`goods n${earn.length}`}>{earn.map(card)}</div>
      <h3 className="shelfname">More you can do</h3>
      <div className="goods small">{more.map(card)}</div>
    </>
  );
}
