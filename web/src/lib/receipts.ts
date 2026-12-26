import { useEffect } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import type { Address } from "viem";

export type ReceiptKind = "Subscribed" | "RedemptionRequested" | "RedemptionSettled" | "RedemptionCancelled" | "Deposit" | "Withdraw";
export type Receipt = { id: string; kind: ReceiptKind; product: string; txHash: string; blockNumber: string; amount?: string; units?: string; nav?: string; /** Set when the amount isn’t test USDT. */ coin?: string; places?: number };
/** `next` is the page before this one, if there is one. `complete` means this page reaches the day the contracts went live. `unsure` counts spots nobody could check. */
export type ReceiptsResult = { receipts: Receipt[]; since: number | null; next: number | null; complete: boolean; unsure: number };

export const RECEIPT_LABEL: Record<ReceiptKind, string> = {
  Subscribed: "Bought units",
  RedemptionRequested: "Asked to withdraw",
  RedemptionSettled: "Withdrawal paid",
  RedemptionCancelled: "Withdrawal cancelled",
  Deposit: "Put into the vault",
  Withdraw: "Took out of the vault",
};

/** Pages read without asking: about the last week. Older ones wait for a tap. */
const AUTO = 3;

export function useReceipts(address?: Address) {
  const q = useInfiniteQuery({
    queryKey: ["receipts", address],
    enabled: !!address,
    initialPageParam: null as number | null,
    queryFn: async ({ pageParam }) => {
      const r = await fetch(`/api/receipts?address=${address}${pageParam === null ? "" : `&page=${pageParam}`}`);
      const body = (await r.json()) as ReceiptsResult & { error?: string };
      if (!r.ok) throw new Error(body.error ?? `HTTP ${r.status}`);
      return body;
    },
    getNextPageParam: (last) => last.next ?? undefined,
  });
  const pages = q.data?.pages ?? [];
  const more = q.hasNextPage && !q.isFetching && !q.isError && pages.length < AUTO;
  const { fetchNextPage } = q;
  useEffect(() => {
    if (more) void fetchNextPage();
  }, [more, fetchNextPage]);
  const last = pages.at(-1);
  return { ...q, receipts: pages.flatMap((p) => p.receipts), since: last?.since ?? null, complete: last?.complete ?? false, unsure: pages.reduce((n, p) => n + p.unsure, 0), canLookBack: q.hasNextPage && pages.length >= AUTO };
}
