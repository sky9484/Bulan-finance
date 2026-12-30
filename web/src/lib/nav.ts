import type { IconName } from "@/components/icons";
import type { Status } from "@/components/ui";
import type { IsoName } from "./art";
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
  /** One line in the menu for a few screens that belong together. Two get a small switch at the top of the page. More than two hang under the first one, which leads to the others. */
  tabs?: NavItem[];
  /** Its tabs are two halves of one page, so the page carries the line's own name. */
  whole?: boolean;
};
const item = (href: string, label: string, icon: IconName, art: IsoName, what: string, status: Status = "Testnet"): NavItem => ({ href, label, icon, art, what, status });
const secret = (...a: Parameters<typeof item>): NavItem => ({ ...item(...a), status: "Coming next", sealed: true });
const together = (label: string, icon: IconName, art: IsoName, tabs: NavItem[]): NavItem => ({ ...tabs[0], label, icon, art, tabs });
const BOTH_AT = "/app/both";
/** Both open as soon as their own contracts are out, which is later than the first private ones. */
const EARN_AT = "/app/earn";
const MOON_AT = ["/app/moon", "/app/moon/family"], PAPERS_AT = "/app/papers";
/** Screens that need a contract of ours turn on by themselves once it's there. */
export const statusNow = (n: NavItem, side: PrivateSide | null): Status => ((MOON_AT.includes(n.href) ? side?.moon : n.href === PAPERS_AT ? side?.papers : n.sealed && side) || (n.href === BOTH_AT && bothOpen()) ? "Testnet" : n.status);

