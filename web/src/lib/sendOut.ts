import { type Address, isAddress, parseAbi } from "viem";
import { deployment } from "./deployment";
import { isKnown, nameOf } from "./plainly";
import { FEE_ROOM } from "./swap";
import { VENUS, VENUS_DECIMALS } from "./venus";

/** The coins on the Add money page, and where each one lives. Test BNB has no contract: it's what fees are paid in. */
export const SENDABLE = {
  tBNB: { at: null, decimals: 18 },
  tUSDT: { at: deployment.stable, decimals: 18 },
  USDC: { at: VENUS.USDC.underlying, decimals: VENUS_DECIMALS },
  USDT: { at: VENUS.USDT.underlying, decimals: VENUS_DECIMALS },
} as const satisfies Record<string, { at: Address | null; decimals: number }>;
export type Sendable = keyof typeof SENDABLE;
export const SENDABLES = Object.keys(SENDABLE) as Sendable[];
export const transferAbi = parseAbi(["function transfer(address to, uint256 amount) returns (bool)"]);

/** The most of a coin that can leave. A little test BNB stays behind to pay the network fee. */
export const mostOf = (coin: Sendable, held: bigint) => (coin === "tBNB" ? (held > FEE_ROOM ? held - FEE_ROOM : 0n) : held);

/** Money sent to the wrong place can't come back, so every address is checked before anyone is asked to sign. */
export function checkTo(text: string, me?: string): { to: Address } | { problem: string } | null {
  const t = text.trim();
  if (!t) return null;
  if (!/^0x[0-9a-fA-F]{40}$/.test(t)) return { problem: "That isn’t a full wallet address. It starts with 0x and has 42 characters." };
  // An address in capitals and small letters carries its own check, so one wrong character shows.
  if (!isAddress(t)) return { problem: "One character in that address is wrong. Copy it again." };
  if (/^0x0{36}/.test(t)) return { problem: "Nobody can open that address, so the money would be lost." };
  if (me && t.toLowerCase() === me.toLowerCase()) return { problem: "That’s your own wallet." };
  if (isKnown(t)) return { problem: `That’s a contract, ${nameOf(t)}. Coins sent there would be stuck.` };
  return { to: t as Address };
}
/** Real contracts only. A wallet that has borrowed some code for itself (EIP-7702) is still a wallet. */
export const isContract = (code: string | undefined) => !!code && code !== "0x" && !code.toLowerCase().startsWith("0xef0100");
