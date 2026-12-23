"use client";
import { useAccount, useReadContracts } from "wagmi";
import { erc20Abi, vaultAbi } from "./abi";
import { deployment, isDeployed } from "./deployment";

/** Vault shares carry 6 more decimals than USDT, which blocks a known first-depositor trick. */
export const SHARE_DECIMALS = 24;
const ONE_SHARE = 10n ** 24n;

/** The public test vault: what's in it, what's yours and when interest was last recorded. */
export function useVault() {
  const { address } = useAccount();
  const user = address ?? "0x0000000000000000000000000000000000000000";
  const vault = { address: deployment.vault, abi: vaultAbi } as const;
  const stable = { address: deployment.stable, abi: erc20Abi } as const;
  const q = useReadContracts({
    contracts: [
      { ...vault, functionName: "totalAssets" },
      { ...vault, functionName: "balanceOf", args: [user] },
      { ...vault, functionName: "convertToAssets", args: [ONE_SHARE] },
      { ...vault, functionName: "referenceApyBps" },
      { ...vault, functionName: "referenceUpdatedAt" },
      { ...stable, functionName: "balanceOf", args: [user] },
      { ...stable, functionName: "allowance", args: [user, deployment.vault] },
    ],
    query: { enabled: isDeployed, refetchInterval: 20_000 },
  });
  const [total, shares, price, rateBps, rateAt, wallet, allowance] = (q.data ?? []).map((r) => r.result as bigint | undefined);
  const worth = useReadContracts({ contracts: [{ ...vault, functionName: "convertToAssets", args: [shares ?? 0n] }], query: { enabled: isDeployed && shares !== undefined, refetchInterval: 20_000 } });
  const position = shares === 0n ? 0n : (worth.data?.[0]?.result as bigint | undefined);
  return {
    ready: total !== undefined && shares !== undefined && wallet !== undefined && position !== undefined,
    isError: q.isError || worth.isError || (q.data ?? []).some((r) => r.status === "failure"),
    total, shares, price, position, wallet, allowance: allowance ?? 0n,
    /** Percent a year, as our script last wrote it. */
    rate: rateBps !== undefined && rateBps > 0n ? Number(rateBps) / 100 : null,
    /** The script is meant to run every hour. After two quiet days we say interest has stopped. */
    quiet: rateAt === undefined ? null : Date.now() / 1000 - Number(rateAt) > 2 * 86_400,
    rateAt: rateAt !== undefined && rateAt > 0n ? Number(rateAt) : null,
    refetch: async () => { await q.refetch(); await worth.refetch(); },
  };
}
