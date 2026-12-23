import Link from "next/link";
import { NAV, SETTINGS, type NavItem } from "@/lib/nav";
import { Iso } from "./Marks";
import { StatusTag } from "./ui";

/** Every screen with the one line that explains it. */
export const ScreenGrid = ({ skip = [] }: { skip?: string[] }) => (
  <div className="screens">
    {[...NAV, { title: "This device", items: [SETTINGS] }].map((g) => ({ ...g, items: g.items.filter((n: NavItem) => !skip.includes(n.href)) })).filter((g) => g.items.length).map((g) => (
      <section key={g.title}>
        <h3>{g.title}</h3>
        <ul>{g.items.map((n) => (
          <li key={n.href}><Link href={n.href}><Iso name={n.art} size={52} /><span><b>{n.label}</b><small>{n.what}</small></span>{n.status === "Coming next" && <StatusTag s="Coming next" />}</Link></li>
        ))}</ul>
      </section>
    ))}
  </div>
);
