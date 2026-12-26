/** How each product is shelved and drawn. A fund sits under Shariah only on its manager's and Shariah adviser's word. */
import type { IsoName } from "./art";

/** Bulan has two sides, like the moon: open markets run by code, and funds run by licensed managers. Both live on BNB. */
export type Side = "defi" | "tradfi";
export const SIDES: Record<Side, { name: string; what: string; art: IsoName }> = {
  defi: { name: "DeFi", what: "Open markets, straight from your wallet.", art: "vault" },
  tradfi: { name: "TradFi", what: "Traditional finance, held in the same wallet.", art: "bank" },
};

/** Who runs the demo funds today. The day a licensed manager signs, change it here and every card follows. */
export const RUN_BY = "Demo fund, run by us";

/** Units of a fund are the one thing somebody else can read. */
export const isUnits = (id: string) => id in FUND_META;
/** Who can read a sealed amount. A fund has to know who holds how much, so its manager can read units. Nobody else can read dollars or vault shares. */
export const readers = (id: string) => (isUnits(id) ? "You and the fund’s manager can read this" : "Only you can read this");

export type Shelf = "shariah" | "conv";
export const SHELF: Record<Shelf, string> = { shariah: "Shariah", conv: "Conventional" };

export const FUND_META: Record<string, { shelf: Shelf; kind: string; petals: number; emblem: "shariah" | "money" | "bond"; /** Shown as a preview, and why it isn’t open yet. */ later?: string }> = {
  "shariah-income": { shelf: "shariah", kind: "Income fund", petals: 18, emblem: "shariah" },
  "money-market": { shelf: "conv", kind: "Money market", petals: 12, emblem: "money" },
  "govt-bond": { shelf: "conv", kind: "Government bonds", petals: 8, emblem: "bond", later: "A preview. The real one opens once lawyers and a licensed manager have finished their work. Here you can try it with test money." },
};
export const fundMeta = (key: string) => FUND_META[key] ?? { shelf: "conv" as Shelf, kind: "Fund", petals: 10, emblem: "money" as const, later: undefined };
