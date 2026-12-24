"use client";
import { useQuery } from "@tanstack/react-query";
import { zeroAddress, type Address } from "viem";
import { usePublicClient } from "wagmi";
import { erc20Abi } from "./abi";
import { deployment } from "./deployment";
import { useWho } from "./look";
import { FACTORY3, factory3Abi, FEE, heldFrom, MANAGER, managerAbi, pool3Abi, T0, T1, type Held } from "./pool3";
import { CHAIN } from "./wagmi";

const MOST = 40, MAX128 = 2n ** 128n - 1n;
/** `now` is the pool's own price as the contract keeps it, or null while nobody has opened the pool. */
export type Pool3 = { address: Address | null; now: bigint | null; liquidity: bigint; bnb: bigint; usdt: bigint; allowed: bigint; mine: Held[] };

/** The testnet pool, what's in the wallet, and the positions this wallet holds in it. */
export function usePool3() {
  const me = useWho(), client = usePublicClient({ chainId: CHAIN.id });
  return useQuery({
    queryKey: ["pool3", me],
    enabled: !!client,
    refetchInterval: 15_000,
    queryFn: async (): Promise<Pool3> => {
      const c = client!, who = me ?? zeroAddress, manager = { address: MANAGER, abi: managerAbi } as const, coin = { address: deployment.stable, abi: erc20Abi } as const;
      const [at, usdt, allowed, count, bnb] = await Promise.all([
        c.readContract({ address: FACTORY3, abi: factory3Abi, functionName: "getPool", args: [T0, T1, FEE] }),
        c.readContract({ ...coin, functionName: "balanceOf", args: [who] }),
        c.readContract({ ...coin, functionName: "allowance", args: [who, MANAGER] }),
        me ? c.readContract({ ...manager, functionName: "balanceOf", args: [me] }) : 0n,
        me ? c.getBalance({ address: me }) : 0n,
      ]);
      const pool = at === zeroAddress ? null : { address: at, abi: pool3Abi } as const;
      const [slot, liquidity] = pool ? await Promise.all([c.readContract({ ...pool, functionName: "slot0" }), c.readContract({ ...pool, functionName: "liquidity" })]) : [null, 0n];
      const now = slot && slot[0] > 0n ? slot[0] : null, base = { address: pool?.address ?? null, now, liquidity, bnb, usdt, allowed };
      if (!me || !now || count === 0n) return { ...base, mine: [] };
      // The newest first. A wallet can hold many positions, and most of them have nothing to do with this pool.
      const some = Array.from({ length: Math.min(MOST, Number(count)) }, (_, i) => count - 1n - BigInt(i));
      const ids = await c.multicall({ allowFailure: false, contracts: some.map((i) => ({ ...manager, functionName: "tokenOfOwnerByIndex", args: [me, i] }) as const) });
      const all = await c.multicall({ allowFailure: false, contracts: ids.map((id) => ({ ...manager, functionName: "positions", args: [id] }) as const) });
      const ours = all.map((p, i) => ({ id: ids[i], p })).filter(({ p }) => p[2].toLowerCase() === T0.toLowerCase() && p[3].toLowerCase() === T1.toLowerCase() && p[4] === FEE && p[7] > 0n);
      // Fees that haven't been written down yet only show up when collecting is tried out.
      const fees = await Promise.all(ours.map(({ id, p }) => c.simulateContract({ ...manager, account: me, functionName: "collect", args: [{ tokenId: id, recipient: me, amount0Max: MAX128, amount1Max: MAX128 }] }).then((r) => r.result, () => [p[10], p[11]] as const)));
      return { ...base, mine: ours.map(({ id, p }, i) => heldFrom(id, p[5], p[6], p[7], now, fees[i])) };
    },
  });
}
