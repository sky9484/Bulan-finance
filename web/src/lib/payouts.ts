import type { Address, Hex, PublicClient } from "viem";
import { erc20Abi, oracleAbi, routerAbi } from "./abi";
import { deployment, type FundDeployment } from "./deployment";
import { fmtAmount } from "./format";
import type { Step } from "./useTx";

/**
 * Withdrawals that still have to be paid. The trustee's own wallet pays them from here, so nobody needs a key in a file.
 * The list comes from the fund contracts themselves. The set published in November can't give one, and then there's nothing to show.
 */
export type Due = { fund: FundDeployment; id: Hex; investor: Address; units: bigint; at: number; /** Null while the fund's price is too old to pay by. */ pay: bigint | null };
export type Desk = { trustees: Record<string, Address>; allowed: Record<string, bigint>; due: Due[]; /** How many wait beyond the ones listed. */ more: number };
/** The most we list for one fund. The oldest are paid first anyway. */
export const LISTED = 25;

/** The same sum the contract does, cut the same way. */
export const payoutOf = (units: bigint, nav: bigint) => (units * nav) / 10n ** 18n;

export async function loadDue(client: PublicClient): Promise<Desk | null> {
  const lists = await client.multicall({ contracts: deployment.funds.map((f) => ({ address: f.router, abi: routerAbi, functionName: "pendingRedemptions", args: [0n, BigInt(LISTED)] }) as const) });
  const funds = deployment.funds.flatMap((fund, i) => (lists[i].status === "success" ? [{ fund, ids: lists[i].result![0], total: Number(lists[i].result![1]) }] : []));
  if (!funds.length) return null;
  const heads = await client.multicall({ contracts: funds.flatMap(({ fund: f }) => [{ address: f.router, abi: routerAbi, functionName: "trustee" } as const, { address: f.oracle, abi: oracleAbi, functionName: "latestNav" } as const]) });
  const at = funds.map((_, i) => ({ trustee: heads[i * 2].result as Address | undefined, nav: heads[i * 2 + 1].result as bigint | undefined }));
  const wanted = funds.flatMap(({ fund, ids }, i) => ids.map((id) => ({ fund, id, nav: at[i].nav })));
  const orders = await client.multicall({ contracts: wanted.map((w) => ({ address: w.fund.router, abi: routerAbi, functionName: "redemptions", args: [w.id] }) as const), allowFailure: false });
  const allowed = await client.multicall({ contracts: funds.flatMap(({ fund }, i) => (at[i].trustee ? [{ address: deployment.stable, abi: erc20Abi, functionName: "allowance", args: [at[i].trustee!, fund.router] } as const] : [])), allowFailure: false });
  const known = funds.filter((_, i) => at[i].trustee);
  return {
    trustees: Object.fromEntries(funds.flatMap(({ fund }, i) => (at[i].trustee ? [[fund.key, at[i].trustee!]] : []))),
    allowed: Object.fromEntries(known.map(({ fund }, i) => [fund.key, allowed[i] as bigint])),
    due: wanted.map(({ fund, id, nav }, i): Due => ({ fund, id, investor: orders[i][0], units: orders[i][1], at: Number(orders[i][2]), pay: nav === undefined ? null : payoutOf(orders[i][1], nav) })).sort((a, b) => a.at - b.at),
    more: funds.reduce((n, f) => n + f.total - f.ids.length, 0),
  };
}

/** One exact permission for each fund, then one payment for each person. Anything we can't put a figure on is left out. */
export function stepsToPay(due: readonly Due[], allowed: Record<string, bigint>): Step[] {
  const ready = due.filter((d) => d.pay !== null), funds = [...new Map(ready.map((d) => [d.fund.key, d.fund])).values()];
  return funds.flatMap((f): Step[] => {
    const mine = ready.filter((d) => d.fund.key === f.key), sum = mine.reduce((n, d) => n + d.pay!, 0n);
    return [
      ...((allowed[f.key] ?? 0n) < sum ? [{ label: `Allow ${fmtAmount(sum)} USDT, ${f.name}`, call: { address: deployment.stable, abi: erc20Abi, functionName: "approve", args: [f.router, sum] } } as Step] : []),
      ...mine.map((d): Step => ({ label: `Pay ${fmtAmount(d.pay!)} USDT`, note: "Goes straight to the person who asked. Their units are burned.", call: { address: f.router, abi: routerAbi, functionName: "settleRedemption", args: [d.id] } })),
    ];
  });
}

/** Interest for the time since the last note, at the rate that was noted then. A forgotten desk pays for a month at most. */
export const LONGEST = 31 * 86_400;
export const interestDue = (total: bigint, bps: bigint, seconds: number) => (seconds <= 0 ? 0n : (total * bps * BigInt(Math.min(Math.floor(seconds), LONGEST))) / (10_000n * 31_536_000n));
