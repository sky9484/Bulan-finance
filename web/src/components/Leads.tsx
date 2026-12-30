"use client";
import Link from "next/link";
import { LEADS, SCREENS, statusNow } from "@/lib/nav";
import { usePrivate } from "@/lib/private";
import { useRangeTrouble } from "@/lib/useRanges";
import { Icon } from "./icons";
import { Iso } from "./Marks";
import { StatusTag } from "./ui";

/** Rows that lead to other pages, each named by what you can do there. */
export function Leads({ from }: { from: string }) {
  const side = usePrivate(), out = useRangeTrouble();
  return (
    <ul className="leads" data-guide="leads">{LEADS[from].map(([href, does, says]) => {
      const n = SCREENS.find((s) => s.href === href)!;
      return <li key={href}><Link href={href}><Iso name={n.art} size={58} /><span><b>{does}{href === "/app/pools" && out > 0 && <i className="needsyou" role="img" aria-label="A price range needs a look" />}</b><small>{says}</small></span>{statusNow(n, side) === "Coming next" && <StatusTag s="Coming next" />}<Icon name="Next" /></Link></li>;
    })}</ul>
  );
}
