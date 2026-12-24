/** How each product is shelved and drawn. A fund sits under Shariah only on its manager's and Shariah adviser's word. */
import type { IsoName } from "./art";

/** Bulan has two sides, like the moon: open markets run by code, and funds run by licensed managers. Both live on BNB. */
export type Side = "defi" | "tradfi";
export const SIDES: Record<Side, { name: string; what: string; art: IsoName }> = {
  defi: { name: "DeFi", what: "Open markets, straight from your wallet.", art: "vault" },
  tradfi: { name: "TradFi", what: "Traditional finance, held in the same wallet.", art: "bank" },
};

export type Shelf = "shariah" | "conv";
export const SHELF: Record<Shelf, string> = { shariah: "Shariah", conv: "Conventional" };

export const FUND_META: Record<string, { shelf: Shelf; kind: string; petals: number; emblem: "shariah" | "money" | "bond" }> = {
  "shariah-income": { shelf: "shariah", kind: "Income fund", petals: 18, emblem: "shariah" },
  "money-market": { shelf: "conv", kind: "Money market", petals: 12, emblem: "money" },
  "govt-bond": { shelf: "conv", kind: "Government bonds", petals: 8, emblem: "bond" },
};
export const fundMeta = (key: string) => FUND_META[key] ?? { shelf: "conv" as Shelf, kind: "Fund", petals: 10, emblem: "money" as const };
