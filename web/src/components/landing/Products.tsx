"use client";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Art } from "@/lib/art";
import { fmtPct } from "@/lib/format";
import { useVault } from "@/lib/useVault";
import { useVenusRates } from "@/lib/live";
import { SHELF, type Shelf } from "@/lib/products";
import { Icon } from "../icons";
import { Iso } from "../Marks";
import { Choice, Drawing, StatusTag, Tag, type Status } from "../ui";

const BOTH: Shelf[] = ["conv", "shariah"];
type Good = { href: string; art: keyof typeof Art.icon; name: string; text: string; status: Status; shelves: Shelf[]; rate?: "vault" | "save"; badge?: ReactNode; /** Left out of "Both", so that view stays on one screen. */ side?: true };
const GOODS: Good[] = [
  { href: "/app/markets", art: "funds", name: "Funds and bonds", text: "Run by licensed managers. You earn when the unit price rises.", status: "Testnet", shelves: BOTH, badge: <><Iso name="money" size={34} /><Iso name="bond" size={34} /><Iso name="shariah" size={34} /></> },
  { href: "/app/vault", art: "vault", name: "Stablecoin Vault", text: "One share that grows with interest. Take it out any time.", status: "Testnet", shelves: ["conv"], rate: "vault", badge: <Iso name="vault" size={34} /> },
  { href: "/app/yield", art: "yield", name: "Yield", text: "Fixed and floating rates across chains, side by side.", status: "Live rates", shelves: ["conv"], badge: <span className="ic"><Icon name="Yield" /></span> },
  { href: "/app/stocks?tab=halal", art: "halal", name: "Halal check", text: "Official rulings on coins, and what you do with them.", status: "Live prices", shelves: ["shariah"] },
  { href: "/app/markets", art: "cash", name: "Shariah Cash Vault", text: "The simple vault, without interest.", status: "Planned", shelves: ["shariah"], side: true },
  { href: "/app/lend", art: "save", name: "Save", text: "Lend USDC or USDT on Venus.", status: "Testnet", shelves: ["conv"], rate: "save" },
  { href: "/app/lend?do=borrow", art: "borrow", name: "Borrow", text: "Keep your savings and borrow against them.", status: "Testnet", shelves: ["conv"] },
  { href: "/app/loop", art: "loop", name: "Multiply", text: "Save, borrow and save again.", status: "Testnet", shelves: ["conv"] },
  { href: "/app/swap", art: "swap", name: "Swap", text: "One coin for another, on PancakeSwap.", status: "Testnet", shelves: ["conv"] },
];

export function Products() {
  const [show, setShow] = useState<"all" | Shelf>("all");
  const { data } = useVenusRates();
  const vault = useVault();
  const rate = (g: Good) => {
    if (!data || !g.rate) return null;
    if (g.rate === "vault") return vault.quiet ? null : fmtPct(data.USDT.supply);
    return `${fmtPct(Math.min(data.USDT.supply, data.USDC.supply))} to ${fmtPct(Math.max(data.USDT.supply, data.USDC.supply))}`;
  };
  const goods = GOODS.filter((g) => (show === "all" ? !g.side : g.shelves.includes(show)));
  const pill = (r: string) => <span className="rate"><b className="num">{r}</b> a year, variable</span>;
  return (
    <>
      <div className="head"><h2>Conventional or Shariah. You choose.</h2><Choice label="Show" value={show} onChange={setShow} options={[["all", "Both"], ["conv", "Conventional"], ["shariah", "Shariah"]] as const} /></div>
      <div className={`goods swipe n${goods.length}`}>{goods.map((g) => {
        const r = rate(g);
        return (
          <Link key={g.name} className="good" href={g.href}>
            <span className="pic"><Drawing svg={Art.icon[g.art]()} />{r && g.badge && pill(r)}</span>
            <span className="tx"><span className="top"><h3>{g.name}</h3>{g.badge && <span className="badges">{g.badge}</span>}</span><span>{g.text}{g.rate === "vault" && vault.quiet ? " No interest is being added right now." : ""}</span>{r && !g.badge && pill(r)}<span className="tags"><StatusTag s={g.status} />{g.shelves.map((x) => <Tag key={x} kind={x}>{SHELF[x]}</Tag>)}</span></span>
          </Link>
        );
      })}</div>
    </>
  );
}
