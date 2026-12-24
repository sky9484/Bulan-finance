"use client";
import { useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import { type Address, BaseError, ContractFunctionRevertedError, isAddress, type PublicClient, zeroAddress } from "viem";
import { usePublicClient } from "wagmi";
import { erc20Abi } from "./abi";
import { useWho } from "./look";
import { type Coin3, coin3At, FACTORY3, factory3Abi, FEES, type Held, heldFrom, isBnb, learnCoin, MANAGER, managerAbi, type Pair, pairOf, pool3Abi, tokensOf } from "./pool3";
import { onThisComputer } from "./private";
import { cleanHelper, HELPER, HELPER_SLOT, helperAbi, type Rule, ruleFrom, spotOf, WHY, type Why } from "./ranges";
import { CHAIN } from "./wagmi";

const MOST = 40, MAX128 = 2n ** 128n - 1n, ENOUGH = 2n ** 255n;
const metaAbi = [
  { type: "function", name: "symbol", stateMutability: "view", inputs: [], outputs: [{ type: "string" }] },
  { type: "function", name: "decimals", stateMutability: "view", inputs: [], outputs: [{ type: "uint8" }] },
] as const;

/* ---------- the helper that can move a range ---------- */
const listeners = new Set<() => void>();
const helperNow = (): Address | null => {
  if (HELPER || !onThisComputer()) return HELPER;
  try { return cleanHelper(localStorage.getItem(HELPER_SLOT)); } catch { return null; }
};
export function saveHelper(a: Address) { try { localStorage.setItem(HELPER_SLOT, a); } catch { /* no storage */ } listeners.forEach((f) => f()); }
export const useHelper = () => useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, helperNow, () => HELPER);

/* ---------- coins ---------- */
/** What a coin calls itself. Anyone can call a coin anything, so a pasted one is never marked as known. */
export async function readCoin(c: PublicClient, address: Address): Promise<Coin3> {
  const known = coin3At(address);
  if (known) return known;
  const [sym, decimals] = await Promise.all([c.readContract({ address, abi: metaAbi, functionName: "symbol" }), c.readContract({ address, abi: metaAbi, functionName: "decimals" })]);
  if (decimals > 24) throw new Error("Too many decimals");
  // Only plain letters and figures, and not many of them, so a name can't dress itself up as something else.
  return learnCoin({ sym: sym.replace(/[^\w.$+-]/g, "").slice(0, 12) || "COIN", address, decimals });
}
export const useCoin3 = (address: string) => {
  const client = usePublicClient({ chainId: CHAIN.id }), ok = isAddress(address, { strict: false });
  return useQuery({ queryKey: ["coin3", address.toLowerCase()], enabled: !!client && ok, retry: 1, staleTime: Infinity, queryFn: () => readCoin(client!, address as Address) });
};

/** `now` is the pool's own price as the contract keeps it, or null while nobody has opened the pool. */
export type Pool3 = { address: Address | null; now: bigint | null; liquidity: bigint; have: { a: bigint; b: bigint }; allowed: { a: bigint; b: bigint } };

/** One testnet pool, and what's in the wallet for it. */
export function usePool3(pair: Pair | null) {
  const me = useWho(), client = usePublicClient({ chainId: CHAIN.id });
  return useQuery({
    queryKey: ["pool3", me, pair && [pair.a.address, pair.b.address, pair.fee].join()],
    enabled: !!client && !!pair,
    refetchInterval: 15_000,
    queryFn: async (): Promise<Pool3> => {
      const c = client!, p = pair!, who = me ?? zeroAddress;
      const bal = (x: Coin3) => (!me ? 0n : isBnb(x) ? c.getBalance({ address: me }) : c.readContract({ address: x.address, abi: erc20Abi, functionName: "balanceOf", args: [who] }));
      const may = (x: Coin3) => (isBnb(x) ? ENOUGH : c.readContract({ address: x.address, abi: erc20Abi, functionName: "allowance", args: [who, MANAGER] }));
      const [at, a, b, ma, mb] = await Promise.all([c.readContract({ address: FACTORY3, abi: factory3Abi, functionName: "getPool", args: [...tokensOf(p), p.fee] }), bal(p.a), bal(p.b), may(p.a), may(p.b)]);
      const pool = at === zeroAddress ? null : { address: at, abi: pool3Abi } as const;
      const [slot, liquidity] = pool ? await Promise.all([c.readContract({ ...pool, functionName: "slot0" }), c.readContract({ ...pool, functionName: "liquidity" })]) : [null, 0n];
      return { address: pool?.address ?? null, now: slot && slot[0] > 0n ? slot[0] : null, liquidity, have: { a, b }, allowed: { a: ma, b: mb } };
    },
  });
}
/** Which of the four fee levels already has a pool for these two coins, with the money at work in each. */
export function useFeeLevels(a: Coin3 | null, b: Coin3 | null) {
  const client = usePublicClient({ chainId: CHAIN.id });
  return useQuery({
    queryKey: ["fee-levels", a?.address, b?.address],
    enabled: !!client && !!a && !!b,
    staleTime: 30_000,
    queryFn: async () => {
      const c = client!, [x, y] = tokensOf(pairOf(a!, b!, 500));
      return Promise.all(FEES.map(async ({ fee }) => {
        const at = await c.readContract({ address: FACTORY3, abi: factory3Abi, functionName: "getPool", args: [x, y, fee] });
        if (at === zeroAddress) return { fee, open: false, liquidity: 0n };
        const [slot, liquidity] = await Promise.all([c.readContract({ address: at, abi: pool3Abi, functionName: "slot0" }), c.readContract({ address: at, abi: pool3Abi, functionName: "liquidity" })]);
        return { fee, open: slot[0] > 0n, liquidity };
      }));
    },
  });
}

