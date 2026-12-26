"use client";
import { useAccount, useBalance, useReadContract } from "wagmi";
import { erc20Abi } from "./abi";
import { deployment, isDeployed } from "./deployment";
import { fmtAmount } from "./format";
import { coin3At, isBnb, pairName } from "./pool3";
import { coins, spotOf } from "./ranges";
import { useFunds } from "./useFunds";
import { useMyRanges } from "./usePool3";
import type { Holding } from "./skills";
import { useRangeWorth, useUsd } from "./useRanges";
import { useVaults } from "./useVaults";
import { useVenus } from "./useVenus";
import { LOOP_IDS, toUsd, VENUS_ASSETS, VENUS_DECIMALS } from "./venus";
import { CHAIN } from "./wagmi";

/**
 * What a wallet holds in the open, as short lines. Read on this device. It leaves only if someone lets the AI see it.
 * `whole` is false while Venus, which isn't ours, hasn't answered. The rest is still shown, and the list says what's missing.
 */
export function useSums(): { of: string | null; ready: boolean; whole: boolean; sums: [string, string][]; /** The same in dollars, at market prices. For adding up, on this device. */ parts: Holding[]; /** Dollar coins that aren't doing anything yet. */ spare: number } {
  const { address } = useAccount(), f = useFunds(), v = useVenus(), vaults = useVaults(), ranges = useMyRanges(), usdOf = useUsd(), rangeWorth = useRangeWorth();
  const gas = useBalance({ address, chainId: CHAIN.id, query: { enabled: !!address, refetchInterval: 30_000 } });
  const cash = useReadContract({ address: deployment.stable, abi: erc20Abi, functionName: "balanceOf", args: [address ?? "0x0000000000000000000000000000000000000000"], query: { enabled: isDeployed && !!address, refetchInterval: 20_000 } });
  if (!address) return { of: null, ready: false, whole: false, sums: [], parts: [], spare: 0 };
  const units = deployment.funds.map((d) => ({ name: d.name, units: f.funds.find((x) => x.key === d.key)?.units }));
  const ready = cash.data !== undefined && (vaults.all.every((x) => !x.at || x.position !== undefined) || vaults.isError) && units.every((u) => u.units !== undefined);
  const sums: ([string, string] | null)[] = [
    ["Test USDT, ready to use", `${fmtAmount(cash.data ?? 0n)} USDT`],
    gas.data ? ["Test BNB, for network fees", `${fmtAmount(gas.data.value, 18, 4)} tBNB`] : null,
    ...vaults.all.map((x): [string, string] | null => (!x.at || x.position === 0n ? null : [`In the ${x.spec.name}`, x.position === undefined ? "couldn’t be read just now" : `${fmtAmount(x.position, x.spec.places, x.spec.dollar ? 2 : 6)} ${x.spec.sym}`])),
    ...units.map((u): [string, string] | null => (u.units ? [u.name, `${fmtAmount(u.units)} units`] : null)),
    // Two lines for each range, one per coin, because every figure here is an amount and a coin.
    ...(ranges.data?.all ?? []).slice(0, 6).flatMap((h): [string, string][] => { const what = { in: "earning", edge: "nearly out", out: "not earning" }[spotOf(h)]; return ([[h.pair.a, h.a + h.feeA], [h.pair.b, h.b + h.feeB]] as const).map(([c, n]) => [`${pairName(h.pair)} range, ${what}`, `${coins(n, c)} ${isBnb(c) ? "tBNB" : c.sym}`]); }),
    v.ready ? null : ["Savings and loans on Venus", "couldn’t be read just now"],
    ...LOOP_IDS.map((c): [string, string] | null => (v.ready && v.coins[c].supplied > 10n ** 13n ? [`${c} on Venus, bought with a loan`, `${fmtAmount(v.coins[c].supplied, 18, 8)} ${c}`] : null)),
    ...VENUS_ASSETS.flatMap((a): ([string, string] | null)[] => { const m = v.markets[a], d = VENUS_DECIMALS; return [m.wallet ? [`${a} for Venus, ready to use`, `${fmtAmount(m.wallet, d)} ${a}`] : null, m.supplied ? [`${a} saved on Venus`, `${fmtAmount(m.supplied, d)} ${a}`] : null, m.debt ? [`${a} owed to Venus`, `${fmtAmount(m.debt, d)} ${a}`] : null]; }),
  ];
  const big = (x: bigint) => Number(x / 10n ** 12n) / 1e6, spare = big(cash.data ?? 0n), bnb = coin3At(vaults.all.find((x) => x.spec.id === "BNB")?.spec.coin ?? "0x0000000000000000000000000000000000000000");
  const parts: Holding[] = [
    { name: "Test USDT, ready to use", worth: spare, kind: "cash" },
    ...VENUS_ASSETS.map((a): Holding => ({ name: `${a}, ready to use`, worth: big(toUsd(v.markets[a].wallet, v.markets[a].price)), kind: "cash" })),
    { name: "Test BNB", worth: gas.data && bnb ? (Number(gas.data.value) / 1e18) * (usdOf(bnb) ?? 0) : 0, kind: "gas" },
    ...vaults.all.map((x): Holding => { const c = coin3At(x.spec.coin); return { name: x.spec.name, worth: (Number(x.position ?? 0n) / 10 ** x.spec.places) * (x.spec.dollar ? 1 : (c && usdOf(c)) ?? 0), kind: "vault" }; }),
    ...deployment.funds.map((d): Holding => { const x = f.funds.find((y) => y.key === d.key); return { name: d.name, worth: big(((x?.units ?? 0n) * (x?.nav ?? 0n)) / 10n ** 18n), kind: "fund" }; }),
    { name: "Savings on Venus", worth: big(v.savedUsd), kind: "savings" }, { name: "Price ranges in pools", worth: big(rangeWorth.total), kind: "range" }, { name: "Owed to Venus", worth: big(v.debtUsd), kind: "loan" },
  ];
  return { of: address, ready, whole: v.ready, sums: ready ? sums.filter((x): x is [string, string] => !!x) : [], parts: ready ? parts.filter((p) => p.worth > 0) : [], spare };
}
