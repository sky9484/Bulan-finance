import type { IconName } from "@/components/icons";
import type { Status } from "@/components/ui";
import type { IsoName } from "./art";
import { SHORT } from "./brand";
import { BOTH, BOTH_NAME, bothOpen } from "./both";
import { deployment } from "./deployment";
import { SYMBOLS } from "./pools";
import { RUN_BY, SIDES, type Side } from "./products";
import { type PrivateSide, PUBLISHED, VAULT_LIVE } from "./sealed";

/** `what` is the one line that explains a screen. It shows at the top of the page, in search and before you connect. */
export type NavItem = {
  href: string; label: string; icon: IconName; art: IsoName; what: string; status: Status;
  /** Works as soon as the encrypted contracts are published. */
  sealed?: boolean;
  /** One line in the menu for a few screens that belong together. They show as tabs on the page. */
  tabs?: NavItem[];
  /** What's behind that one line, in a few words. */
  under?: string;
  /** Its tabs are two halves of one page, so the page carries the line's own name. */
  whole?: boolean;
};
const item = (href: string, label: string, icon: IconName, art: IsoName, what: string, status: Status = "Testnet"): NavItem => ({ href, label, icon, art, what, status });
const secret = (...a: Parameters<typeof item>): NavItem => ({ ...item(...a), status: "Coming next", sealed: true });
const together = (label: string, icon: IconName, art: IsoName, under: string, tabs: NavItem[]): NavItem => ({ ...tabs[0], label, icon, art, under, tabs });
const BOTH_AT = "/app/both";
/** Both open as soon as their own contracts are out, which is later than the first private ones. */
const EARN_AT = "/app/earn";
const MOON_AT = ["/app/moon", "/app/moon/family"], PAPERS_AT = "/app/papers";
/** Screens that need a contract of ours turn on by themselves once it's there. */
export const statusNow = (n: NavItem, side: PrivateSide | null): Status => ((MOON_AT.includes(n.href) ? side?.moon : n.href === PAPERS_AT ? side?.papers : n.sealed && side) || (n.href === BOTH_AT && bothOpen()) ? "Testnet" : n.status);

