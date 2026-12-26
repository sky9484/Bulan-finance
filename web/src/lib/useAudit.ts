"use client";
import { useEffect } from "react";
import { type Address, zeroAddress } from "viem";
import { useAccount, useReadContracts } from "wagmi";
import { type Asked, auditAbi, type Auditor, readPage } from "./audit";
import { shortAddr } from "./format";
import { knowAuditors } from "./plainly";
import { usePrivate } from "./private";

const NOBODY: readonly Auditor[] = [];
/** Who may ask, what this wallet was asked, and what it asked itself if it's an auditor. All of it is public. */
export function useAudit(every = 20_000, behind = false) {
  const { address } = useAccount(), me = address ?? zeroAddress, book = usePrivate()?.book, at = { address: book, abi: auditAbi } as const;
  const q = useReadContracts({
    contracts: [{ ...at, functionName: "auditors" }, { ...at, functionName: "isKeeper", args: [me] }, { ...at, functionName: "requestsFor", args: [me] }, { ...at, functionName: "requestsBy", args: [me] }] as const,
    query: { enabled: !!book, refetchInterval: every, refetchIntervalInBackground: behind },
  });
  const auditors = q.data?.[0].result ?? NOBODY, of = (who: Address) => auditors.find((a) => a.who.toLowerCase() === who.toLowerCase());
  useEffect(() => knowAuditors(auditors), [auditors]);
  const pages = (i: 2 | 3): Asked[] => (address ? (q.data?.[i].result ?? []).map(readPage) : []);
  return {
    book, auditors, me: address, keeper: q.data?.[1].result === true, isAuditor: !!address && !!of(address)?.accepted, asked: pages(2), sent: pages(3),
    ready: q.data?.[0].status === "success", isError: q.isError || q.data?.[0].status === "failure", refetch: q.refetch,
    /** The name we accepted them under. */
    name: (who: Address) => of(who)?.name ?? shortAddr(who),
  };
}
