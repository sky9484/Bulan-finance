import type { IconName } from "@/components/icons";
import { LIVE } from "./sealed";

/**
 * Bulan beside the two kinds of app people already know. It's a general picture of each kind, so every line is worded that way
 * and no company is named or judged. The mark is a moon: full for yes, half for partly, and an empty ring for no.
 */
export const WHY_CHECKED = "December 2026";
export type Moon = "full" | "half" | "new";
export type WhyCell = [Moon, string];
export const WHY: { cols: [string, string, string]; rows: { what: string; icon: IconName; cells: [WhyCell, WhyCell, WhyCell] }[] } = {
  cols: ["Bulan", "Fintech apps", "Web3 protocols"],
  rows: [
    { what: "Who holds your money", icon: "Wallet", cells: [["full", "You, in your own wallet"], ["new", "The company, or its bank"], ["full", "You, or a smart contract"]] },
    { what: "What you can earn on", icon: "Yield", cells: [["full", "DeFi, funds and bonds"], ["half", "Mostly savings and funds"], ["half", "Mostly on-chain rates"]] },
    { what: "Licensed funds", icon: "Bank", cells: [["half", "Units in your own wallet. Demo funds today"], ["full", "Often, inside their account"], ["half", "Mostly tokens backed by them"]] },
    { what: "Shariah", icon: "Halal", cells: [["full", "You choose, and see the ruling"], ["half", "Some offer it"], ["new", "Rarely marked"]] },
    { what: "Your amounts", icon: "Eye", cells: [LIVE ? ["full", "Sealed, if you pick Only me"] : ["half", "Public today. Sealed orders are next"], ["half", "The company sees them all"], ["new", "Everyone can see them"]] },
    { what: "Proving you have enough", icon: "Certificate", cells: [LIVE ? ["full", "A yes or no, never the number"] : ["half", "A yes or no. Coming next"], ["new", "A full statement"], ["new", "Your whole wallet"]] },
    { what: "Before you sign", icon: "Seal", cells: [["full", "Tried first, in plain words"], ["half", "Small print"], ["half", "Depends on your wallet"]] },
  ],
};
/** What each moon means, for people who can't see it. */
export const MOON_WORD: Record<Moon, string> = { full: "Yes", half: "Partly", new: "No" };
