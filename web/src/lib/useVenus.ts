"use client";
import { useReadContract, useReadContracts } from "wagmi";
import { erc20Abi } from "./abi";
import { useWho } from "./look";
import { COMPTROLLER, comptrollerAbi, limitUsed, LOOP_COINS, LOOP_IDS, type LoopCoin, ONE, toUsd, VENUS, VENUS_ASSETS, venusOracleAbi, vTokenAbi, type VenusAsset } from "./venus";

const NOBODY = "0x0000000000000000000000000000000000000000" as const;
const PER = 7, ALL = [...VENUS_ASSETS, ...LOOP_IDS], AT = { ...VENUS, ...LOOP_COINS };

export type VenusMarket<A = VenusAsset> = {
  asset: A;
  supplied: bigint;
  debt: bigint;
  receipts: bigint; // vTokens
  wallet: bigint;
  allowance: bigint;
  cash: bigint;
  entered: boolean; // these savings may back a loan
  factor: bigint; // share of savings that can back a loan, 1e18 = 100%
  sale: bigint; // the share at which Venus can sell them
  price: bigint;
};

/** The user's whole Venus position, read from Venus in two multicalls. `ready` is false until every figure is real. The watcher keeps reading `behind` other tabs. */
export function useVenus(behind = false) {
  const address = useWho();
  const user = address ?? NOBODY;
  const oracle = useReadContract({ address: COMPTROLLER, abi: comptrollerAbi, functionName: "oracle", query: { staleTime: Infinity } });
  const calls = ALL.flatMap((a) => {
    const { vToken, underlying } = AT[a];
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
    query: { enabled: !!address && !!oracle.data, refetchInterval: 20_000, refetchIntervalInBackground: behind },
  });

  const rows = q.data;
  const ready = !!rows && rows.every((r) => r.status === "success");
  const market = <A extends VenusAsset | LoopCoin>(a: A): VenusMarket<A> => {
    const i = ALL.indexOf(a) * PER;
    const at = <T,>(n: number) => rows![i + n].result as T;
    if (!ready) return { asset: a, supplied: 0n, debt: 0n, receipts: 0n, wallet: 0n, allowance: 0n, cash: 0n, entered: false, factor: 0n, sale: 0n, price: 0n };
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
      factor: at<readonly [boolean, bigint, boolean, bigint]>(5)[1],
      sale: at<readonly [boolean, bigint, boolean, bigint]>(5)[3],
      price: at<bigint>(6),
    };
  };
  const markets = { USDC: market("USDC"), USDT: market("USDT") };
  /** Bought with a loan on the Multiply page. They count in every total, because Venus counts them together too. */
  const coins = { BTC: market("BTC"), SOL: market("SOL"), BNB: market("BNB") };
  const all: VenusMarket<VenusAsset | LoopCoin>[] = [...VENUS_ASSETS.map((a) => markets[a]), ...LOOP_IDS.map((a) => coins[a])];
  const sum = (f: (m: VenusMarket<VenusAsset | LoopCoin>) => bigint) => all.reduce((t, m) => t + f(m), 0n);

  const [, liquidity, shortfall] = (ready ? rows![rows!.length - 1].result : [0n, 0n, 0n]) as readonly [bigint, bigint, bigint];
  const debtUsd = sum((m) => toUsd(m.debt, m.price));
  const savedUsd = sum((m) => toUsd(m.supplied, m.price));
  const limitUsd = debtUsd + liquidity - shortfall;
  /** Extra limit from savings that aren't backing loans yet. */
  const idleUsd = sum((m) => (m.entered ? 0n : (toUsd(m.supplied, m.price) * m.factor) / ONE));

  return { who: address, ready, isError: q.isError || oracle.isError || (!!rows && !ready), refetch: q.refetch, markets, coins, debtUsd, savedUsd, limitUsd, idleUsd, availableUsd: liquidity, used: limitUsed(debtUsd, limitUsd) };
}