/** Your own money first, then what is Bulan's own, which uses both sides of the moon at once, then each side by itself. Eleven lines, so it fits a small screen without scrolling. */
export const NAV: { title: string; /** Which half of the moon, and a few words about it. */ side?: Side; /** The whole moon. */ full?: boolean; note?: string; /** One line that says enough by itself, so the menu leaves the title out. */ bare?: boolean; items: NavItem[] }[] = [
  {
    title: "Your wallet",
    items: [
      item("/app", "Home", "Portfolio", "portfolio", "Everything you own, less what you owe, and what to do next."),
      { ...together("Money", "Wallet", "wallet", "Add or send out", [
        item("/app/money", "Add money", "Add", "add", "Get free test coins, and see what any coin you have would become here."),
        item("/app/money/send", "Send money out", "Send", "send", "From your wallet to a friend, or to another wallet of yours."),
      ]), whole: true },
    ],
  },
  {
    title: SHORT,
    full: true,
    note: "Both together",
    items: [together(BOTH_NAME, "Moon", "both", "Split, fit, floor", [
        item(BOTH_AT, BOTH_NAME, "Moon", "both", "One deposit, split between DeFi and TradFi. You set the split on the moon.", BOTH ? "Testnet" : "Coming next"),
        item("/app/both/fit", "What fits", "Tune", "fit", "Say how much, for how long and what matters. Bulan does the sums and shows its working.", "Live rates"),
        item("/app/both/floor", "A floor", "Level", "floor", "Most of it grows slowly until it’s whole again. The rest can take a chance.", "Live rates"),
      ]),
      together("Earn", "Save", "vault", "Savings and payday", [
        item(EARN_AT, "Earn", "Save", "vault", "Put money in, watch it grow, and take the interest or all of it on any day."),
        secret(MOON_AT[0], "Payday", "Moon", "moon", "Your savings earn every day. At full moon everybody’s interest lands on the same night."),
        secret(MOON_AT[1], "Family", "People", "family", "Name who gets your savings if you can’t open Bulan any more."),
      ])],
  },
  {
    title: "Private",
    bare: true,
    items: [
      together("Private", "Lock", "sealed", "Sealed, proof, papers", [
        secret("/app/sealed", "Sealed money", "Lock", "sealed", `Keep ${PUBLISHED?.usdc ? "USDT, USDC" : "USDT"}${VAULT_LIVE ? ", fund units and vault shares" : " and fund units"} where the public can’t read the amount.`),
        secret("/app/certificates", "Certificates", "Certificate", "certificate", "Prove you hold enough without showing how much."),
        secret("/app/access", "Access", "Key", "access", "See which auditor asks to read your amounts, and why. Then press Share or No."),
        secret(PAPERS_AT, "Papers", "Text", "papers", "Who you are, sealed. You keep the key, and share one drawer at a time."),
      ]),
    ],
  },
  {
    title: SIDES.defi.name,
    side: "defi",
    note: "Open markets",
    items: [
      item("/app/vault", "Vaults", "Vault", "vault", "Pick a coin, put it in, and hold one share that grows with interest."),
      item("/app/yield", "Yield", "Yield", "yield", "Compare what stablecoins pay today. Lock a rate, or let it float.", "Live rates"),
      item("/app/lend", "Lend and borrow", "Save", "lend", "Lend your coins for interest, and borrow against them without selling."),
      // Kept together because these are the two that need watching. The rest can be left alone.
      together("Strategies", "Pools", "pools", "Pools and Multiply", [
        item("/app/pools", "Pools", "Pools", "pools", "Put two coins in a pool and earn a fee on every trade. No loan.", "Live rates"),
        item("/app/loop", "Multiply", "Loop", "loop", "Use a loan to save more, or to buy a coin you think will rise."),
      ]),
    ],
  },
  {
    title: SIDES.tradfi.name,
    side: "tradfi",
    note: "Traditional",
    items: [
      item("/app/markets", "Funds and bonds", "Markets", "funds", "Buy units of a fund. You earn when the unit price rises."),
      item("/app/stocks", "Stocks", "Stocks", "stocks", "Open a chart, draw on it, and check a coin’s official Shariah status.", "Live prices"),
    ],
  },
];
/** At the foot of the menu, above Security and Guides: things that help, rather than places for money. */
export const ACTIVITY: NavItem = item("/app/activity", "Activity", "Activity", "activity", "Every order and payment from your wallet, with a link to the proof.");
export const TOOLS: NavItem = item("/app/tools", "Tools", "Tools", "tools", "Choose what Bulan tells you about, and see what savings could earn in a year.");
/** Swap is a named button in the top bar of every page, because you may need another coin in the middle of anything. So it needs no line in the menu. */
export const SWAP: NavItem = item("/app/swap", "Swap", "Swap", "swap", "Change one coin for another on PancakeSwap.");
/** For fund managers, not for investors, so it isn't in the menu. Funds and bonds, More and search lead to it. */
export const MANAGER: NavItem = item("/app/manager", "Manager desk", "Manager", "manager", "Where a fund’s manager signs the unit price, and sees one total per batch.");
/** Your profile opens from your wallet in the top bar, from Settings and from Home. */
export const PROFILE: NavItem = item("/app/profile", "Profile", "Wallet", "profile", "Your name here, your two wallets, and eight things worth trying first.");
/** Settings sits in the top bar, not in the menu. */
export const SETTINGS: NavItem = item("/app/settings", "Settings", "Settings", "settings", "Colours, menu, safety and privacy. Saved on this device only.");
/** Every screen by group, with the ones that share a line in the menu laid out one by one. */
export const ALL = [...NAV.map((g) => ({ ...g, items: g.items.flatMap((n) => n.tabs ?? [n]) })), { title: "More", items: [ACTIVITY, TOOLS, SWAP, PROFILE, SETTINGS, MANAGER] }];
export const SCREENS: NavItem[] = ALL.flatMap((g) => g.items);
/** What each page behind one line is for, in a few words. They show on the tabs, so nobody has to open a page to find out. */
export const TAB_SAYS: Record<string, string> = {
  "/app/money": "Fill your wallet", "/app/money/send": "To a friend or yourself",
  [BOTH_AT]: "Split one deposit", "/app/both/fit": "Find your best match", "/app/both/floor": "Protect most of it",
  [EARN_AT]: "Take it out any day", [MOON_AT[0]]: "Interest at full moon", [MOON_AT[1]]: "Who gets your savings",
  "/app/sealed": "Hide how much you hold", "/app/certificates": "Prove you have enough", "/app/access": "Who asks to read it", [PAPERS_AT]: "Your ID, sealed",
  "/app/pools": "Earn fees on trades", "/app/loop": "Save more with a loan",
};
/** The line in the menu that leads to a screen: itself, or the one it shares. */
export const lineOf = (href: string): NavItem | undefined => NAV.flatMap((g) => g.items).find((n) => n.href === href || n.tabs?.some((t) => t.href === href));
const at = (href: string) => SCREENS.find((n) => n.href === href)!;
export const MORE: NavItem = item("/app/more", "More", "More", "more", "Every other screen, and what it’s for.");
/** Both Sides is in the middle, with DeFi on its left and TradFi on its right, like the moon. */
export const TABS: NavItem[] = [at("/app"), at("/app/vault"), lineOf(BOTH_AT)!, at("/app/markets"), MORE];
/** What the phone's tab bar has room for. */
export const SHORT_LABEL: Record<string, string> = { "/app/markets": "Funds", "/app/vault": "Vaults", [BOTH_AT]: "Both" };

