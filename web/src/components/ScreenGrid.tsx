"use client";
import Link from "next/link";
import { useHelper } from "@/lib/helpers";
import { ALL, statusNow, type NavItem } from "@/lib/nav";
import { usePrivate } from "@/lib/private";
import { Iso } from "./Marks";
import { StatusTag } from "./ui";

/** Every screen with the one line that explains it. */
export function ScreenGrid({ skip = [] }: { skip?: string[] }) {
  const side = usePrivate();
  // Read here so the tag goes away as soon as Both Sides is open.
  useHelper("both");
  return (
  <div className="screens">
    {ALL.map((g) => ({ ...g, items: g.items.filter((n: NavItem) => !skip.includes(n.href)) })).filter((g) => g.items.length).map((g) => (
      <section key={g.title} data-side={"side" in g ? g.side : undefined}>
        <h3>{g.title}</h3>
        <ul>{g.items.map((n) => (
          <li key={n.href}><Link href={n.href}><Iso name={n.art} size={52} /><span><b>{n.label}</b><small>{n.what}</small></span>{statusNow(n, side) === "Coming next" && <StatusTag s="Coming next" />}</Link></li>
        ))}</ul>
      </section>
    ))}
  </div>
  );
}
