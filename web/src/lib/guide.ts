import { lineOf, activeHref, SCREENS } from "./nav";

/** One thing to look at. `at` finds it on the page. `maybe` is for things not everyone has, like an open position. */
export type Stop = { at: string; title: string; text: string; maybe?: boolean; /** The page it's on, when that isn't the lesson's own. */ page?: string };
/** A lesson belongs to one screen. The assistant and sign-in ones can be anywhere, so they have no address. */
export type Lesson = { id: string; href?: string; name: string; basic?: boolean; stops: Stop[] };

const G = (x: string) => `[data-guide="${x}"]`;
const on = (href: string, basic: boolean, ...stops: [at: string, title: string, text: string, maybe?: boolean, page?: string][]): Lesson => ({
  id: href === "/app" ? "portfolio" : href.split("/").at(-1)!, href, basic, name: lineOf(href)?.whole ? lineOf(href)!.label : SCREENS.find((s) => s.href === href)!.label,
  stops: stops.map(([at, title, text, maybe, page]) => ({ at, title, text, ...(maybe && { maybe }), ...(page && { page }) })),
});

/** Only for a wallet with no test USDT in it. */
const FREE = [G("free-usdt"), "First, some test USDT", "It’s free. Press this and approve, and we carry on from there.", true] as [string, string, string, true];
/** The pools lesson starts on the list, and carries on where the form is. */
const PAIR = "/app/pools/bnb-usdt";

export const DOOR: Lesson = { id: "door", name: "Your account", stops: [{ at: `${G("door")}|${G("door-top")}`, title: "First, open your account", text: "Use Google, an email, MetaMask or Phantom. The wallet is yours either way. You can also look around first." }] };

