"use client";
import { useAssets, useCoins } from "./live";
import { type Coin3, isBnb } from "./pool3";
import { spotOf, worthOf } from "./ranges";
import { useMyRanges } from "./usePool3";

/** What one coin costs in dollars today, from market prices. Undefined for a coin we have no price for, such as one somebody pasted. */
export function useUsd() {
  const assets = useAssets(), coins = useCoins();
  return (c: Coin3): number | undefined => (!c.known ? undefined : c.like === "usd" ? 1 : ((isBnb(c) ? assets.data?.quotes : coins.data?.quotes)?.find((q) => q.ticker === c.sym)?.price ?? undefined));
}
/** Every price range in this wallet with its worth in dollars, at 18 decimals like the rest of the portfolio. */
export function useRangeWorth() {
  const r = useMyRanges(), usd = useUsd();
  const all = (r.data?.all ?? []).map((h) => ({ h, worth: worthOf(h, usd) }));
  return { all, total: all.reduce((t, x) => t + (x.worth ?? 0n), 0n), ready: r.data !== undefined, isError: r.isError && r.data === undefined };
}
/** How many ranges need a look, because the price is nearly out or already gone. */
export const useRangeTrouble = () => (useMyRanges().data?.all ?? []).filter((h) => spotOf(h) !== "in").length;
