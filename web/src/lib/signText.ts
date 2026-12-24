import { type Address, type Hex, recoverMessageAddress } from "viem";
import { SHORT } from "./brand";

/**
 * The plain messages Bulan asks a wallet to sign. They're a second yes, from the wallet itself. They cost nothing, they move
 * nothing, and the last line of each one says so. The wallet inside Bulan signs no other text, whoever asks.
 */
export const KINDS = { terms: "Agree to the terms", out: "Sign out", open: "Open Bulan again", safety: "Change a safety setting", link: "Link a Solana wallet" } as const;
export type Kind = keyof typeof KINDS;
const END = "This is free. It moves nothing and gives no permission.";

export function textFor(kind: Kind, me: Address, lines: readonly string[], at = new Date()): string {
  return [`${SHORT}: ${KINDS[kind]}`, "", ...lines, "", `Wallet: ${me}`, `Time: ${at.toISOString()}`, "", END].join("\n");
}
/** Reads such a message back. Null when it isn't one of ours, line for line. */
export function readText(text: string): { kind: Kind; title: string; lines: string[]; wallet: Address } | null {
  const l = text.split("\n"), kind = (Object.keys(KINDS) as Kind[]).find((k) => l[0] === `${SHORT}: ${KINDS[k]}`);
  if (!kind || l.length < 8 || l.length > 24 || text.length > 2000 || l[1] !== "" || l.at(-5) !== "" || l.at(-2) !== "" || l.at(-1) !== END) return null;
  const wallet = /^Wallet: (0x[0-9a-fA-F]{40})$/.exec(l.at(-4)!), time = /^Time: \d{4}-\d\d-\d\dT[\d:.]+Z$/.test(l.at(-3)!);
  return wallet && time ? { kind, title: KINDS[kind], lines: l.slice(2, -5), wallet: wallet[1] as Address } : null;
}
/** Did this very wallet sign this very text? */
export const signedBy = (me: Address, message: string, signature: Hex): Promise<boolean> => recoverMessageAddress({ message, signature }).then((a) => a.toLowerCase() === me.toLowerCase(), () => false);
