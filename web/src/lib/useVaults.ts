"use client";
import { useBalance, useReadContracts } from "wagmi";
import { erc20Abi } from "./abi";
import { useWho } from "./look";
import { useVaultBook } from "./vaultBook";
import { lendVaultAbi, sharePlaces, VAULTS, type VaultSpec, worthOf } from "./vaults";
import { CHAIN } from "./wagmi";

const NOBODY = "0x0000000000000000000000000000000000000000", PARTS = 7;
/** Kept back when you put in all your BNB, so there's something left for network fees. */
export const KEEP_BNB = 5n * 10n ** 15n;
export type VaultNow = {
  spec: VaultSpec; /** Null until it's published. */ at: `0x${string}` | null; ready: boolean;
  total?: bigint; supply?: bigint; shares?: bigint; position?: bigint; price?: bigint;
  /** How much of yours can come out right now. Less than `position` when Venus's borrowers have the rest. */
  free?: bigint; /** How much more it takes. */ room?: bigint;
  /** Ready to put in. For BNB that's plain and wrapped together. */
  wallet?: bigint; wrapped: bigint; allowance: bigint;
};
/** Every vault at once: what's in it, what's yours and what you could put in. One request. */
export function useVaults() {
  const who = useWho(), user = who ?? NOBODY, book = useVaultBook(), live = VAULTS.filter((v) => book[v.id]);
  const gas = useBalance({ address: who, chainId: CHAIN.id, query: { enabled: !!who, refetchInterval: 30_000 } });
  const q = useReadContracts({
    contracts: live.flatMap((v) => {
      const vault = { address: book[v.id]!, abi: lendVaultAbi } as const, coin = { address: v.coin, abi: erc20Abi } as const;
      return [
        { ...vault, functionName: "totalAssets" }, { ...vault, functionName: "totalSupply" }, { ...vault, functionName: "balanceOf", args: [user] },
        { ...vault, functionName: "maxWithdraw", args: [user] }, { ...vault, functionName: "maxDeposit", args: [user] },
        { ...coin, functionName: "balanceOf", args: [user] }, { ...coin, functionName: "allowance", args: [user, book[v.id]!] },
      ] as const;
    }),
    query: { refetchInterval: 20_000 },
  });
  const all = VAULTS.map((spec): VaultNow => {
    const i = live.indexOf(spec), at = book[spec.id] ?? null;
    const [total, supply, shares, free, room, coin, allowance] = i < 0 ? [] : (q.data ?? []).slice(i * PARTS, (i + 1) * PARTS).map((r) => r.result as bigint | undefined);
    const bnb = spec.id === "BNB", plain = gas.data?.value, spare = plain === undefined ? undefined : plain > KEEP_BNB ? plain - KEEP_BNB : 0n;
    const wallet = coin === undefined || (bnb && who && spare === undefined) ? undefined : coin + (bnb ? spare ?? 0n : 0n);
    const known = total !== undefined && supply !== undefined;
    return {
      spec, at, total, supply, shares, free, room, wallet, wrapped: bnb ? coin ?? 0n : 0n, allowance: allowance ?? 0n,
      position: known && shares !== undefined ? worthOf(shares, total, supply) : undefined, price: known ? worthOf(10n ** BigInt(sharePlaces(spec)), total, supply) : undefined,
      ready: known && shares !== undefined && wallet !== undefined,
    };
  });
  return { all, isError: q.isError || (q.data ?? []).some((r) => r.status === "failure"), refetch: async () => { await Promise.all([q.refetch(), gas.refetch()]); } };
}
