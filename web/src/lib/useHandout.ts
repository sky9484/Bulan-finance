"use client";
import { useQuery } from "@tanstack/react-query";
import type { Address } from "viem";
import { usePublicClient } from "wagmi";
import { type Crowd, type DeskKind, type Owed, stillOwed, whoJoined } from "./handout";
import { CHAIN } from "./wagmi";

/** After a month we stop looking. Everyone can still collect their own part, any time. */
const KEPT = 30 * 86_400;
/**
 * Who still has a part waiting in a batch. `owed` is undefined while we look, and null when nobody can say any more.
 * `on` is false until it matters, so an ordinary visit asks for nothing.
 */
export function useHandout(kind: DeskKind, desk: Address | undefined, b: (Crowd & { state?: string; isIn?: boolean }) | undefined, on: boolean): { owed: Owed[] | null | undefined; people: Address[] | null | undefined; refetch: () => Promise<unknown> } {
  const c = usePublicClient({ chainId: CHAIN.id }), id = b ? String(b.id) : "", fresh = !!b && Date.now() / 1000 - (b.closedAt || b.firstOrderAt) < KEPT;
  const joined = useQuery({
    // While it's open more wallets can join, so the count is part of the name. A closed batch never changes.
    queryKey: ["joined", desk, id, b?.wallets, !!b?.closedAt], enabled: on && !!c && !!desk && fresh, staleTime: Infinity, retry: 1,
    queryFn: () => whoJoined(c!, kind, desk!, b!),
  });
  const people = on && b && !fresh ? null : joined.isError ? null : joined.data;
  const left = useQuery({
    // When the batch opens, or your own part arrives, the old answer is out of date. So both are part of the name.
    queryKey: ["owed", desk, id, people?.length, b?.state, b?.isIn], enabled: on && !!c && !!desk && !!people?.length, staleTime: 5_000, retry: 1,
    refetchInterval: (q) => (q.state.data?.length === 0 ? false : 15_000),
    queryFn: () => stillOwed(c!, kind, desk!, b!.id, people!),
  });
  return { people, owed: people === null ? null : people?.length === 0 ? [] : left.isError ? null : left.data, refetch: left.refetch };
}
