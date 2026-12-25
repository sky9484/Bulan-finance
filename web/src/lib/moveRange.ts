import type { Address, PublicClient, TransactionReceipt } from "viem";
import { erc20Abi } from "./abi";
import { bnbIn, cameOut, fitTo, gotFrom, type Held, isBnb, MANAGER, managerAbi, needOf, pool3Abi, putIn, rangeOf, recentre, ROUTER3, takeOut, tickOf, ticksOf, trade, tradeGives } from "./pool3";
import type { Range } from "./range";
import { helperAbi, RULE, untilWhen } from "./ranges";
import { atLeast } from "./swap";
import type { Call, Step } from "./useTx";

/**
 * Two ways to move a range, either back around today's price or to prices you pick. By hand it takes four to six confirmations, all
 * of them with PancakeSwap. With the helper it takes one or two. Either way the coins only ever go between the pool and your own wallet.
 */
/** What a trade would give right now. It asks the chain, and sends nothing. */
export async function tryTrade(client: PublicClient, pair: Held["pair"], from: "a" | "b", me: Address, amount: bigint, until: bigint): Promise<bigint> {
  const dry = await client.simulateContract({ ...trade(pair, from, me, amount, 0n, until), account: me } as never);
  return tradeGives((dry as { result: unknown }).result);
}

type Move = { client: PublicClient; me: Address; h: Held; pool: Address; /** In hundredths of a percent. */ slip: number; soon: () => bigint; /** What the swap is likely to cost, as a share of everything in the range. */ cost?: number; /** Prices they picked. Without any, it goes around today's price. */ to?: Range; /** Other people's money at work in the pool. */ others: bigint };

export function handMove({ client, me, h, pool, slip, soon, cost = 0, to: picked, others }: Move): Step[] {
  const { pair } = h, need = needOf(pair, h.now, picked), plan = fitTo(pair, h.now, others, { a: h.a + h.feeA, b: h.b + h.feeB }, picked);
  const from = plan?.from ?? null, to = from === "a" ? "b" : "a", uses = { a: need > 0, b: need < 1 };
  let has = { a: 0n, b: 0n }, sell = 0n;
  const price = () => client.readContract({ address: pool, abi: pool3Abi, functionName: "slot0" }).then((r) => r[0]);
  const approve = (coin: Address, spender: Address, amount: bigint) => ({ address: coin, abi: erc20Abi, functionName: "approve", args: [spender, amount] }) as unknown as Call;
  /** What the last step brought in, noted before the next one is made. */
  const settle = (last: TransactionReceipt | null) => {
    if (!last) return;
    const out = cameOut(pair, last);
    if (out) has = out;
    const got = from && sell > 0n ? gotFrom(pool, pair[to], last) : 0n;
    if (from && got > 0n && !out) { has = from === "a" ? { a: has.a - sell, b: has.b + got } : { a: has.a + got, b: has.b - sell }; sell = 0n; }
  };
  /** How much to sell, from what really came out and at the price it is by then. If hardly anything is needed any more, hardly anything is sold. */
  const part = async (last: TransactionReceipt | null) => {
    settle(last);
    if (sell === 0n && from) { const [now, L] = await Promise.all([price(), client.readContract({ address: pool, abi: pool3Abi, functionName: "liquidity" })]), again = fitTo(pair, now, L, has, picked); sell = again?.from === from ? again.amount : has[from] / 10_000n; }
    return sell;
  };
  return [
    { label: "Take it out", note: "Closes the old position. Both coins and your fees come to your wallet.", wait: "", call: async () => ({ address: MANAGER, abi: managerAbi, functionName: "multicall", args: [takeOut({ me, h, now: await price(), slip: slip / 100, until: soon() })] }) as unknown as Call },
    ...(from && !isBnb(pair[from]) ? [{ label: `Allow the swap of ${pair[from].sym}`, note: "Permission for this exact amount. No money moves yet.", wait: "", call: async (last: TransactionReceipt | null) => approve(pair[from].address, ROUTER3, await part(last)) }] : []),
    ...(from ? [{
      label: `Swap ${picked ? "some" : "half"} to ${pair[to].sym}`, note: `${uses.a && uses.b ? "The new range needs both coins." : `At these prices it only takes ${pair[to].sym}.`}${cost >= 0.0005 ? ` It costs about ${(cost * 100).toFixed(1)}% of what’s in it.` : ""}`, wait: "",
      call: async (last: TransactionReceipt | null) => {
        const amount = await part(last), until = soon();
        return trade(pair, from, me, amount, atLeast(await tryTrade(client, pair, from, me, amount, until), slip), until) as unknown as Call;
      },
    }] : []),
    ...(["a", "b"] as const).filter((s) => uses[s] && !isBnb(pair[s])).map((s) => ({ label: `Allow ${pair[s].sym}`, note: "Permission for this exact amount. No money moves yet.", wait: "", call: async (last: TransactionReceipt | null) => { settle(last); return approve(pair[s].address, MANAGER, has[s]); } })),
    {
      label: "Put it back in", note: picked ? "At the prices you picked." : "The same width, around today’s price.", wait: "",
      call: async (last) => {
        settle(last);
        const now = await price(), range = picked ?? rangeOf(pair, ...recentre(h.lower, h.upper, tickOf(now), pair.fee));
        return { address: MANAGER, abi: managerAbi, functionName: "multicall", args: [putIn({ me, pair, ...has, now, open: true, range, slip: slip / 100, until: soon() })], value: bnbIn(pair, has) } as unknown as Call;
      },
    },
  ];
}

