"use client";
import { useQuery } from "@tanstack/react-query";
import { toHex, type Address, type Hex, type PublicClient } from "viem";
import { useAccount, usePublicClient } from "wagmi";
import { routerAbi } from "./abi";
import { CHAIN } from "./wagmi";

const PENDING = 1;
export const newOrderId = (): Hex => toHex(crypto.getRandomValues(new Uint8Array(32)));

/* ---------- withdrawals this browser has asked for ---------- */
const key = (router: Address, user: Address) => `splashz.withdrawals.${router}.${user}`.toLowerCase();
const isId = (x: unknown): x is Hex => typeof x === "string" && /^0x[0-9a-f]{64}$/i.test(x);
function read(router: Address, user: Address): Hex[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(key(router, user)) ?? "[]");
    return Array.isArray(v) ? v.filter(isId) : [];
  } catch {
    return [];
  }
}
function write(router: Address, user: Address, ids: Hex[]) {
  try {
    localStorage.setItem(key(router, user), JSON.stringify(ids.slice(-20)));
  } catch {
    /* private mode: the contract still knows, once redeployed */
  }
}
/** Call before asking for the signature, so closing the tab halfway can't lose the request. */
export const rememberWithdrawal = (router: Address, user: Address, id: Hex) => write(router, user, [...read(router, user), id]);

export type OpenWithdrawal = { id: Hex; units: bigint; requestedAt: number };

/**
 * Every withdrawal still waiting for the trustee. New routers list them on-chain. The routers deployed on
 * 26 Nov 2026 don't, so for those we fall back to the ids this browser remembers.
 */
export async function loadWithdrawals(client: PublicClient, router: Address, user: Address, fundKey: string): Promise<OpenWithdrawal[]> {
  const known = await client.readContract({ address: router, abi: routerAbi, functionName: "openRedemptions", args: [user] }).catch(() => [] as readonly Hex[]);
  const kept = read(router, user);
  let old: string | null = null; // where the first version of the app kept a single id
  try {
    old = sessionStorage.getItem(`splashz.order.${fundKey}:red:${user}`);
  } catch {
    /* no storage */
  }
  const ids = [...new Set([...known, ...kept, ...(isId(old) ? [old] : [])])];
  if (!ids.length) return [];
  const rows = await client.multicall({
    contracts: ids.map((id) => ({ address: router, abi: routerAbi, functionName: "redemptions", args: [id] }) as const),
    allowFailure: false,
  });
  // 2 = paid, 3 = cancelled: finished, so forget them. 0 = not on-chain (yet), so keep.
  const finished = new Set(ids.filter((_, i) => rows[i][3] > PENDING));
  if (kept.some((id) => finished.has(id))) write(router, user, kept.filter((id) => !finished.has(id)));
  return ids
    .map((id, i) => ({ id, investor: rows[i][0], units: rows[i][1], requestedAt: Number(rows[i][2]), status: rows[i][3] }))
    .filter((r) => r.status === PENDING && r.investor.toLowerCase() === user.toLowerCase())
    .sort((a, b) => b.requestedAt - a.requestedAt);
}

export function useWithdrawals(router: Address | undefined, fundKey: string) {
  const { address } = useAccount();
  const client = usePublicClient({ chainId: CHAIN.id });
  return useQuery({
    queryKey: ["withdrawals", router, address],
    enabled: !!router && !!address && !!client,
    queryFn: () => loadWithdrawals(client as PublicClient, router!, address!, fundKey),
    refetchInterval: 15_000,
  });
}

/* ---------- buying: one id per order, kept through a refresh ---------- */
const buyKey = (router: Address, user: Address) => `splashz.buy.${router}.${user}`.toLowerCase();
/** The id for the order on screen. If the tab closed after sending, the id is already used on-chain. */
export async function buyOrderId(client: PublicClient, router: Address, user: Address): Promise<{ id: Hex; alreadySent: boolean }> {
  let id: Hex | null = null;
  try {
    const v = sessionStorage.getItem(buyKey(router, user));
    if (isId(v)) id = v;
  } catch {
    /* no storage */
  }
  if (id && (await client.readContract({ address: router, abi: routerAbi, functionName: "orderUsed", args: [id] }))) {
    clearBuyOrder(router, user);
    return { id: newOrderId(), alreadySent: true };
  }
  id ??= newOrderId();
  try {
    sessionStorage.setItem(buyKey(router, user), id);
  } catch {
    /* no storage */
  }
  return { id, alreadySent: false };
}
export function clearBuyOrder(router: Address, user: Address) {
  try {
    sessionStorage.removeItem(buyKey(router, user));
  } catch {
    /* no storage */
  }
}
