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
const GOODS: Good[] = [
  { href: "/app/markets", art: "funds", name: "Funds and bonds", text: "Money market, Shariah income and government bond funds, each made to be run by a licensed manager.", status: "Testnet", shelves: BOTH },
  { href: "/app/vault", art: "vault", name: "Stablecoin Vault", text: "One share that grows with interest. Put USDT in and take it out any time. Sealing your share comes next.", status: "Testnet", shelves: ["conv"], rate: "vault" },
  { href: "/app/markets", art: "cash", name: "Shariah Cash Vault", text: "The same simple vault for people who avoid interest. It would hold Shariah money market units.", status: "Planned", shelves: ["shariah"] },
  { href: "/app/markets", art: "order", name: "Private orders", text: "Buy and withdraw without showing the public your amount.", status: "Coming next", shelves: BOTH },
  { href: "/app/certificates", art: "prove", name: "Certificates", text: "Prove you hold enough with a yes or no. The amount never shows.", status: "Coming next", shelves: BOTH },
  { href: "/app/save", art: "save", name: "Save", text: "Lend USDC or USDT on Venus from your own wallet, and take it out any time.", status: "Testnet", shelves: ["conv"], rate: "save" },
  { href: "/app/borrow", art: "borrow", name: "Borrow", text: "Keep your savings and borrow against them. You see your limit before you sign.", status: "Testnet", shelves: ["conv"] },
  { href: "/app/loop", art: "loop", name: "Loop", text: "Save, borrow and save again. The app tells you when it would lose money.", status: "Testnet", shelves: ["conv"] },
  { href: "/app/swap", art: "swap", name: "Swap", text: "Change one stablecoin for another at a quoted price on PancakeSwap.", status: "Coming next", shelves: ["conv"] },
];

export function Products() {
  const [show, setShow] = useState<"all" | Shelf>("all");
  const { data } = useVenusRates();
  const vault = useVault();
  const rate = (g: Good) => (!data || !g.rate ? "" : g.rate === "vault" ? (vault.quiet ? " The test vault isn’t adding interest right now." : ` Venus pays ${fmtPct(data.USDT.supply)} a year today, variable.`) : ` It pays ${fmtPct(Math.min(data.USDT.supply, data.USDC.supply))} to ${fmtPct(Math.max(data.USDT.supply, data.USDC.supply))} a year today, variable.`);
  return (
    <>
      <div className="shelfbar"><Choice label="Show" value={show} onChange={setShow} options={[["all", "Everything"], ["shariah", "Shariah"], ["conv", "Conventional"]] as const} /></div>
      <div className="goods">
        {GOODS.filter((g) => show === "all" || g.shelves.includes(show)).map((g) => (
          <Link key={g.name} className="good" href={g.href}>
            <span className="pic"><Drawing svg={Art.icon[g.art]()} /></span>
            <span className="tx"><h3>{g.name}</h3><span>{g.text}{rate(g)}</span><span className="tags"><StatusTag s={g.status} />{g.shelves.map((x) => <Tag key={x}>{SHELF[x]}</Tag>)}</span></span>
          </Link>
        ))}
      </div>
    </>
  );
}