/** The first six are the tour. The rest wait until someone asks. */
export const LESSONS: Lesson[] = [
  on("/app", true,
    [G("total"), "Your total", "Everything you own, less what you owe, in dollars."],
    [G("quick"), "Move your money", "Add it, send it, swap it or take it out. One press each."],
    [G("where"), "Pick where to earn", "DeFi is open markets. TradFi is funds and stocks. Both Sides splits one deposit between them."],
    [G("held"), "What you hold", "Each line is one thing you own. Press its name to open it."]),
  on("/app/money", true,
    [G("address"), "This is your address", "Send BNB testnet coins here from anywhere. Copy it, never type it."],
    [G("get"), "Free test coins", "Press a button, then approve. Start with tUSDT. It buys funds and fills the vault."],
    [G("chains"), "Any coin, from any wallet", "See what your bitcoin, SOL or other coins would become here. Real deposits open on mainnet."],
    [G("send"), "Sending money out", "What you hold is always in your own wallet. Send it to a friend, or to another wallet of yours, from here.", false, "/app/money/send"]),
  on("/app/activity", true,
    [G("history"), "Every move you make", "What you bought, put in and took out. Each line links to the public record."]),
  on("/app/tools", true,
    [G("calc"), "Try an amount", "Type one and see what a year of saving could earn at today’s rate."],
    [G("alerts"), "Let us keep an eye on it", "Bulan speaks up when an order, a price range or a loan needs you. Choose what it tells you about."]),
  on("/app/vault", true,
    [G("vault-pick"), "Pick a vault", "One card for each coin. It shows what the coin pays now, and over the last seven days."],
    [G("vault-way"), "Put in, or take out", "Choose one here. It starts on Put in."],
    [G("vault-who"), "Everyone, or only you", "Everyone goes in at once. With Only me, Zama seals your amount, and your order waits for two others.", true],
    FREE,
    [`.field:has(#vault-amt)`, "Type how much", "Max fills in all you have."],
    [G("vault-go"), "Then press this", "First you see each step in plain words. Nothing moves until you approve."],
    [G("vault-mine"), "Then watch it here", "This is your money in the vault. To get it back, choose Take out. It goes straight to your wallet."]),
  on("/app/pools", true,
    [G("pool-try"), "One line for each pair", "The best comes first. This one works with free test coins, so press it."],
    [`.rng`, "Choose your prices", "Drag either handle. You earn a fee on trades while the price is between them.", false, PAIR],
    [...FREE, PAIR],
    [G("pool-amount"), "Type one amount", "We work out the other, so both coins go in together.", false, PAIR],
    [G("pool-auto"), "Let us keep it earning", "Swipe right for auto-rebalance, or left to do it by hand. You can change it any time.", true, PAIR],
    [G("pool-go"), "Then press this", "Your place in the pool goes to your own wallet. Collect fees or take it all out from this page.", false, PAIR],
    [G("pool-mine"), "Your ranges", "Each one says if it’s earning. Press Adjust for new prices, to add more or to take some out.", true, PAIR]),
  on("/app/both", false,
    [G("both-moon"), "Drag the line", "The green half goes to DeFi, and the sand half to TradFi. The figures below follow along."],
    [G("both-way"), "Put in, change or take out", "You can move the split later, or take a part of everything back.", true],
    FREE,
    [`.field:has(#both-amt)`, "Type one amount", "It’s cut in two for you. Max fills in all you have.", true],
    [G("both-fund"), "Pick the fund", "It gets the TradFi half. The other half always goes to the Stablecoin Vault.", true],
    [G("both-go"), "Then press this", "Both halves go in together. If one can’t, neither does.", true]),
  on("/app/both/fit", false,
    [G("fit-form"), "Four answers", "How much, for how long, which side, and what matters to you. The sums change as you do."],
    [G("fit-best"), "The closest one", "What it would add, why it came first, and what could go wrong."],
    [G("fit-others"), "And the rest", "Each one says why it didn’t come first, so you can disagree.", true]),
  on("/app/both/floor", false,
    [G("floor-form"), "Set your floor", "How much, how many years, and how much of it you want back."],
    [G("floor-plan"), "Slow and bold", "The slow part grows back to your floor. The bold part goes in Bitcoin."],
    [G("floor-ends"), "How it could end", "The same plan if Bitcoin doubles, halves or goes to nothing.", true]),
  on("/app/earn", false,
    [G("earn-card"), "Your money, and what it earned", "The big number is yours today. The interest is counted by itself, so you can take only that.", true],
    FREE,
    [G("earn-form"), "Put in, or take out", "Take only the interest, a part, or everything. Any day, and nobody has to say yes.", true],
    [G("earn-longer"), "Why leave it in", "Interest you leave in earns interest too. This shows the difference."]),
  on("/app/moon", false,
    [G("moon-card"), "Your moon", "When the next payday is, what you have in it, and how full your moon is.", true],
    [G("moon-form"), "Where interest goes", "Type an amount, then choose who or what gets the interest at full moon.", true],
    [G("moon-go"), "Then press this", "Your savings stay yours. You can take them out on any day.", true],
    [G("moon-payday"), "On the night", "Anyone can press the button, and everybody gets paid at once.", true]),
  on("/app/moon/family", false,
    [G("family-form"), "Name your family", "Up to eight people, and how much each gets. Each one says yes with their own wallet.", true]),
  on("/app/papers", false,
    [G("papers"), "Who you are, sealed", "Each answer has its own drawer. You open one at a time, to one person, for one hour.", true]),
  on("/app/yield", false,
    [G("yield-ways"), "Lock a rate, or let it float", "Fixed stays the same until a date. Floating changes every day."],
    [`.yieldgrid > .panel`, "What dollars earn today", "Real rates from many apps. Press a line to see what it would pay you."]),
  on("/app/lend", false,
    [G("lend-rates"), "What each coin pays", "Save and you earn the first rate. Borrow and you pay the second."],
    [G("lend-form"), "Save before you borrow", "What you save backs your loan. Stay well under the limit, or Venus can sell it."]),
  on("/app/loop", false,
    [G("loop-try"), "One click, for real", "BTC, SOL or BNB, with free test coins. The list below it shows real rates on mainnet."],
    [`.field:has(#times), .field:has(#pairx)`, "How many times your money", "More times means bigger gains and bigger losses."],
    [`.field:has(#ifmove)`, "See it before you do it", "Slide the price. In the red part, the lender has already sold your coin.", true],
    [G("loop-auto"), "Let us look after it", "Swipe right and Bulan makes the loan smaller before Venus would sell. Swipe left to do it by hand.", true],
    [G("loop-mine"), "Your loop", "It shows the price where Venus sells. Change its size with Adjust, or close it in one press.", true]),
  on("/app/swap", false,
    [G("swap-form"), "Change one coin for another", "Pick two coins and type an amount. You see the least you can get before you approve."]),
  on("/app/markets", false,
    [G("funds"), "Each certificate is a fund", "Press one to see its price, its rules and how to buy units."],
    [G("fits"), "Not sure which?", "This table puts them side by side: what you earn from, and how fast you can leave."]),
  on("/app/stocks", false,
    [G("stock-list"), "Pick a stock", "Its chart opens. You can draw on it, and your lines stay on this device.", true],
    [G("stock-ways"), "Halal check", "The second tab shows each coin’s official Shariah status, with the meeting and date."]),
  on("/app/defi", false,
    [G("leads"), "Five ways to earn", "The calm ones come first. Pools and Multiply need watching. Press one to open it."]),
  on("/app/tradfi", false,
    [G("leads"), "Funds, or stocks", "Buy units of a fund, or read a stock’s chart and its halal check."]),
  on("/app/private", false,
    [G("private-sums"), "What’s hidden, and what isn’t", "One signature opens the hidden figure, for you alone. It costs nothing.", true],
    [G("leads"), "Pick what you want to do", "Hide money, prove you have enough, answer an auditor, or share a paper."]),
  on("/app/sealed", false,
    [`main .cert, main .panel`, "Money the public can’t count", "Seal USDT or fund units, and only a fund’s own manager can still count its units. Who you send to, and when, still shows."],
    [`[aria-label="Who can see the amount"]`, "Then buy a fund with it", "Pick Only me here. Your order waits with at least two others, and only the total opens.", false, "/app/funds/money-market"]),
  on("/app/certificates", false,
    [`main .cert, main .panel`, "Prove it without showing it", "Pick a person and a figure. They learn yes or no, never your balance."]),
  on("/app/access", false,
    [`main .cert, main .panel`, "An auditor asks, you decide", "Only auditors we accept can ask. Press Share or No. They can read, never move anything, and it ends by itself."]),
  { id: "ask", name: "The assistant", stops: [
    { at: G("ask"), title: "Ask anything", text: "It answers in plain words and can fill in a form for you. You still approve every move." },
    { at: G("search"), title: "Or find it fast", text: "Type a screen, a fund, a stock or a question." }] },
  on("/app/profile", false,
    [G("wallets"), "Two wallets, one profile", "Your BNB wallet does the work. Link a Solana one and both share this page."],
    [G("steps"), "Fill your moon", "Eight small things to try. Each one lights a part of the moon."]),
  on("/app/settings", false,
    [G("safety"), "How safe are you?", "One press turns on limits, a lock and an address book. The moon fills as you add more."],
    [G("set-tabs"), "Everything else", "Alerts, privacy, dark mode and a smaller menu. All of it stays on this device."]),
];
export const BASICS = LESSONS.filter((l) => l.basic).map((l) => l.id);
export const lessonBy = (id: string): Lesson | undefined => (id === DOOR.id ? DOOR : LESSONS.find((l) => l.id === id));
/** The lesson for the screen you're on, if it has one. */
export const lessonAt = (href: string) => LESSONS.find((l) => l.href === href) ?? LESSONS.find((l) => l.stops.some((s) => s.page === href));

