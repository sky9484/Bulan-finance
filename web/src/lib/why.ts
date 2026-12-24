import { LIVE } from "./sealed";

/**
 * Bulan beside the two kinds of app people already know. It's a general picture of each kind, so every line is worded that way
 * and no company is named or judged.
 */
export const WHY_CHECKED = "December 2026";
export const WHY: { cols: [string, string, string]; rows: [string, string, string, string][] } = {
  cols: ["Bulan", "Fintech apps", "Web3 protocols"],
  rows: [
    ["Best at", "Funds, vaults and on-chain rates in one place", "Everyday money, cards and licensed funds", "On-chain lending, trading and fixed rates"],
    ["Who holds your money", "You do, in your own wallet", "Usually the company, or a bank it works with", "You do, or a smart contract"],
    ["Licensed funds", "Buy the units yourself. A demo on testnet today", "Often, inside the company’s own account", "Mostly tokens backed by them"],
    ["Shariah option", "Yes. You choose", "Some offer one", "Rarely marked"],
    ["Your amounts", LIVE ? "Sealed, if you pick Private" : "Public today. Sealed orders are being built", "Hidden from the public, seen by the company", "Public"],
  ],
};