export const PRIVATE_AT = "/app/private";
/** Your own money first, then earning with both sides of the moon, then each side by itself, then what only you can see. Eleven lines, so it fits a small screen without scrolling. */
export const NAV: { title: string; /** Which half of the moon. */ side?: Side; /** The whole moon. */ full?: boolean; /** Lines that say enough by themselves, so the menu leaves the title out. */ bare?: boolean; items: NavItem[] }[] = [
  {
    title: "Your wallet",
    bare: true,
    items: [
      item("/app", "Home", "Portfolio", "portfolio", "Everything you own, less what you owe, and what to do next."),
      { ...together("Add and send", "Wallet", "add", [
        item("/app/money", "Add money", "Add", "add", "Get free test coins, and see what any coin you have would become here."),
        item("/app/money/send", "Send money out", "Send", "send", "From your wallet to a friend, or to another wallet of yours."),
      ]), whole: true },
    ],
  },
  {
    title: "Earn",
    full: true,
    items: [
      together("Savings and payday", "Save", "vault", [
        item(EARN_AT, "Savings", "Save", "vault", "Put money in, watch it grow, and take the interest or all of it on any day."),
        secret(MOON_AT[0], "Payday", "Moon", "moon", "Your savings earn every day. At full moon everybody’s interest lands on the same night."),
      ]),
      together(BOTH_NAME, "Moon", "both", [
        item(BOTH_AT, BOTH_NAME, "Moon", "both", "One deposit, split between DeFi and TradFi. You set the split on the moon.", BOTH ? "Testnet" : "Coming next"),
        item("/app/both/fit", "What fits", "Tune", "fit", "Say how much, for how long and what matters. Bulan does the sums and shows its working.", "Live rates"),
        item("/app/both/floor", "A floor", "Level", "floor", "Most of it grows slowly until it’s whole again. The rest can take a chance.", "Live rates"),
      ]),
    ],
  },
  {
    title: SIDES.defi.name,
    side: "defi",
    items: [
      together("Vaults and rates", "Vault", "vault", [
        item("/app/vault", "Vaults", "Vault", "vault", "Pick a coin, put it in, and hold one share that grows with interest."),
        item("/app/yield", "Rates", "Yield", "yield", "Compare what stablecoins pay today. Lock a rate, or let it float.", "Live rates"),
      ]),
      item("/app/lend", "Lend and borrow", "Save", "lend", "Lend your coins for interest, and borrow against them without selling."),
      // Kept together because these are the two that need watching. The rest can be left alone.
      together("Pools and Multiply", "Pools", "pools", [
        item("/app/pools", "Pools", "Pools", "pools", "Put two coins in a pool and earn a fee on every trade. No loan.", "Live rates"),
        item("/app/loop", "Multiply", "Loop", "loop", "Use a loan to save more, or to buy a coin you think will rise."),
      ]),
    ],
  },
  {
    title: SIDES.tradfi.name,
    side: "tradfi",
    items: [
      item("/app/markets", "Funds and bonds", "Markets", "funds", "Buy units of a fund. You earn when the unit price rises."),
      item("/app/stocks", "Stocks", "Stocks", "stocks", "Open a chart, draw on it, and check a coin’s official Shariah status.", "Live prices"),
    ],
  },
  {
    title: "Yours only",
    items: [
      together("Private and proof", "Lock", "sealed", [
        secret(PRIVATE_AT, "Private", "Lock", "sealed", "Hide your money, prove you have enough, and decide who may look."),
        secret("/app/sealed", "Sealed money", "Lock", "sealed", `Keep ${PUBLISHED?.usdc ? "USDT, USDC" : "USDT"}${VAULT_LIVE ? ", fund units and vault shares" : " and fund units"} where the public can’t read the amount.`),
        secret("/app/certificates", "Certificates", "Certificate", "certificate", "Prove you hold enough without showing how much."),
        secret("/app/access", "Access", "Key", "access", "See which auditor asks to read your amounts, and why. Then press Share or No."),
        secret(PAPERS_AT, "Papers", "Text", "papers", "Who you are, sealed. You keep the key, and share one drawer at a time."),
      ]),
      secret(MOON_AT[1], "Family", "People", "family", "Name who gets your savings if you can’t open Bulan any more."),
    ],
  },
];
/** At the foot of the menu, or behind More: things that help, rather than places for money. */
export const ACTIVITY: NavItem = item("/app/activity", "Activity", "Activity", "activity", "Every order and payment from your wallet, with a link to the proof.");
export const TOOLS: NavItem = item("/app/tools", "Tools", "Tools", "tools", "Choose what Bulan tells you about, and see what savings could earn in a year.");
/** Swap is one of the four big buttons on Home, and it opens over whatever you're doing. So it needs no line in the menu. */
export const SWAP: NavItem = item("/app/swap", "Swap", "Swap", "swap", "Change one coin for another on PancakeSwap.");
/** For fund managers, not for investors, so it isn't in the menu. Funds and bonds, More and search lead to it. */
export const MANAGER: NavItem = item("/app/manager", "Manager desk", "Manager", "manager", "Where a fund’s manager signs the unit price, and sees one total per batch.");
/** Your profile opens from your wallet in the top bar, from Settings and from Home. */
export const PROFILE: NavItem = item("/app/profile", "Profile", "Wallet", "profile", "Your name here, your two wallets, and eight things worth trying first.");
/** Settings sits at the foot of the menu, and behind More on a phone. */
export const SETTINGS: NavItem = item("/app/settings", "Settings", "Settings", "settings", "Colours, menu, safety and privacy. Saved on this device only.");
/** One page per side that leads to everything on it. The phone's tab bar opens these, and so do the two halves on Home. */
export const SIDE_HOME: Record<Side, NavItem> = {
  defi: item("/app/defi", SIDES.defi.name, "Vault", "vault", "Open markets that never close. Pick how you want to earn."),
  tradfi: item("/app/tradfi", SIDES.tradfi.name, "Markets", "funds", "Funds, bonds and stocks. Pick what you want to look at."),
};
/** Every screen by group, with the ones that share a line in the menu laid out one by one. */
export const ALL = [...NAV.map((g) => ({ ...g, items: g.items.flatMap((n) => n.tabs ?? [n]) })), { title: "More", items: [ACTIVITY, TOOLS, SWAP, PROFILE, SETTINGS, MANAGER] }];
export const SCREENS: NavItem[] = [...ALL.flatMap((g) => g.items), SIDE_HOME.defi, SIDE_HOME.tradfi];
/** The rows on a page that only leads to others: what you can do there, in the words somebody would use. */
export const LEADS: Record<string, [href: string, does: string, says: string][]> = {
  [PRIVATE_AT]: [
    ["/app/sealed", "Hide my money", "Nobody else sees how much you hold."],
    ["/app/certificates", "Prove I have enough", "Shows yes or no. Never the number."],
    ["/app/access", "Answer an auditor", "See who asks, then Share or No."],
    [PAPERS_AT, "My papers", "Your ID, sealed. Share one at a time."],
  ],
  [SIDE_HOME.defi.href]: [
    ["/app/vault", "Vaults", "Put one coin in. Take it out any day."],
    ["/app/yield", "Rates", "Compare what dollars earn today."],
    ["/app/lend", "Lend and borrow", "Earn interest, or borrow without selling."],
    ["/app/pools", "Pools", "Two coins in. Earn a fee on trades."],
    ["/app/loop", "Multiply", "Save more with a loan. Bigger risk."],
  ],
  [SIDE_HOME.tradfi.href]: [
    ["/app/markets", "Funds and bonds", "Buy units. Conventional or Shariah."],
    ["/app/stocks", "Stocks", "Charts, prices and a halal check."],
  ],
  [BOTH_AT]: [
    ["/app/both/fit", "What fits", "Four answers, and Bulan does the sums."],
    ["/app/both/floor", "A floor", "Protect most of it, and let a little run."],
  ],
};
/** The line in the menu that leads to a screen: itself, or the one it shares. */
export const lineOf = (href: string): NavItem | undefined => NAV.flatMap((g) => g.items).find((n) => n.href === href || n.tabs?.some((t) => t.href === href));
/** The page a screen hangs under, for the way back. Two that share a switch don't need one. */
export const upFrom = (href: string): NavItem | undefined => { const n = lineOf(href); return n?.tabs && n.tabs.length > 2 && n.tabs[0].href !== href ? n.tabs[0] : undefined; };
export const MORE: NavItem = item("/app/more", "More", "More", "more", "Everything in Bulan, in one place.");
/** Both Sides is in the middle, with DeFi on its left and TradFi on its right, like the moon. */
export const TABS: NavItem[] = [NAV[0].items[0], SIDE_HOME.defi, lineOf(BOTH_AT)!, SIDE_HOME.tradfi, MORE];
/** The tab that's lit on a phone. */
export const tabAt = (path: string): string => { const side = sideAt(path), line = lineOf(activeHref(path)); return side ? SIDE_HOME[side].href : TABS.find((t) => t.href === line?.href)?.href ?? MORE.href; };
/** What the phone's tab bar has room for. */
export const SHORT_LABEL: Record<string, string> = { [BOTH_AT]: "Both" };

/** Where people usually go once something is done: from free test coins to the vault, and from anything they earn with to their total. */
export const nextAfter = (path: string): { name: string; href: string } | null =>
  /^\/app\/money\/?$/.test(path) ? { name: "Open the vault", href: "/app/vault" } : /^\/app\/(both|earn|moon|vault|lend|loop|pools|markets|funds|swap|sealed|money\/send)/.test(path) ? { name: "See my total", href: "/app" } : null;

/** A fund's page belongs to Funds and bonds, and a pair's page to Pools. */
export const activeHref = (path: string) => (path.startsWith("/app/funds") ? "/app/markets" : path.startsWith("/app/pools") ? "/app/pools" : path.startsWith("/app/access") ? "/app/access" : path.replace(/\/$/, ""));
/** Which half of the moon a page is on, by the group it's in. Nothing for the pages that are simply yours. In daylight it colours the edge of a card. */
export const sideAt = (path: string): Side | undefined => {
  const here = activeHref(path), line = lineOf(here);
  return here === MANAGER.href || here === SIDE_HOME.tradfi.href ? "tradfi" : here === SIDE_HOME.defi.href ? "defi" : NAV.find((g) => line && g.items.includes(line))?.side;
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
