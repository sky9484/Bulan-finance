import type { IconName } from "@/components/icons";

/** `next` marks a page that explains a feature we haven't shipped yet. */
export type NavItem = { href: string; label: string; icon: IconName; next?: boolean };
export const NAV: { title: string; items: NavItem[] }[] = [
  { title: "", items: [{ href: "/app", label: "Portfolio", icon: "Portfolio" }] },
  {
    title: "Invest",
    items: [
      { href: "/app/markets", label: "Markets", icon: "Markets" },
      { href: "/app/vault", label: "Stablecoin Vault", icon: "Vault" },
      { href: "/app/stocks", label: "Stocks", icon: "Stocks" },
      { href: "/app/certificates", label: "Certificates", icon: "Certificate", next: true },
    ],
  },
  {
    title: "Money",
    items: [
      { href: "/app/add", label: "Add money", icon: "Add" },
      { href: "/app/save", label: "Save", icon: "Save" },
      { href: "/app/borrow", label: "Borrow", icon: "Borrow" },
      { href: "/app/loop", label: "Loop", icon: "Loop" },
      { href: "/app/swap", label: "Swap", icon: "Swap", next: true },
    ],
  },
  {
    title: "Records",
    items: [
      { href: "/app/activity", label: "Activity", icon: "Activity" },
      { href: "/app/access", label: "Access", icon: "Key", next: true },
      { href: "/app/tools", label: "Tools", icon: "Tools" },
    ],
  },
  { title: "For fund managers", items: [{ href: "/app/manager", label: "Manager desk", icon: "Manager", next: true }] },
];
export const TABS: NavItem[] = [
  { href: "/app", label: "Portfolio", icon: "Portfolio" },
  { href: "/app/markets", label: "Markets", icon: "Markets" },
  { href: "/app/add", label: "Add", icon: "Add" },
  { href: "/app/save", label: "Save", icon: "Save" },
  { href: "/app/more", label: "More", icon: "More" },
];
/** Fund pages belong to Markets. */
export const activeHref = (path: string) => (path.startsWith("/app/funds") ? "/app/markets" : path.replace(/\/$/, ""));
