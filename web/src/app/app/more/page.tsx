import Link from "next/link";
import { PageHead } from "@/components/PageHead";
import { Icon } from "@/components/icons";
import { NAV, TABS } from "@/lib/nav";

export default function MorePage() {
  const items = NAV.flatMap((g) => g.items).filter((n) => !TABS.some((t) => t.href === n.href));
  return (
    <div className="gap">
      <PageHead title="More" />
      <nav className="act" aria-label="More pages">{items.map((n) => <Link key={n.href} href={n.href}><Icon name={n.icon} /><span>{n.label}{n.next && <small>Coming next</small>}</span></Link>)}</nav>
    </div>
  );
}
