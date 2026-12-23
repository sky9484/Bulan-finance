/**
 * Why use Bulan when Pendle and Aave exist. Read from their public pages and market lists on the date below.
 * Say what each one is for, and keep every line checkable: no claim that a rival lacks something unless we looked.
 */
export const WHY_CHECKED = "24 December 2026";
export const WHY: { cols: [string, string, string]; rows: [string, string, string, string][] } = {
  cols: ["Bulan", "Pendle", "Aave"],
  rows: [
    ["Best at", "Funds, vaults and rates in one place", "Fixing a rate, and trading it", "Lending and borrowing"],
    ["Funds and bonds", "Buy the units yourself. A demo on testnet today", "Trade the rate on tokens backed by them", "Borrow against them, if the issuer approves you"],
    ["Shariah side", "Yes, beside conventional", "None in its live markets", "None. It lends for interest"],
    ["Your amounts", "Public today. Sealed next", "Public", "Public"],
  ],
};
