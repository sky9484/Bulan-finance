"use client";
import { useQuery } from "@tanstack/react-query";
import type { Address } from "viem";
import { usePublicClient } from "wagmi";
import { erc20Abi } from "./abi";
import { useHelper } from "./helpers";
import { ONE_CLICK } from "./leverage";
import { useWho } from "./look";
import { amountOf, coinsListed, isDust, nameOf, spendersListed } from "./plainly";
import { MANAGER, managerAbi } from "./pool3";
import type { Call } from "./useTx";
import { COMPTROLLER, comptrollerAbi } from "./venus";
import { CHAIN } from "./wagmi";

/** Something that may still act for this wallet, and the request that ends it. */
export type Permission = { id: string; who: string; may: string; end: Call };

/**
 * Every permission this wallet still gives to the contracts Bulan works with. Bulan asks for exact amounts, so there's usually
 * nothing left over. A step somebody declined halfway can leave one behind.
 */
export function usePermissions() {
  const me = useWho(), client = usePublicClient({ chainId: CHAIN.id }), helper = useHelper("ranges"), loops = useHelper("loops"), both = useHelper("both");
  return useQuery({
    queryKey: ["permissions", me, helper, loops, both],
    enabled: !!client && !!me,
    staleTime: 15_000,
    queryFn: async (): Promise<Permission[]> => {
      const c = client!, who = me!, pairs = coinsListed().flatMap((coin) => spendersListed().filter((s) => s !== coin).map((spender) => ({ coin, spender })));
      const [left, moves, borrows, trims] = await Promise.all([
        c.multicall({ contracts: pairs.map(({ coin, spender }) => ({ address: coin, abi: erc20Abi, functionName: "allowance", args: [who, spender] }) as const), batchSize: 8192 }),
        helper ? c.readContract({ address: MANAGER, abi: managerAbi, functionName: "isApprovedForAll", args: [who, helper] }) : false,
        c.readContract({ address: COMPTROLLER, abi: comptrollerAbi, functionName: "approvedDelegates", args: [who, ONE_CLICK] }),
        loops ? c.readContract({ address: COMPTROLLER, abi: comptrollerAbi, functionName: "approvedDelegates", args: [who, loops] }) : false,
      ]);
      return [
        ...pairs.flatMap(({ coin, spender }, i): Permission[] => {
          const amount = left[i].status === "success" ? (left[i].result as bigint) : 0n;
          return !isDust(coin, amount) ? [{ id: `${coin}-${spender}`, who: nameOf(spender), may: `Take up to ${amountOf(coin, amount)}`, end: { address: coin, abi: erc20Abi, functionName: "approve", args: [spender, 0n] } as unknown as Call }] : [];
        }),
        ...(moves ? [{ id: "helper", who: "Range helper", may: "Move the price ranges you put under its watch", end: { address: MANAGER, abi: managerAbi, functionName: "setApprovalForAll", args: [helper as Address, false] } as unknown as Call }] : []),
        ...(borrows ? [{ id: "one-click", who: "Venus one-click", may: "Borrow, repay and take out for you on Venus", end: { address: COMPTROLLER, abi: comptrollerAbi, functionName: "updateDelegate", args: [ONE_CLICK, false] } as unknown as Call }] : []),
        ...(trims ? [{ id: "loop-helper", who: "Loop helper", may: "Take out what you saved on Venus, only to pay back your loan", end: { address: COMPTROLLER, abi: comptrollerAbi, functionName: "updateDelegate", args: [loops as Address, false] } as unknown as Call }] : []),
      ];
    },
  });
}
