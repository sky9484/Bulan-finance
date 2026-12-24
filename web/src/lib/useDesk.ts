"use client";
import { zeroAddress, zeroHash, type Address, type Hex } from "viem";
import { useAccount, useReadContract, useReadContracts } from "wagmi";
import { BATCH, deskAbi, type BatchState } from "./sealed";

export type Batch = { id: bigint; state: BatchState; firstOrderAt: number; closesAt: number; closedAt: number; wallets: number; total: bigint; isIn: boolean; /** Your own order, still sealed. */ mine?: Hex };
/** How many batches back we look for something of yours. */
const BACK = 10;
type Raw = readonly [number, { firstOrderAt: number; closedAt: number; wallets: number; openedTotal: bigint }, number];

/** One desk: the batch that's open now, and the ones before it that aren't finished or still hold something of yours. */
export function useDesk(desk?: Address) {
  const { address } = useAccount(), me = address ?? zeroAddress, on = !!desk;
  const at = useReadContract({ address: desk, abi: deskAbi, functionName: "currentBatchId", query: { enabled: on, refetchInterval: 6_000 } });
  const rules = useReadContracts({ contracts: (["window", "patience", "minOrders", "minOrder"] as const).map((functionName) => ({ address: desk, abi: deskAbi, functionName }) as const), query: { enabled: on, staleTime: Infinity } });
  const ids = at.data === undefined ? [] : Array.from({ length: Number(at.data < BigInt(BACK) ? at.data : BigInt(BACK)) }, (_, i) => at.data! - BigInt(i));
  const q = useReadContracts({
    contracts: ids.flatMap((id) => [
      { address: desk, abi: deskAbi, functionName: "batchInfo", args: [id] } as const,
      { address: desk, abi: deskAbi, functionName: "isIn", args: [id, me] } as const,
      { address: desk, abi: deskAbi, functionName: "deposits", args: [id, me] } as const,
    ]),
    query: { enabled: on && ids.length > 0, refetchInterval: 6_000 },
  });
  const batches = ids.flatMap((id, i): Batch[] => {
    const r = q.data?.[i * 3]?.result as Raw | undefined, mine = q.data?.[i * 3 + 2]?.result as Hex | undefined;
    return r ? [{ id, state: BATCH[r[0]], firstOrderAt: Number(r[1].firstOrderAt), closesAt: Number(r[2]), closedAt: Number(r[1].closedAt), wallets: Number(r[1].wallets), total: r[1].openedTotal, isIn: q.data?.[i * 3 + 1]?.result === true, mine: mine && mine !== zeroHash ? mine : undefined }] : [];
  });
  const rule = (i: number) => (rules.data?.[i]?.result === undefined ? undefined : BigInt(rules.data[i].result as bigint | number));
  return {
    now: batches[0], past: batches.slice(1), window: rule(0), patience: rule(1), minOrders: rule(2) === undefined ? undefined : Number(rule(2)), minOrder: rule(3),
    isError: at.isError || q.isError, loading: at.isLoading || q.isLoading,
    refetch: async () => { await at.refetch(); await q.refetch(); },
  };
}