/** Where someone is in the guide. A stop of -1 means they're still on the way to the screen. `to` is a page we're opening for them. */
export type Tour = { ids: string[]; at: number; stop: number; to?: string };
const pageOf = (l: Lesson, stop: number) => l.stops[stop].page ?? l.href;
/** The first thing this lesson has to show on this page. */
const firstOn = (l: Lesson, path: string) => Math.max(0, l.stops.findIndex((_, i) => pageOf(l, i) === path));
/** On its own screen, or on the other half of it, like sending on Money. */
const isHere = (l: Lesson, path: string) => l.href === activeHref(path) || (l.href === lineOf(path)?.href && l.stops.some((s) => s.page === path));
const arrive = (ids: string[], at: number, path: string): Tour => { const l = lessonBy(ids[at])!; return { ids, at, stop: !l.href ? 0 : isHere(l, path) ? firstOn(l, path) : -1 }; };
/** A lesson can spread over two pages. This opens the other one when the next thing is there. */
const go = (t: Tour, path: string): Tour => { const l = lessonBy(t.ids[t.at])!, page = pageOf(l, t.stop); return page && page !== path && l.stops.some((s) => s.page) ? { ...t, to: page } : t; };
export const begin = (ids: string[], path: string): Tour => arrive(ids, 0, path);
/** `there` says whether something is on the page right now. */
export function next(t: Tour, path: string, there: (at: string) => boolean): Tour | null {
  const { stops } = lessonBy(t.ids[t.at])!;
  for (let i = t.stop + 1; i < stops.length; i++) if (!stops[i].maybe || there(stops[i].at)) return go({ ids: t.ids, at: t.at, stop: i }, path);
  return t.at + 1 < t.ids.length ? arrive(t.ids, t.at + 1, path) : null;
}
export function back(t: Tour, path: string, there: (at: string) => boolean): Tour | null {
  const { stops } = lessonBy(t.ids[t.at])!;
  for (let i = t.stop - 1; i >= 0; i--) if (!stops[i].maybe || there(stops[i].at)) return go({ ids: t.ids, at: t.at, stop: i }, path);
  if (t.at === 0) return null;
  const before = lessonBy(t.ids[t.at - 1])!, last = before.stops.findLastIndex((s) => !s.maybe), page = pageOf(before, last);
  return { ids: t.ids, at: t.at - 1, stop: last, ...(page && page !== path && { to: page }) };
}
/** Pressing the real thing changes the page. This keeps the guide in step with wherever they are now. */
export function follow(t: Tour, path: string): Tour {
  // Its second page can live under another line of the menu, like a fund that Sealed money leads to.
  const l = lessonBy(t.ids[t.at])!, here = l.href === activeHref(path) || l.stops.some((s) => s.page === path);
  if (t.to) return t.to === path ? { ids: t.ids, at: t.at, stop: t.stop } : t;
  if (!l.href) return t;
  if (t.stop < 0) return here ? { ...t, stop: firstOn(l, path) } : t;
  if (!here) return { ...t, stop: -1 };
  // They pressed on to the lesson's other page, so the guide does too.
  const spread = l.stops.some((s) => s.page) && pageOf(l, t.stop) !== path && l.stops.some((_, i) => pageOf(l, i) === path);
  return spread ? { ...t, stop: firstOn(l, path) } : t;
}
/** What was saved, or null if it no longer makes sense. */
export function cleanTour(x: unknown): Tour | null {
  const t = x as Tour | null;
  if (!t || !Array.isArray(t.ids) || !t.ids.length || !t.ids.every((i) => lessonBy(i))) return null;
  const l = lessonBy(t.ids[t.at]);
  return l && Number.isInteger(t.stop) && t.stop >= -1 && t.stop < l.stops.length ? { ids: t.ids, at: t.at, stop: t.stop, ...(typeof t.to === "string" && { to: t.to }) } : null;
}

