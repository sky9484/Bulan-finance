import Link from "next/link";
import { NAV, type NavItem } from "@/lib/nav";
import { Icon } from "./icons";
import { StatusTag } from "./ui";

/** Every screen with the one line that explains it. */
export const ScreenGrid = ({ skip = [] }: { skip?: string[] }) => (
  <div className="screens">
    {NAV.map((g) => ({ ...g, items: g.items.filter((n: NavItem) => !skip.includes(n.href)) })).filter((g) => g.items.length).map((g) => (
      <section key={g.title || "top"}>
        <h3>{g.title || "Start"}</h3>
        <ul>{g.items.map((n) => (
          <li key={n.href}><Link href={n.href}><span className="ico"><Icon name={n.icon} /></span><span><b>{n.label}</b><small>{n.what}</small></span>{n.status === "Coming next" && <StatusTag s="Coming next" />}</Link></li>
        ))}</ul>
      </section>
    ))}
  </div>
);
