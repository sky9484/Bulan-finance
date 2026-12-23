import type { IconName } from "@/components/icons";
import type { Status } from "@/components/ui";
import { deployment } from "./deployment";

/** `what` is the one line that explains a screen. It shows at the top of the page, in search and before you connect. */
export type NavItem = { href: string; label: string; icon: IconName; what: string; status: Status };
const item = (href: string, label: string, icon: IconName, what: string, status: Status = "Testnet"): NavItem => ({ href, label, icon, what, status });

export const NAV: { title: string; items: NavItem[] }[] = [
  { title: "", items: [item("/app", "Portfolio", "Portfolio", "Everything you own, less what you owe, in one place."), item("/app/halal", "Halal check", "Halal", "See the official Shariah status of a coin, and whether what you do with it involves interest.", "Live prices")] },
  {
    title: "Earn",
    items: [
      item("/app/yield", "Yield", "Yield", "Compare what stablecoins pay today. Lock a rate, or let it float.", "Live rates"),
      item("/app/vault", "Stablecoin Vault", "Vault", "Put USDT in and hold one share that grows with interest."),
      item("/app/loop", "Multiply", "Loop", "Save a coin that earns, borrow a cheaper one, and save again."),
      item("/app/pools", "Pools", "Pools", "Put two coins in a pool and earn a fee on every trade.", "Live rates"),
      item("/app/markets", "Funds and bonds", "Markets", "Buy units of a fund. You earn when the unit price rises."),
      item("/app/stocks", "Stocks", "Stocks", "Check live prices of tokenized shares, and what $5 would buy.", "Live prices"),
    ],
  },
  {
    title: "Money",
    items: [
      item("/app/add", "Add money", "Add", "Get free test tokens, or see what a coin on another chain would become."),
      item("/app/save", "Save", "Save", "Lend USDC or USDT on Venus and earn interest. Take it out any time."),
      item("/app/borrow", "Borrow", "Borrow", "Take a loan against your savings, without selling them."),
      item("/app/swap", "Swap", "Swap", "Change one stablecoin for another.", "Coming next"),
    ],
  },
  {
    title: "Privacy and records",
    items: [
      item("/app/certificates", "Certificates", "Certificate", "Prove you hold enough without showing how much.", "Coming next"),
      item("/app/access", "Access", "Key", "Let one person, like your accountant, read your amounts until a date you pick.", "Coming next"),
      item("/app/activity", "Activity", "Activity", "Every order and payment from your wallet, with a link to the proof."),
      item("/app/tools", "Tools", "Tools", "See what savings could earn in a year, and set alerts later."),
    ],
  },
  { title: "For fund managers", items: [item("/app/manager", "Manager desk", "Manager", "Where a licensed manager closes the day, pays the trustee and posts the unit price.", "Coming next")] },
];
export const SCREENS = NAV.flatMap((g) => g.items);
const at = (href: string) => SCREENS.find((n) => n.href === href)!;
export const MORE: NavItem = item("/app/more", "More", "More", "Every other screen, and what it’s for.");
export const TABS: NavItem[] = [at("/app"), at("/app/yield"), at("/app/vault"), at("/app/add"), MORE];
/** What the phone's tab bar has room for. */
export const SHORT_LABEL: Record<string, string> = { "/app/vault": "Vault", "/app/add": "Add" };

/** Fund pages belong to Funds and bonds. */
export const activeHref = (path: string) => (path.startsWith("/app/funds") ? "/app/markets" : path.replace(/\/$/, ""));

/** The title and the one line for any address in the app. */
export function screenAt(path: string): NavItem {
  const clean = path.replace(/\/$/, "");
  const fund = deployment.funds.find((f) => clean === `/app/funds/${f.key}`);
  if (fund) return item(clean, fund.name, "Certificate", `Buy or withdraw units. ${fund.market}, licensed fund manager.`);
  if (clean.startsWith("/app/funds/")) return item(clean, "Fund not found", "Certificate", "This fund isn’t part of the testnet.");
  return SCREENS.find((n) => n.href === clean) ?? MORE;
}
