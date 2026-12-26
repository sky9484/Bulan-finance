"use client";
import { useFixed, useFloating, usePicks, useTreasuries, useVaultRates } from "./live";
import type { Facts } from "./skills";
import { useVaultBook } from "./vaultBook";
import { vaultOpen, VAULTS } from "./vaults";

/** Every live rate the sums need, from the same lists the pages and the assistant use. Nothing about the wallet is in here. */
export function useRates() {
  const fixed = useFixed(), floating = useFloating(), picks = usePicks(), rates = useVaultRates(), bills = useTreasuries(), book = useVaultBook();
  const facts: Facts = { fixed: fixed.data?.markets, floating: floating.data?.pools, picks: picks.data, rates: rates.data?.rates, open: VAULTS.filter((v) => !!book[v.id] || vaultOpen(v.id)).map((v) => v.id) };
  return { facts, bills: bills.data?.pools, at: bills.data?.fetchedAt, loading: [fixed, floating, picks, rates].some((x) => x.isLoading), billsLoading: bills.isLoading, isError: rates.isError && picks.isError };
}