/** Where people usually go once something is done: from free test coins to the vault, and from anything they earn with to their total. */
export const nextAfter = (path: string): { name: string; href: string } | null =>
  /^\/app\/money\/?$/.test(path) ? { name: "Open the vault", href: "/app/vault" } : /^\/app\/(both|earn|moon|vault|lend|loop|pools|markets|funds|swap|sealed|money\/send)/.test(path) ? { name: "See my total", href: "/app" } : null;

/** A fund's page belongs to Funds and bonds, and a pair's page to Pools. */
export const activeHref = (path: string) => (path.startsWith("/app/funds") ? "/app/markets" : path.startsWith("/app/pools") ? "/app/pools" : path.startsWith("/app/access") ? "/app/access" : path.replace(/\/$/, ""));
/** Which half of the moon a page is on, by the group it's in. Nothing for the pages that are simply yours. In daylight it colours the edge of a card. */
export const sideAt = (path: string): Side | undefined => {
  const here = activeHref(path), line = lineOf(here);
  return here === MANAGER.href ? "tradfi" : NAV.find((g) => line && g.items.includes(line))?.side;
};
/** "bnb-usdt" back to "BNB/USDT". */
const pairOfPath = (slug: string) => slug.split("-").map((x) => SYMBOLS.find((s) => s.toLowerCase() === x.toLowerCase()) ?? x.toUpperCase()).join("/");

/** The title and the one line for any address in the app. */
export function screenAt(path: string): NavItem {
  const clean = path.replace(/\/$/, "");
  const fund = deployment.funds.find((f) => clean === `/app/funds/${f.key}`);
  if (fund) return item(clean, fund.name, "Certificate", "funds", `Buy or withdraw units. ${RUN_BY}.`);
  if (clean === "/app/setup") return item(clean, "Publish", "Key", "settings", "Put our contracts on testnet from your own wallet.");
  if (clean === "/app/access/apply") return item(clean, "Become an auditor", "Key", "access", "One way in for everybody: apply for a country, and we check your licence.");
  if (clean === "/app/pools/new") return item(clean, "Create a pool", "Pools", "pools", "Pick two coins, a fee and your own price range.");
  if (clean.startsWith("/app/pools/")) return item(clean, pairOfPath(clean.slice(11)), "Pools", "pools", "Pick your prices, put both coins in, and earn a fee on every trade between them.", "Live rates");
  if (clean.startsWith("/app/funds/")) return item(clean, "Fund not found", "Certificate", "funds", "This fund isn’t part of the testnet.");
  return SCREENS.find((n) => n.href === clean) ?? MORE;
}
