"use client";
import { useAccount, useReadContract, useReadContracts } from "wagmi";
import { erc20Abi } from "./abi";
import { COMPTROLLER, comptrollerAbi, limitUsed, ONE, toUsd, VENUS, VENUS_ASSETS, venusOracleAbi, vTokenAbi, type VenusAsset } from "./venus";

const NOBODY = "0x0000000000000000000000000000000000000000" as const;
const PER = 7;

export type VenusMarket = {
  asset: VenusAsset;
  supplied: bigint;
  debt: bigint;
  receipts: bigint; // vTokens
  wallet: bigint;
  allowance: bigint;
  cash: bigint;
  entered: boolean; // these savings may back a loan
  factor: bigint; // share of savings that can back a loan, 1e18 = 100%
  price: bigint;
};

/** The user's whole Venus position, read from Venus in two multicalls. `ready` is false until every figure is real. */
export function useVenus() {
  const { address } = useAccount();
  const user = address ?? NOBODY;
  const oracle = useReadContract({ address: COMPTROLLER, abi: comptrollerAbi, functionName: "oracle", query: { staleTime: Infinity } });
  const calls = VENUS_ASSETS.flatMap((a) => {
    const { vToken, underlying } = VENUS[a];
    return [
      { address: vToken, abi: vTokenAbi, functionName: "getAccountSnapshot", args: [user] } as const,
      { address: underlying, abi: erc20Abi, functionName: "balanceOf", args: [user] } as const,
      { address: underlying, abi: erc20Abi, functionName: "allowance", args: [user, vToken] } as const,
      { address: vToken, abi: vTokenAbi, functionName: "getCash" } as const,
      { address: COMPTROLLER, abi: comptrollerAbi, functionName: "checkMembership", args: [user, vToken] } as const,
      { address: COMPTROLLER, abi: comptrollerAbi, functionName: "markets", args: [vToken] } as const,
      { address: oracle.data ?? NOBODY, abi: venusOracleAbi, functionName: "getUnderlyingPrice", args: [vToken] } as const,
    ];
  });
  const q = useReadContracts({
    contracts: [...calls, { address: COMPTROLLER, abi: comptrollerAbi, functionName: "getBorrowingPower", args: [user] } as const],
    query: { enabled: !!address && !!oracle.data, refetchInterval: 20_000 },
  });

  const rows = q.data;
  const ready = !!rows && rows.every((r) => r.status === "success");
  const market = (a: VenusAsset): VenusMarket => {
    const i = VENUS_ASSETS.indexOf(a) * PER;
    const at = <T,>(n: number) => rows![i + n].result as T;
    if (!ready) return { asset: a, supplied: 0n, debt: 0n, receipts: 0n, wallet: 0n, allowance: 0n, cash: 0n, entered: false, factor: 0n, price: 0n };
    const [, receipts, debt, rate] = at<readonly [bigint, bigint, bigint, bigint]>(0);
    return {
      asset: a,
      receipts,
      debt,
      supplied: (receipts * rate) / ONE,
      wallet: at<bigint>(1),
      allowance: at<bigint>(2),
      cash: at<bigint>(3),
      entered: at<boolean>(4),
      factor: at<readonly [boolean, bigint]>(5)[1],
      price: at<bigint>(6),
    };
  };
  const markets = { USDC: market("USDC"), USDT: market("USDT") };
  const all = VENUS_ASSETS.map((a) => markets[a]);
  const sum = (f: (m: VenusMarket) => bigint) => all.reduce((t, m) => t + f(m), 0n);

  const [, liquidity, shortfall] = (ready ? rows![rows!.length - 1].result : [0n, 0n, 0n]) as readonly [bigint, bigint, bigint];
  const debtUsd = sum((m) => toUsd(m.debt, m.price));
  const savedUsd = sum((m) => toUsd(m.supplied, m.price));
  const limitUsd = debtUsd + liquidity - shortfall;
  /** Extra limit from savings that aren't backing loans yet. */
  const idleUsd = sum((m) => (m.entered ? 0n : (toUsd(m.supplied, m.price) * m.factor) / ONE));

  return { ready, isError: q.isError || oracle.isError || (!!rows && !ready), refetch: q.refetch, markets, debtUsd, savedUsd, limitUsd, idleUsd, availableUsd: liquidity, used: limitUsed(debtUsd, limitUsd) };
}
