"use client";
import { useEffect, useMemo } from "react";
import { type Address, type Hex, zeroAddress } from "viem";
import { useAccount, useReadContracts } from "wagmi";
import { deployment } from "./deployment";
import { DRAWERS, papersAbi, readFile } from "./papers";
import { knowCheckers, knowDrawers } from "./plainly";
import { usePrivate } from "./private";
import type { Book } from "./useSealed";

/** On testnet the wallet that runs the investor list plays the licensed checker. */
export const CHECKER: Address | undefined = deployment.roles?.deployer ?? deployment.roles?.manager;
/** The five drawers as things somebody can be asked to share, next to their sealed balances. */
export function useDrawers(): (Book & { drawer: (typeof DRAWERS)[number]["id"] })[] {
  const at = usePrivate()?.papers, raw = useReadContracts({ contracts: [{ address: at, abi: papersAbi, functionName: "drawers" }] as const, query: { enabled: !!at, staleTime: Infinity } }).data?.[0].result;
  useEffect(() => { if (raw) knowDrawers(raw); }, [raw]);
  return useMemo(() => (raw ?? []).map((token, i) => ({ id: `paper-${DRAWERS[i].id}`, drawer: DRAWERS[i].id, name: DRAWERS[i].what, unit: "", dollar: "USDT", token, plain: token, places: 0 })), [raw]);
}
export type Someone = { who: Address; file: ReturnType<typeof readFile>; until: number; values: readonly Hex[] };
/** Your own papers, and the people who asked this wallet to look at theirs. Only a fingerprint, dates and who checked are public. */
export function usePapers(every = 12_000) {
  const { address } = useAccount(), me = address ?? zeroAddress, at = usePrivate()?.papers, papers = { address: at, abi: papersAbi } as const, drawers = useDrawers();
  const own = useReadContracts({ contracts: [{ ...papers, functionName: "isChecker", args: [me] }, { ...papers, functionName: "askedOf", args: [me] }, { ...papers, functionName: "isChecker", args: [CHECKER ?? zeroAddress] }] as const, query: { enabled: !!at && !!address, refetchInterval: every } });
  const asking = own.data?.[1].result ?? [], who = address ? [address, ...asking] : [], width = 2 + DRAWERS.length;
  const q = useReadContracts({ contracts: who.flatMap((w) => [{ ...papers, functionName: "fileOf", args: [w] }, { ...papers, functionName: "checkedUntil", args: [w] }, ...DRAWERS.map((_, i) => ({ ...papers, functionName: "valueOf", args: [w, i] }) as const)] as const), query: { enabled: !!at && who.length > 0, refetchInterval: every } });
  const people = who.flatMap((w, n): Someone[] => { const cell = (i: number) => q.data?.[n * width + i]?.result as never, file = cell(0) as Parameters<typeof readFile>[0] | undefined; return file ? [{ who: w, file: readFile(file), until: Number(cell(1) ?? 0), values: DRAWERS.map((_, i) => cell(2 + i) as Hex) }] : []; });
  const isChecker = own.data?.[0].result === true, trusted = own.data?.[2].result === true;
  useEffect(() => knowCheckers(trusted && CHECKER ? [CHECKER] : []), [trusted]);
  return { at, drawers, isChecker, checker: trusted ? CHECKER : undefined, mine: people.find((p) => p.who === address), asking: people.filter((p, i) => i > 0 && p.file.putAt > 0 && p.file.checker.toLowerCase() === me.toLowerCase()), ready: !!q.data, isError: own.isError || q.isError, refetch: async () => { await own.refetch(); await q.refetch(); } };
}
