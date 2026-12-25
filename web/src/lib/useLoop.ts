"use client";
import { fmtAmount } from "./format";
import type { Play } from "./leverage";
import { inDollars } from "./multiply";
import { useVenus } from "./useVenus";
import { LOOP_IDS, type LoopCoin, ONE, toUsd, VENUS_ASSETS } from "./venus";

const DIGITS: Record<LoopCoin, number> = { BTC: 8, SOL: 4, BNB: 4 }, CRUMB = ONE / 10n;
export const coinsOf = (v: bigint, c: LoopCoin) => fmtAmount(v, 18, DIGITS[c]);
export const dollars = (p: bigint) => inDollars(Number(p) / 1e18);

/** Your whole Venus account, seen as a loop. Venus counts all your loans together, so we only ever run one loop at a time. */
export function useLoop(behind = false) {
  const v = useVenus(behind), usdc = v.markets.USDC, worth = (c: LoopCoin) => toUsd(v.coins[c].supplied, v.coins[c].price);
  const held = LOOP_IDS.filter((c) => worth(c) > CRUMB);
  /** What your dollar savings may back, in dollars, before Venus can sell anything. */
  const others = VENUS_ASSETS.reduce((t, a) => { const m = v.markets[a]; return t + (m.entered ? (toUsd(m.supplied, m.price) * m.sale) / ONE : 0n); }, 0n);
  const owes = toUsd(usdc.debt, usdc.price) > CRUMB, open = (held.length ? held[0] : owes && usdc.supplied > 0n ? "USDC" : null) as Play | null;
  return { v, usdc, worth, held, others, owes, open };
}
