"use client";
import { useReadContracts } from "wagmi";
import { erc20Abi } from "./abi";
import { ONE_CLICK, type Play, SWAP_HELPER } from "./leverage";
import { useWho } from "./look";
import { COMPTROLLER, comptrollerAbi, LOOP_COINS, LOOP_IDS, VENUS } from "./venus";

const NOBODY = "0x0000000000000000000000000000000000000000" as const, USDC = VENUS.USDC.underlying;
/** Whether Venus's one-click contract may act for you, and how much its test swap has left to sell. */
export function useOneClick() {
  const address = useWho(), me = address ?? NOBODY;
  const calls = [
    { address: COMPTROLLER, abi: comptrollerAbi, functionName: "approvedDelegates", args: [me, ONE_CLICK] } as const,
    { address: USDC, abi: erc20Abi, functionName: "allowance", args: [me, ONE_CLICK] } as const,
    { address: USDC, abi: erc20Abi, functionName: "balanceOf", args: [SWAP_HELPER] } as const,
    ...LOOP_IDS.map((c) => ({ address: LOOP_COINS[c].underlying, abi: erc20Abi, functionName: "balanceOf", args: [SWAP_HELPER] }) as const),
  ];
  const q = useReadContracts({
    allowFailure: false,
    contracts: calls,
    query: { enabled: !!address, refetchInterval: 20_000 },
  });
  const d = q.data as unknown as readonly [boolean, bigint, bigint, ...bigint[]] | undefined;
  const stock: Record<Play, bigint> = { USDC: d?.[2] ?? 0n, BTC: d?.[3] ?? 0n, SOL: d?.[4] ?? 0n, BNB: d?.[5] ?? 0n };
  return { ready: !!d, isError: q.isError, refetch: q.refetch, allowed: d?.[0] ?? false, allowance: d?.[1] ?? 0n, stock };
}
