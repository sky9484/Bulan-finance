import type { IsoName } from "./art";

/** Eight things worth doing first, one for each part of the moon. They're ticked by what's true on BNB Chain and on this device. No points, no prizes. */
export type StepId = "terms" | "word" | "link" | "coins" | "defi" | "fund" | "seal" | "proof";
export type FirstStep = { id: StepId; title: string; text: string; go: string; href: string; art: IsoName };
export const STEPS: readonly FirstStep[] = [
  { id: "terms", title: "Agree to the terms", text: "Five short lines, signed once.", go: "Read them", href: "/app", art: "certificate" },
  { id: "word", title: "Pick a safety word", text: "It shows in every window you sign. A copy of this site can’t know it.", go: "Pick a word", href: "/app/settings", art: "access" },
  { id: "link", title: "Link a Solana wallet", text: "One profile for both. It moves no money.", go: "Link it", href: "/app/profile#wallets", art: "profile" },
  { id: "coins", title: "Get free test coins", text: "They have no value, so you can try everything.", go: "Get some", href: "/app/money", art: "add" },
  { id: "defi", title: "Earn on the DeFi side", text: "The vault, Venus or a pool. You choose.", go: "Put some in", href: "/app/vault", art: "vault" },
  { id: "fund", title: "Hold a licensed fund", text: "The TradFi side. Conventional or Shariah.", go: "Pick a fund", href: "/app/markets", art: "funds" },
  { id: "seal", title: "Seal an amount", text: "Only you can read it, even on BNB Chain.", go: "Seal some", href: "/app/sealed", art: "sealed" },
  { id: "proof", title: "Prove it with a certificate", text: "Show you hold enough, and keep the number.", go: "Make one", href: "/app/certificates", art: "certificate" },
];
export type Done = Record<StepId, boolean>;
/** The first one that's still open, or null when the moon is full. */
export const nextStep = (d: Done): FirstStep | null => STEPS.find((s) => !d[s.id]) ?? null;
export const countDone = (d: Done) => STEPS.filter((s) => d[s.id]).length;
