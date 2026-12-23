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
    { name: "You put USDT in", art: "put", happens: "You approve the exact amount, then deposit it. You sign both steps in your wallet.", hold: "Vault shares, called szUSDT, in your own wallet.", public: "Your wallet and the amount.", wrong: "If a step fails or you decline, your USDT stays where it was." },
    { name: "The vault keeps it", art: "vault", happens: "The test USDT sits in the vault’s contract. On testnet it isn’t lent to anyone.", hold: "The same shares. Only they can take your part out.", public: "The vault’s total and every holder’s shares.", wrong: "The contract could have a fault. It hasn’t had an outside audit." },
    { name: "Interest is added", art: "save", happens: "Our script looks up what Venus pays for USDT and adds the matching interest in test USDT.", hold: "The same number of shares, each worth a little more.", public: "Every payment, and the rate behind it.", wrong: "The script can stop. Your shares keep their value but earn nothing." },
    { name: "You take it out", art: "out", happens: "You give shares back and get USDT at that moment’s share price. There’s no queue.", hold: "USDT in your wallet.", public: "Your wallet and the amount.", wrong: "You pay only the network fee. The vault has no exit fee." },
  ],
  next: [
    { name: "You seal an amount", art: "seal", happens: "Your browser encrypts the amount before it leaves. The order waits for the daily cut-off.", hold: "A sealed order you can still cancel.", public: "That your wallet took part. Not how much.", wrong: "The amount shows once, at the moment you turn USDT private." },
    { name: "Only the total opens", art: "total", happens: "Once a day the vault opens a single figure: everyone’s orders added together.", hold: "Sealed shares in your own wallet.", public: "The day’s total.", wrong: "A day with very few orders could give one away, so that total waits." },
    { name: "Venus pays interest", art: "save", happens: "The vault lends the total on Venus in one deposit. Venus pays a rate that changes all day.", hold: "The same sealed shares, each worth a little more.", public: "The vault’s total and its share price.", wrong: "Venus could lose money on bad loans, and so would the vault." },
    { name: "You’re paid out", art: "out", happens: "Ask before the cut-off, and you’re paid when the day closes.", hold: "Sealed USDT, which you can turn back into normal USDT.", public: "The day’s total going out.", wrong: "If Venus is short of cash that day, payment waits." },
  ],
};

/** Which one fits? One row per thing people ask about. */
export const COMPARE = {
  cols: ["Funds", "Stablecoin Vault", "Save"],
  rows: [
    ["You own", "Fund units", "Vault shares", "A Venus receipt"],
    ["You earn from", "What the fund holds", "Interest at the Venus rate, added by our script on testnet", "Interest from Venus borrowers"],
    ["Taking it out", "The trustee pays you after you ask", "Any time", "Any time, while Venus has cash"],
    ["Can back a loan", "No", "No", "Yes"],
    ["Identity check", "Once, for real funds", "None on testnet", "None from us"],
    [`Fee to ${SHORT}`, "Shown before you buy, never above 1%", "None", "None"],
    ["Shariah or conventional", "Either, on the manager’s word", "Conventional", "Conventional"],
  ],
};
