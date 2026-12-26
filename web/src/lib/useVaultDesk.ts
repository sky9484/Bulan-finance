"use client";
import { zeroAddress, zeroHash, type Address, type Hex } from "viem";
import { useAccount, useReadContract, useReadContracts } from "wagmi";
import { BATCH, type BatchState, vaultDeskAbi } from "./sealed";

/** One batch at the vault's desk. Everything here is public but `mine`, which stays sealed until you open it. */
export type VaultBatch = {
  id: bigint; state: BatchState; firstOrderAt: number; closesAt: number; closedAt: number; wallets: number; goingIn: number; goingOut: number;
  /** What a share cost people going in, and what it paid people coming out. */
  inPrice: bigint; outPrice: bigint;
  /** The only amounts that ever open. At most one of them isn't zero. */
  movedIn: bigint; movedOut: bigint;
  isIn: boolean; mine: { money?: Hex; shares?: Hex };
};
type Raw = readonly [{ firstOrderAt: number; closedAt: number; wallets: number; goingIn: number; goingOut: number; state: number; price: bigint; inPrice: bigint; outPrice: bigint; movedIn: bigint; movedOut: bigint }, number];
/** How many batches back we look for something of yours. */
const BACK = 10;
const real = (h?: Hex) => (h && h !== zeroHash ? h : undefined);

/** The batch that's open now, and the ones before it that aren't finished or still hold something of yours. */
export function useVaultDesk(desk?: Address, /** How often to look again. */ every = 6_000, /** Also while Bulan is behind another tab. */ behind = false) {
  const { address } = useAccount(), me = address ?? zeroAddress, on = !!desk, vault = { address: desk, abi: vaultDeskAbi } as const;
  const at = useReadContracts({ contracts: [{ ...vault, functionName: "current" }, { ...vault, functionName: "priceNow" }] as const, query: { enabled: on, refetchInterval: every, refetchIntervalInBackground: behind } });
  const rules = useReadContracts({ contracts: (["window", "patience", "minOrders", "minOrder"] as const).map((functionName) => ({ ...vault, functionName }) as const), query: { enabled: on, staleTime: Infinity } });
  const last = at.data?.[0].result, ids = last === undefined ? [] : Array.from({ length: Number(last < BigInt(BACK) ? last : BigInt(BACK)) }, (_, i) => last - BigInt(i));
  const q = useReadContracts({
    contracts: ids.flatMap((id) => [{ ...vault, functionName: "batch", args: [id] } as const, { ...vault, functionName: "orderOf", args: [id, me] } as const]),
    query: { enabled: on && ids.length > 0, refetchInterval: every, refetchIntervalInBackground: behind },
  });
  const batches = ids.flatMap((id, i): VaultBatch[] => {
    const r = q.data?.[i * 2]?.result as Raw | undefined, mine = q.data?.[i * 2 + 1]?.result as readonly [boolean, Hex, Hex] | undefined;
    if (!r) return [];
    const [b, closesAt] = r;
    return [{ id, state: BATCH[b.state], firstOrderAt: Number(b.firstOrderAt), closesAt: Number(closesAt), closedAt: Number(b.closedAt), wallets: Number(b.wallets), goingIn: Number(b.goingIn), goingOut: Number(b.goingOut), inPrice: b.inPrice, outPrice: b.outPrice, movedIn: b.movedIn, movedOut: b.movedOut, isIn: mine?.[0] === true, mine: mine?.[0] ? { money: real(mine[1]), shares: real(mine[2]) } : {} }];
  });
  const rule = (i: number) => (rules.data?.[i]?.result === undefined ? undefined : BigInt(rules.data[i].result as bigint | number));
  return {
    now: batches[0], past: batches.slice(1), price: at.data?.[1].result, window: rule(0), patience: rule(1), minOrders: rule(2) === undefined ? undefined : Number(rule(2)), minOrder: rule(3),
    isError: at.isError || q.isError, loading: at.isLoading || q.isLoading,
    refetch: async () => { await at.refetch(); await q.refetch(); },
  };
}

/** Which way your order at the vault went, when it still holds something of yours. That's where the page should open. */
export function useVaultWaiting(desk?: Address): "in" | "out" | undefined {
  const d = useVaultDesk(desk, 30_000), b = [d.now, ...d.past].find((x) => x?.isIn);
  return b && (b.mine.money ? "in" : "out");
}
