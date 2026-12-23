/** How each product is shelved and drawn. A fund sits under Shariah only on its manager's and Shariah adviser's word. */
export type Shelf = "shariah" | "conv";
export const SHELF: Record<Shelf, string> = { shariah: "Shariah", conv: "Conventional" };

export const FUND_META: Record<string, { shelf: Shelf; kind: string; petals: number }> = {
  "shariah-income": { shelf: "shariah", kind: "Income fund", petals: 18 },
  "money-market": { shelf: "conv", kind: "Money market", petals: 12 },
  "govt-bond": { shelf: "conv", kind: "Government bonds", petals: 8 },
};
export const fundMeta = (key: string) => FUND_META[key] ?? { shelf: "conv" as Shelf, kind: "Fund", petals: 10 };