export type Box = { left: number; top: number; width: number; height: number };
export type Spot = { left: number; top: number; side: "right" | "left" | "below" | "above" | "over"; /** How far along that side the little arrow sits. */ tip: number };
const GAP = 18, EDGE = 12, HEAD = 76;
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
/** The window. `head` is where the bar along the top ends, because it covers whatever scrolls under it. On a phone that bar is two rows high. */
export type View = { width: number; height: number; head?: number };
/** Puts the card beside what it's talking about, never on top of it if there's any room. */
export function placeCard(hole: Box | null, card: { width: number; height: number }, view: View): Spot {
  const narrow = view.width < 700, maxLeft = Math.max(EDGE, view.width - card.width - EDGE), maxTop = Math.max(EDGE, view.height - card.height - EDGE);
  if (!hole) return { left: clamp((view.width - card.width) / 2, EDGE, maxLeft), top: narrow ? maxTop : clamp((view.height - card.height) / 2, EDGE, maxTop), side: "over", tip: 0 };
  const right = hole.left + hole.width, bottom = hole.top + hole.height, midX = hole.left + hole.width / 2, midY = hole.top + hole.height / 2;
  const fits = { right: right + GAP + card.width <= view.width - EDGE, left: hole.left - GAP - card.width >= EDGE, below: bottom + GAP + card.height <= view.height - EDGE, above: hole.top - GAP - card.height >= EDGE };
  // On a phone the card is a sheet: at the bottom, or above whatever is lit down there.
  if (narrow) {
    const left = clamp((view.width - card.width) / 2, EDGE, maxLeft), tip = clamp(midX - left, 28, card.width - 28);
    if (fits.below) return { left, top: maxTop, side: "below", tip };
    if (fits.above) return { left, top: hole.top - GAP - card.height, side: "above", tip };
    return { left, top: maxTop, side: "over", tip };
  }
  const top = clamp(midY - card.height / 2, Math.max(HEAD, view.head ?? 0), maxTop), left = clamp(midX - card.width / 2, EDGE, maxLeft);
  if (fits.right) return { left: right + GAP, top, side: "right", tip: clamp(midY - top, 28, card.height - 28) };
  if (fits.left) return { left: hole.left - GAP - card.width, top, side: "left", tip: clamp(midY - top, 28, card.height - 28) };
  if (fits.below) return { left, top: bottom + GAP, side: "below", tip: clamp(midX - left, 28, card.width - 28) };
  if (fits.above) return { left, top: hole.top - GAP - card.height, side: "above", tip: clamp(midX - left, 28, card.width - 28) };
  return { left: maxLeft, top: maxTop, side: "over", tip: 0 };
}
/** The part of a thing you can see, with a little air around it. Null when it's off the screen. */
export function lit(r: Box, view: View, air = 8): Box | null {
  const left = Math.max(5, r.left - air), top = Math.max((view.head ?? 0) + 5, r.top - air), right = Math.min(view.width - 5, r.left + r.width + air), bottom = Math.min(view.height - 5, r.top + r.height + air);
  return right - left > 12 && bottom - top > 12 ? { left, top, width: right - left, height: bottom - top } : null;
}
/** How far to scroll so that the thing and the card both fit. A wide thing goes to the top, because the card has to go under it. */
export function scrollFor(r: Box, card: { width: number; height: number }, view: View): number {
  const narrow = view.width < 700, top = (view.head ?? HEAD) + 14, room = view.height - top - (narrow ? card.height + 40 : 24), need = card.width + GAP + EDGE;
  const beside = !narrow && (r.left > need || view.width - r.left - r.width > need);
  return r.top - (beside && r.height < room ? top + (room - r.height) / 2 : top);
}