/** One move by the helper, for the owner: around today's price, or to prices they picked. Without a standing permission it asks for this one position only. */
export const helpedMove = (helper: Address, h: Pick<Held, "id" | "pair">, allowed: boolean, maxLoss: number, to?: Range): Step[] => [
  ...(allowed ? [] : [{ label: "Let the helper move this one", note: "Permission for this position only. It ends when the position moves.", call: { address: MANAGER, abi: managerAbi, functionName: "approve", args: [helper, h.id] } as unknown as Call }]),
  to
    ? { label: "Move it to your prices", note: "The helper takes it out, swaps only what the new range needs and puts it back, in one transaction.", call: { address: helper, abi: helperAbi, functionName: "moveTo", args: [h.id, ...ticksOf(h.pair, to), maxLoss] } as unknown as Call }
    : { label: "Move it around today’s price", note: "The helper takes it out, swaps half and puts it back, in one transaction.", call: { address: helper, abi: helperAbi, functionName: "moveMine", args: [h.id, maxLoss] } as unknown as Call },
];

/** From now on, only they move it. */
export const stopWatching = (helper: Address, id: bigint): Step[] => [{ label: "Turn off auto-rebalance", call: { address: helper, abi: helperAbi, functionName: "stop", args: [id] } as unknown as Call }];

/** From now on, Bulan may move this position whenever the price leaves its range. `id` can come from the step before. */
export const startWatching = (helper: Address, id: bigint | ((last: TransactionReceipt | null) => bigint), allowed: boolean, maxLoss: number): Step[] => {
  let found: bigint | null = typeof id === "bigint" ? id : null;
  const find = (last: TransactionReceipt | null) => (found ??= typeof id === "bigint" ? id : id(last));
  return [
    ...(allowed ? [] : [{ label: "Let the helper move your ranges", note: "It can only move positions you put under its watch. You can cancel this in Settings.", wait: "", call: async (last: TransactionReceipt | null) => { find(last); return { address: MANAGER, abi: managerAbi, functionName: "setApprovalForAll", args: [helper, true] } as unknown as Call; } }]),
    { label: "Turn on auto-rebalance", note: `For ${RULE.days} days, at most once in ${RULE.rest / 3600} hours, and no move may cost more than ${maxLoss / 100}%.`, wait: "", call: async (last) => ({ address: helper, abi: helperAbi, functionName: "watch", args: [find(last), untilWhen(), RULE.rest, maxLoss] }) as unknown as Call },
  ];
};