/** Why the helper hasn't moved a range that's out. `cost` is what a move would cost right now, in percent, when that's over the limit they set. */
export type Waits = { why: Why; cost?: number };
export type MyRange = Held & { pool: Address; /** Everyone's liquidity at work in the pool. */ liquidityAll: bigint; rule: Rule | null; waits: Waits | null };
export type MyRanges = { all: MyRange[]; /** May the helper move the ranges put under its watch? */ allowed: boolean; bnb: bigint };

/** Asks the helper whether it may move this one, and tries the move without sending it: a thin pool can make it cost too much. */
async function whyWaits(c: PublicClient, helper: Address, id: bigint, who: Address): Promise<Waits | null> {
  const at = { address: helper, abi: helperAbi } as const, why = WHY[await c.readContract({ ...at, functionName: "ready", args: [id] })];
  if (why !== "Ready") return { why };
  try { await c.simulateContract({ ...at, functionName: "move", args: [id], account: who }); return { why }; } catch (e) {
    const no = e instanceof BaseError ? e.walk((x) => x instanceof ContractFunctionRevertedError) : null, data = no instanceof ContractFunctionRevertedError ? no.data : undefined;
    if (data?.errorName !== "CostsTooMuch") return { why };
    const [before, after] = data.args as readonly [bigint, bigint];
    return { why, cost: before > 0n ? Number(((before - after) * 10_000n) / before) / 100 : 100 };
  }
}

/** Every price range in this wallet, in any pool. It keeps reading while the tab is in the background, so the watcher can speak up. */
export function useMyRanges() {
  const me = useWho(), client = usePublicClient({ chainId: CHAIN.id }), helper = useHelper();
  return useQuery({
    queryKey: ["my-ranges", me, helper],
    enabled: !!client && !!me,
    refetchInterval: 20_000,
    refetchIntervalInBackground: true,
    queryFn: async (): Promise<MyRanges> => {
      const c = client!, who = me!, manager = { address: MANAGER, abi: managerAbi } as const;
      const [count, allowed, bnb] = await Promise.all([c.readContract({ ...manager, functionName: "balanceOf", args: [who] }), helper ? c.readContract({ ...manager, functionName: "isApprovedForAll", args: [who, helper] }) : false, c.getBalance({ address: who })]);
      if (count === 0n) return { all: [], allowed, bnb };
      // The newest first. Someone with hundreds of positions sees the last forty.
      const some = Array.from({ length: Math.min(MOST, Number(count)) }, (_, i) => count - 1n - BigInt(i));
      const ids = await c.multicall({ allowFailure: false, contracts: some.map((i) => ({ ...manager, functionName: "tokenOfOwnerByIndex", args: [who, i] }) as const) });
      const raw = await c.multicall({ allowFailure: false, contracts: ids.map((id) => ({ ...manager, functionName: "positions", args: [id] }) as const) });
      const open = raw.map((p, i) => ({ id: ids[i], p })).filter(({ p }) => p[7] > 0n && FEES.some((f) => f.fee === p[4]));
      const all = await Promise.all(open.map(async ({ id, p }): Promise<MyRange | null> => {
        try {
          const [x, y] = await Promise.all([readCoin(c, p[2]), readCoin(c, p[3])]), pair = pairOf(x, y, p[4]);
          const pool = await c.readContract({ address: FACTORY3, abi: factory3Abi, functionName: "getPool", args: [p[2], p[3], p[4]] });
          const [slot, liquidityAll, fees, rule] = await Promise.all([
            c.readContract({ address: pool, abi: pool3Abi, functionName: "slot0" }),
            c.readContract({ address: pool, abi: pool3Abi, functionName: "liquidity" }),
            // Fees that haven't been written down yet only show up when collecting is tried out.
            c.simulateContract({ ...manager, account: who, functionName: "collect", args: [{ tokenId: id, recipient: who, amount0Max: MAX128, amount1Max: MAX128 }] }).then((r) => r.result, () => [p[10], p[11]] as const),
            helper ? c.readContract({ address: helper, abi: helperAbi, functionName: "rules", args: [id] }).then((r) => ruleFrom(r, who), () => null) : null,
          ]);
          const h = heldFrom(id, pair, p[5], p[6], p[7], slot[0], fees);
          return { ...h, pool, liquidityAll, rule, waits: helper && rule && spotOf(h) === "out" ? await whyWaits(c, helper, id, who).catch(() => null) : null };
        } catch { return null; } // a coin that won't say what it is
      }));
      return { all: all.filter((x) => x !== null), allowed, bnb };
    },
  });
}
