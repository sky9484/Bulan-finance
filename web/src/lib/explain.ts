import { SHORT } from "./brand";

/** What each kind of fund does, in general terms. The testnet funds are demos and hold nothing. */
export type FundInfo = { holds: string; earns: string; falls: string; suits: string };
export const FUND_INFO: Record<string, FundInfo> = {
  "money-market": {
    holds: "Short-term bank deposits and bills.",
    earns: "The deposits pay interest, and the unit price creeps up.",
    falls: "Rarely, and usually by little. It isn’t a bank deposit, so nothing guarantees the price.",
    suits: "Money you may need soon.",
  },
  "shariah-income": {
    holds: "Sukuk and Islamic deposits, chosen under a Shariah adviser.",
    earns: "Profit from the sukuk goes into the unit price.",
    falls: "Yes. Sukuk prices drop when market rates rise or an issuer gets into trouble.",
    suits: "Money you can leave for a year or more.",
  },
  "govt-bond": {
    holds: "Bonds issued by a government, here Indonesia’s.",
    earns: "The bonds pay a fixed amount, which goes into the unit price.",
    falls: "Yes. Bond prices drop when market rates rise, and a weaker rupiah lowers the value in dollars.",
    suits: "Money you can leave through a few ups and downs.",
  },
};

export type Stage = { name: string; art: "seal" | "batch" | "total" | "units" | "put" | "vault" | "save" | "out"; happens: string; hold: string; public: string; wrong: string };
export const VAULT_TOUR: Record<"today" | "next", Stage[]> = {
  today: [
    { name: "You put USDT in", art: "put", happens: "You approve the amount, then deposit it.", hold: "Vault shares in your own wallet.", public: "Your wallet and the amount.", wrong: "If a step fails, your USDT stays where it was." },
    { name: "The vault keeps it", art: "vault", happens: "It sits in the vault’s contract. On testnet it isn’t lent out.", hold: "The same shares. Only they can take it out.", public: "The total, and every holder’s shares.", wrong: "The contract could have a fault. No outside audit yet." },
    { name: "Interest is added", art: "save", happens: "Our team pays in test USDT, at the rate Venus pays.", hold: "The same shares, each worth a little more.", public: "Every payment, and the rate behind it.", wrong: "Our team can stop. Then your shares earn nothing." },
    { name: "You take it out", art: "out", happens: "You give shares back and get USDT at once.", hold: "USDT in your wallet.", public: "Your wallet and the amount.", wrong: "Only the network fee applies. There’s no exit fee." },
  ],
  next: [
    { name: "You seal an amount", art: "seal", happens: "Your browser encrypts it. It joins a batch that stays open for five minutes.", hold: "A sealed order. You can still take it back.", public: "That your wallet took part, and which way. Not how much.", wrong: "An amount shows once, when you first turn USDT private." },
    { name: "Both ways meet", art: "total", happens: "People going in pay the people coming out, still sealed. Only the difference opens.", hold: "Sealed shares in your own wallet.", public: "One figure for the whole batch.", wrong: "Too few orders could give one away, so it waits for three wallets." },
    { name: "Interest is added", art: "save", happens: "Our team pays in test USDT, at the rate Venus pays. Sealed shares earn the same as plain ones.", hold: "The same sealed shares, worth a little more.", public: "The vault’s total and its share price.", wrong: "Our team can stop. Then your shares earn nothing." },
    { name: "You take it out", art: "out", happens: "Send sealed shares to the next batch, and collect sealed USDT when it closes.", hold: "Sealed USDT, which you can turn back.", public: "That your wallet took part, and which way.", wrong: "If nobody else joins, your batch waits. You can leave it any time." },
  ],
};

/** The same trip through a vault that lends on Venus by itself. */
export const lendTour = (coin: string): Stage[] => [
  { name: `You put ${coin} in`, art: "put", happens: "You approve the amount, then deposit it.", hold: "Vault shares in your own wallet.", public: "Your wallet and the amount.", wrong: `If a step fails, your ${coin} stays where it was.` },
  { name: "The vault lends it", art: "vault", happens: "In the same transaction it goes to Venus, where borrowers pay to use it.", hold: "The same shares. Only they can take it out.", public: "The total, and every holder’s shares.", wrong: "A fault in Venus’s code or in ours. Nobody outside has audited ours yet." },
  { name: "Interest adds up", art: "save", happens: "Borrowers pay it all the time. Nobody has to add it by hand.", hold: "The same shares, each worth a little more.", public: "The rate, and the share price.", wrong: "The rate moves with demand. It can drop close to zero." },
  { name: "You take it out", art: "out", happens: `You give shares back and get ${coin} at once.`, hold: `${coin} in your wallet.`, public: "Your wallet and the amount.", wrong: "If borrowers hold almost everything, you may have to wait." },
];

/** The private way through a vault that lends by itself. */
export const sealedTour = (coin: string): Stage[] => VAULT_TOUR.next.map((s, i) => (i === 2
  ? { ...lendTour(coin)[2], happens: "Borrowers on Venus pay it all the time. Sealed shares earn the same as plain ones.", hold: "The same sealed shares, worth a little more.", public: "The vault’s total and its share price." }
  : (Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v.replaceAll("USDT", coin)])) as Stage)));

/** Which one fits? One row per thing people ask about. */
export const COMPARE = {
  cols: ["Funds", "Vaults", "Save"],
  rows: [
    ["You own", "Fund units", "Vault shares", "A Venus receipt"],
    ["You earn from", "What the fund holds", "Interest from Venus borrowers. In the Stablecoin Vault, our team adds it on testnet", "Interest from Venus borrowers"],
    ["Taking it out", "The trustee pays you after you ask", "Any time", "Any time, while Venus has cash"],
    ["Can back a loan", "No", "No", "Yes"],
    ["Identity check", "Once, for real funds", "None on testnet", "None from us"],
    [`Fee to ${SHORT}`, "Shown before you buy, never above 1%", "None", "None"],
    ["Shariah or conventional", "Either, on the manager’s word", "Conventional", "Conventional"],
  ],
};
