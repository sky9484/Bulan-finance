"use client";
import type { Address } from "viem";

import { useAccount, useReadContracts } from "wagmi";
import { familyAbi, MOST, type Plan, placeOf, readPlan, TEST_TIMES } from "./family";
import { moonAbi } from "./moon";
import { usePrivate } from "./private";

/** Your own plan, and everybody whose plan names this wallet. People with savings are on a public list, and a fingerprint tells you which plans are about you. */
export function useFamily(every = 15_000, behind = false) {
  const { address } = useAccount(), side = usePrivate(), at = side?.family, book = { address: at, abi: familyAbi } as const, on = !!at && !!address;
  const rules = useReadContracts({ contracts: [{ ...book, functionName: "moonLength" }, { ...book, functionName: "notice" }] as const, query: { enabled: !!at, staleTime: Infinity } });
  const all = useReadContracts({ contracts: [{ address: side?.moon, abi: moonAbi, functionName: "people" }, { ...book, functionName: "planOf", args: [address!] }, { ...book, functionName: "handingOut" }] as const, query: { enabled: on, refetchInterval: every, refetchIntervalInBackground: behind } });
  // Once the first of a family collects, the owner leaves the list of savers. The book keeps those on a list of its own, and they come first here.
  const others = [...new Set([...(all.data?.[2].result ?? []), ...(all.data?.[0].result ?? [])])].filter((p) => p.toLowerCase() !== address?.toLowerCase()).slice(0, 100);
  const plans = useReadContracts({ contracts: others.map((o) => ({ ...book, functionName: "planOf", args: [o] }) as const), query: { enabled: on && others.length > 0, refetchInterval: every, refetchIntervalInBackground: behind } });
  const mine = all.data?.[1].result as Parameters<typeof readPlan>[0] | undefined, times = { moon: Number(rules.data?.[0].result ?? TEST_TIMES[1]), notice: Number(rules.data?.[1].result ?? TEST_TIMES[0]) };
  const naming = address ? others.flatMap((owner, i): { owner: Address; plan: Plan; /** Which person they are, or {MOST} when they're the last place. */ place: number }[] => { const r = plans.data?.[i]?.result as Parameters<typeof readPlan>[0] | undefined; if (!r) return []; const plan = readPlan(r), place = placeOf(plan, owner, address), last = plan.last.toLowerCase() === address.toLowerCase(); return place < 0 && !last ? [] : [{ owner, plan, place: place < 0 ? MOST : place }]; }) : [];
  return { at, on, times, plan: mine && readPlan(mine), naming, ready: all.data?.[1].status === "success", isError: all.isError || all.data?.[1].status === "failure", refetch: async () => { await all.refetch(); await plans.refetch(); } };
}
/** One owner's plan by address, for somebody who isn't on the public list any more. */
export function usePlan(owner?: Address) {
  const at = usePrivate()?.family, q = useReadContracts({ contracts: [{ address: at, abi: familyAbi, functionName: "planOf", args: [owner!] }] as const, query: { enabled: !!at && !!owner, refetchInterval: 15_000 } }), r = q.data?.[0].result;
  return { plan: r && readPlan(r), refetch: q.refetch };
}
