"use client";
import { useQuery } from "@tanstack/react-query";
import { zeroAddress, type Address } from "viem";
import { usePublicClient } from "wagmi";
import { erc20Abi } from "./abi";
import { useWho } from "./look";
import { knowPool } from "./plainly";
import { COIN_IDS, COINS, FACTORY, factoryAbi, PAIRS, poolAbi, ROUTER, type CoinId, type Pool } from "./swap";
import { CHAIN } from "./wagmi";

export type SwapState = { pools: Pool[]; held: Record<CoinId, bigint>; allowed: Record<CoinId, bigint> };
/** The listed pools, what you hold, and what PancakeSwap may already move for you. All read together, so the numbers match. */
export function useSwap() {
  const address = useWho(), client = usePublicClient({ chainId: CHAIN.id });
  return useQuery({
    queryKey: ["swap", address],
    enabled: !!client,
    refetchInterval: 15_000,
    queryFn: async (): Promise<SwapState> => {
      const c = client!, me: Address = address ?? zeroAddress, opt = { allowFailure: false } as const;
      const tokens = COIN_IDS.filter((x) => x !== "tBNB");
      const [found, bal, okd, bnb] = await Promise.all([
        c.multicall({ ...opt, contracts: PAIRS.map(([a, b]) => ({ address: FACTORY, abi: factoryAbi, functionName: "getPair", args: [COINS[a].address, COINS[b].address] }) as const) }),
        c.multicall({ ...opt, contracts: tokens.map((t) => ({ address: COINS[t].address, abi: erc20Abi, functionName: "balanceOf", args: [me] }) as const) }),
        c.multicall({ ...opt, contracts: tokens.map((t) => ({ address: COINS[t].address, abi: erc20Abi, functionName: "allowance", args: [me, ROUTER] }) as const) }),
        address ? c.getBalance({ address }) : 0n,
      ]);
      const live = PAIRS.map((p, i) => ({ p, address: found[i] as Address })).filter((x) => x.address !== zeroAddress);
      live.forEach(({ p: [a, b], address: at }) => knowPool(at, `PancakeSwap pool, ${a} and ${b}`));
      const [t0, res, sup, mine, okLp] = await Promise.all([
        c.multicall({ ...opt, contracts: live.map((x) => ({ address: x.address, abi: poolAbi, functionName: "token0" }) as const) }),
        c.multicall({ ...opt, contracts: live.map((x) => ({ address: x.address, abi: poolAbi, functionName: "getReserves" }) as const) }),
        c.multicall({ ...opt, contracts: live.map((x) => ({ address: x.address, abi: poolAbi, functionName: "totalSupply" }) as const) }),
        c.multicall({ ...opt, contracts: live.map((x) => ({ address: x.address, abi: poolAbi, functionName: "balanceOf", args: [me] }) as const) }),
        c.multicall({ ...opt, contracts: live.map((x) => ({ address: x.address, abi: poolAbi, functionName: "allowance", args: [me, ROUTER] }) as const) }),
      ]);
      const pools = live.map(({ p: [a, b], address: at }, i): Pool => {
        const r = res[i], first = t0[i].toLowerCase() === COINS[a].address.toLowerCase();
        return { a, b, address: at, ra: first ? r[0] : r[1], rb: first ? r[1] : r[0], supply: sup[i], mine: mine[i], allowance: okLp[i] };
      }).filter((p) => p.ra > 0n && p.rb > 0n);
      const by = (xs: readonly bigint[], own: bigint) => Object.fromEntries([["tBNB", own], ...tokens.map((t, i) => [t, xs[i]])]) as Record<CoinId, bigint>;
      return { pools, held: by(bal, bnb), allowed: by(okd, 2n ** 256n - 1n) };
    },
  });
}
