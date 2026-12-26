"use client";
import { type Address, type Hex, zeroAddress } from "viem";
import { useAccount, useReadContracts } from "wagmi";
import { deployment } from "./deployment";
import { FEWEST, GOES, isSet, moonAbi, type NIGHT, nightState, SIDE } from "./moon";
import { usePrivate } from "./private";

export type Member = { since: number; next: number; goes: number; to: Address; shares?: Hex; cost?: Hex };
/** A place interest can go to: a wallet, or one fund. */
export type Place = { goes: number; key: "wallet" | string; name: string; unit: string };
export type Payday = { id: number; at: number; state: (typeof NIGHT)[number]; left: number; price: bigint; openedAt: number; sides: { place: Place; state: (typeof SIDE)[number]; people: number; opened: bigint; rate: bigint; request: Hex }[]; /** Everybody who still has to be paid from it, by place. */ owed: { who: Address; goes: number }[]; /** What this wallet gets from it. */ mine?: { shares: Hex; to: Address; goes: number; fee: number } };

/** How many paydays back we look for something that isn't finished. */
const BACK = 3;
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
/** Full-moon savings: when payday is, who's in, and what you have there. Everything is public but the two sealed numbers in `mine`. */
export function useMoon(every = 12_000) {
  const { address } = useAccount(), side = usePrivate(), at = side?.moon, me = address ?? zeroAddress, moon = { address: at, abi: moonAbi } as const, on = !!at;
  const rules = useReadContracts({ contracts: [{ ...moon, functionName: "funds" }, { ...moon, functionName: "nights" }, { ...moon, functionName: "treasury" }] as const, query: { enabled: on, staleTime: Infinity } });
  const now = useReadContracts({
    contracts: [{ ...moon, functionName: "current" }, { ...moon, functionName: "people" }, { ...moon, functionName: "priceNow" }, { ...moon, functionName: "memberOf", args: [me] }, { ...moon, functionName: "moonsOf", args: [me] }, { ...moon, functionName: "feeOf", args: [me] }] as const,
    query: { enabled: on, refetchInterval: every },
  });
  const current = now.data?.[0].result, people = now.data?.[1].result ?? [], raw = now.data?.[3].result;
  const places: Place[] = [{ goes: GOES.wallet, key: "wallet", name: "A wallet", unit: "USDT" }, ...(rules.data?.[0].result ?? []).map((f, i) => { const fund = deployment.funds.find((x) => same(x.router, f.router)); return { goes: GOES.fund + i, key: fund?.key ?? String(i), name: fund?.name ?? "A fund", unit: "units" }; })];
  const ids = current === undefined ? [] : Array.from({ length: Math.min(BACK, current) + 1 }, (_, i) => current - i);
  // One block of answers per payday: itself, when it is, each place, and what every person still has to get from it.
  const crowd = people.slice(0, 60), width = 2 + places.length + crowd.length + 1;
  const nights = useReadContracts({
    contracts: ids.flatMap((id) => [{ ...moon, functionName: "night", args: [id] }, { ...moon, functionName: "nightAt", args: [id] }, ...places.map((p) => ({ ...moon, functionName: "side", args: [id, p.goes] }) as const), ...crowd.map((who) => ({ ...moon, functionName: "dueTo", args: [id, who] }) as const), { ...moon, functionName: "dueTo", args: [id, me] }] as const),
    query: { enabled: on && ids.length > 0, refetchInterval: every },
  });
  const members = useReadContracts({ contracts: crowd.map((who) => ({ ...moon, functionName: "memberOf", args: [who] }) as const), query: { enabled: on && crowd.length > 0, refetchInterval: every } });
  type Due = { shares: Hex; to: Address; side: number; fee: number };
  const paydays = ids.flatMap((id, n): Payday[] => {
    const cell = (i: number) => nights.data?.[n * width + i]?.result as unknown, night = cell(0) as { state: number; openedAt: number; left: number; price: bigint } | undefined;
    if (!night) return [];
    const sides = places.map((place, i) => { const s = cell(2 + i) as { state: number; people: number; opened: bigint; rate: bigint; request: Hex } | undefined; return { place, state: SIDE[s?.state ?? 0], people: s?.people ?? 0, opened: s?.opened ?? 0n, rate: s?.rate ?? 0n, request: s?.request ?? ("0x0" as Hex) }; });
    const owed = crowd.flatMap((who, i) => { const d = cell(2 + places.length + i) as Due | undefined; return d && isSet(d.shares) ? [{ who, goes: d.side }] : []; }), own = cell(width - 1) as Due | undefined;
    return [{ id, at: Number(cell(1) ?? 0), state: nightState(night.state, sides.map((x) => x.state), owed.length + (own && isSet(own.shares) ? 1 : 0)), left: night.left, price: night.price, openedAt: Number(night.openedAt), sides, owed, ...(address && own && isSet(own.shares) && { mine: { shares: own.shares, to: own.to, goes: own.side, fee: own.fee } }) }];
  });
  const member: Member | null | undefined = raw === undefined ? undefined : !raw.place ? null : { since: Number(raw.since), next: raw.next, goes: raw.goes, to: raw.to, shares: isSet(raw.shares) ? raw.shares : undefined, cost: isSet(raw.cost) ? raw.cost : undefined };
  const list = crowd.map((who, i) => ({ who, ...(members.data?.[i]?.result as { next: number; goes: number } | undefined) }));
  return {
    at, on, places, nights: (rules.data?.[1].result ?? []).map(Number), treasury: rules.data?.[2].result, people, member, moons: now.data?.[4].result === undefined ? undefined : Number(now.data[4].result), fee: now.data?.[5].result, price: now.data?.[2].result,
    /** The payday that comes next or is being counted, and the ones before it. */
    next: paydays[0], past: paydays.slice(1),
    /** Who hasn't been counted for it yet. */
    uncounted: current === undefined ? [] : list.filter((p) => p.next !== undefined && p.next <= current).map((p) => p.who),
    /** Who chose each place, so nobody is surprised when a place needs a bigger crowd. */
    picked: (goes: number) => list.filter((p) => p.goes === goes).map((p) => p.who), fewest: FEWEST,
    loading: now.isLoading || nights.isLoading, isError: now.isError || rules.isError || now.data?.[0].status === "failure",
    refetch: async () => { await Promise.all([now.refetch(), members.refetch()]); await nights.refetch(); },
  };
}
