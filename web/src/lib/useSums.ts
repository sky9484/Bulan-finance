"use client";
import { useAccount, useBalance, useReadContract } from "wagmi";
import { erc20Abi } from "./abi";
import { deployment, isDeployed } from "./deployment";
import { fmtAmount } from "./format";
import { isBnb, pairName } from "./pool3";
import { coins, spotOf } from "./ranges";
import { useFunds } from "./useFunds";
import { useMyRanges } from "./usePool3";
import { useVault } from "./useVault";
import { useVenus } from "./useVenus";
import { LOOP_IDS, VENUS_ASSETS, VENUS_DECIMALS } from "./venus";
import { CHAIN } from "./wagmi";

/**
 * What a wallet holds in the open, as short lines. Read on this device. It leaves only if someone lets the AI see it.
 * `whole` is false while Venus, which isn't ours, hasn't answered. The rest is still shown, and the list says what's missing.
 */
export function useSums(): { of: string | null; ready: boolean; whole: boolean; sums: [string, string][] } {
  const { address } = useAccount(), f = useFunds(), v = useVenus(), vault = useVault(), ranges = useMyRanges();
  const gas = useBalance({ address, chainId: CHAIN.id, query: { enabled: !!address, refetchInterval: 30_000 } });
  const cash = useReadContract({ address: deployment.stable, abi: erc20Abi, functionName: "balanceOf", args: [address ?? "0x0000000000000000000000000000000000000000"], query: { enabled: isDeployed && !!address, refetchInterval: 20_000 } });
  if (!address) return { of: null, ready: false, whole: false, sums: [] };
  const units = deployment.funds.map((d) => ({ name: d.name, units: f.funds.find((x) => x.key === d.key)?.units }));
  const ready = cash.data !== undefined && (vault.position !== undefined || vault.isError) && units.every((u) => u.units !== undefined);
  const sums: ([string, string] | null)[] = [
    ["Test USDT, ready to use", `${fmtAmount(cash.data ?? 0n)} USDT`],
    gas.data ? ["Test BNB, for network fees", `${fmtAmount(gas.data.value, 18, 4)} tBNB`] : null,
    vault.position ? ["In the Stablecoin Vault", `${fmtAmount(vault.position)} USDT`] : vault.position === undefined ? ["In the Stablecoin Vault", "couldn’t be read just now"] : null,
    ...units.map((u): [string, string] | null => (u.units ? [u.name, `${fmtAmount(u.units)} units`] : null)),
    // Two lines for each range, one per coin, because every figure here is an amount and a coin.
    ...(ranges.data?.all ?? []).slice(0, 6).flatMap((h): [string, string][] => { const what = { in: "earning", edge: "nearly out", out: "not earning" }[spotOf(h)]; return ([[h.pair.a, h.a + h.feeA], [h.pair.b, h.b + h.feeB]] as const).map(([c, n]) => [`${pairName(h.pair)} range, ${what}`, `${coins(n, c)} ${isBnb(c) ? "tBNB" : c.sym}`]); }),
    v.ready ? null : ["Savings and loans on Venus", "couldn’t be read just now"],
    ...LOOP_IDS.map((c): [string, string] | null => (v.ready && v.coins[c].supplied > 10n ** 13n ? [`${c} on Venus, bought with a loan`, `${fmtAmount(v.coins[c].supplied, 18, 8)} ${c}`] : null)),
    ...VENUS_ASSETS.flatMap((a): ([string, string] | null)[] => { const m = v.markets[a], d = VENUS_DECIMALS; return [m.wallet ? [`${a} for Venus, ready to use`, `${fmtAmount(m.wallet, d)} ${a}`] : null, m.supplied ? [`${a} saved on Venus`, `${fmtAmount(m.supplied, d)} ${a}`] : null, m.debt ? [`${a} owed to Venus`, `${fmtAmount(m.debt, d)} ${a}`] : null]; }),
  ];
  return { of: address, ready, whole: v.ready, sums: ready ? sums.filter((x): x is [string, string] => !!x) : [] };
}
