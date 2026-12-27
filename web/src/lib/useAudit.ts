"use client";
import { useEffect, useMemo } from "react";
import { type Address, zeroAddress } from "viem";
import { useAccount, useReadContracts } from "wagmi";
import { type Applied, type Asked, auditAbi, type Auditor, readApplied, readAuditor, readPage } from "./audit";
import { shortAddr } from "./format";
import { knowAuditors } from "./plainly";
import { usePrivate } from "./private";

/** How many questions the contract returns in one go. */
const PAGE = 20;
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
/** Who may ask, who wants to, what this wallet was asked, and what it asked itself if it's an auditor. All of it is public. */
export function useAudit(every = 20_000, behind = false) {
  const { address } = useAccount(), me = address ?? zeroAddress, book = usePrivate()?.book, at = { address: book, abi: auditAbi } as const;
  const q = useReadContracts({
    contracts: [{ ...at, functionName: "auditors" }, { ...at, functionName: "isKeeper", args: [me] }, { ...at, functionName: "requestsFor", args: [me] }, { ...at, functionName: "requestsBy", args: [me] }, { ...at, functionName: "applications", args: [0n] }, { ...at, functionName: "notice" }] as const,
    query: { enabled: !!book, refetchInterval: every, refetchIntervalInBackground: behind },
  });
  // The book hands out twenty at a time, the newest first. Nobody may push a question out of sight by asking many more.
  const more = (i: 2 | 3) => (q.data?.[i].result?.length ?? 0) >= PAGE, skips = [1, 2, 3, 4].map((n) => BigInt(n * PAGE));
  const older = useReadContracts({ contracts: skips.flatMap((n) => [{ ...at, functionName: "earlierFor", args: [me, n] }, { ...at, functionName: "earlierBy", args: [me, n] }] as const), query: { enabled: !!book && !!address && (more(2) || more(3)), refetchInterval: every } });
  const raw = q.data?.[0].result, auditors: readonly Auditor[] = useMemo(() => (raw ?? []).map(readAuditor), [raw]), of = (who: Address) => auditors.find((a) => same(a.who, who));
  useEffect(() => knowAuditors(auditors), [auditors]);
  const pages = (i: 2 | 3): Asked[] => (address ? [...(q.data?.[i].result ?? []), ...(more(i) ? skips.flatMap((_, n) => (older.data?.[n * 2 + i - 2]?.result ?? []) as readonly Parameters<typeof readPage>[0][]) : [])].map(readPage) : []);
  const rows = q.data?.[4].result, applied: Applied[] = rows ? rows[0].map((id, i) => readApplied(id, rows[1][i])) : [], mine = address ? of(address) : undefined;
  return {
    book, auditors, applied, me: address, keeper: q.data?.[1].result === true, isAuditor: !!mine?.accepted, asked: pages(2), sent: pages(3),
    /** The country this wallet is the auditor for. */
    country: mine?.accepted ? mine.country : undefined,
    /** How many auditors a country has now. */
    inCountry: (code: string) => auditors.filter((a) => a.accepted && a.country === code).length,
    /** This wallet's newest application. */
    myApplication: address ? applied.find((a) => same(a.who, address)) : undefined,
    /** What this wallet has to look at: as the keeper every open one, and as an auditor the open ones for its own country it hasn't spoken about. */
    toDecide: applied.filter((a) => a.stage === "open"),
    toRemark: mine?.accepted ? applied.filter((a) => a.stage === "open" && a.country === mine.country && !a.remarks.some((r) => same(r.by, me))) : [],
    notice: q.data?.[5].result === undefined ? undefined : Number(q.data[5].result),
    ready: q.data?.[0].status === "success", isError: q.isError || q.data?.[0].status === "failure", refetch: q.refetch,
    /** The name we accepted them under. */
    name: (who: Address) => of(who)?.name ?? shortAddr(who),
  };
}
