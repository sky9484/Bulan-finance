import { type Abi, type Address, encodeFunctionData, type Hex, pad, parseAbi, type PublicClient, toHex, type TransactionReceipt } from "viem";
import { BUNDLER, bundlerAbi } from "./prices";
import { deskAbi, vaultDeskAbi } from "./sealed";
import type { Call, Step } from "./useTx";

/**
 * Handing out a finished batch. A desk only ever pays the wallet that sent the order, whoever presses the button. So one person can
 * hand everybody their part in a single transaction, and nobody has to come back for it.
 *
 * The contracts keep no list of who is in a batch, but everyone who joins leaves an event, and a batch says how many there are. If
 * the servers no longer have all of those events, we say nothing: a list with somebody missing must never pass for the whole one.
 */
export type DeskKind = "vault" | "fund";
/** What finding the people needs to know about a batch. Times are in seconds. */
export type Crowd = { id: bigint; firstOrderAt: number; closedAt: number; wallets: number };
/** `parts` is 2 for somebody who went both ways, because that's two payouts. */
export type Owed = { who: Address; parts: number };

/** Zama allows 20 million units of work in one transaction. Opening a batch and paying six wallets takes 15.6 million. */
export const AT_ONCE = 6;
const JOINED = {
  vault: parseAbi(["event Joined(uint256 indexed id, address indexed who, bool goingIn)"]),
  fund: parseAbi(["event Joined(uint256 indexed id, address indexed who, bytes32 amount)"]),
} as const;
export const payAbi = parseAbi(["function claim(uint256 id, address who)", "function giveBack(uint256 id, address who)"]);

/* ---------- finding them ---------- */
type Block = { number: bigint; timestamp: bigint };
type Reads = Pick<PublicClient, "getBlock" | "getContractEvents" | "multicall" | "simulateContract">;
/** A minute and a half on each side covers a guess that's a little off. */
const SLACK = 90;
/** The blocks between two moments. They come at a fairly steady pace, so one look back tells us nearly where to go. */
export async function blocksBetween(c: Pick<Reads, "getBlock">, from: number, to: number): Promise<readonly [bigint, bigint]> {
  const top = (await c.getBlock()) as Block;
  if (top.number < 20_000n) return [0n, top.number];
  const pace = (a: Block, b: Block) => Math.max(0.05, Number(a.timestamp - b.timestamp) / Number(a.number - b.number));
  const start = pace(top, (await c.getBlock({ blockNumber: top.number - 5_000n })) as Block), inside = (n: bigint) => (n < 0n ? 0n : n > top.number ? top.number : n);
  /** The block at a time, and how many blocks to add on that side to be sure. */
  const near = async (time: number) => {
    let at = top, speed = start;
    for (let look = 0; look < 6; look++) {
      const off = Number(at.timestamp) - time, next = inside(at.number - BigInt(Math.round(off / speed)));
      if (Math.abs(off) <= SLACK / 2 || next === at.number) break;
      const then = (await c.getBlock({ blockNumber: next })) as Block;
      speed = pace(at, then); // the pace changes over the day, so each step uses the one it just measured
      at = then;
    }
    return [at.number, BigInt(Math.ceil(SLACK / speed))] as const;
  };
  const [[a, before], [b, after]] = await Promise.all([near(from), near(to)]);
  return [inside(a - before), inside(b + after)];
}
/** The largest piece our first server takes, a piece every server takes, and the longest batch we look through. */
const PIECE = 9_000n, SMALL = 900n, MOST = 90_000n;
/** After about five hours only the servers that keep everything still have the events. They take small pieces, a few at a time. */
const FRESH = 5 * 3_600, FEW = 3, LONGEST = 40n * SMALL;
const cut = (a: bigint, b: bigint, size: bigint) => { const out: [bigint, bigint][] = []; for (let x = a; x <= b; x += size) out.push([x, x + size - 1n < b ? x + size - 1n : b]); return out; };

/** Every wallet that ever joined this batch, or null when the servers don't have them all any more. */
export async function whoJoined(c: Reads, kind: DeskKind, desk: Address, b: Crowd): Promise<Address[] | null> {
  if (!b.wallets) return [];
  const [from, to] = await blocksBetween(c, b.firstOrderAt, b.closedAt || Math.floor(Date.now() / 1000));
  if (to - from > MOST) return null;
  const read = async (size: bigint, atOnce: number) => {
    const parts = cut(from, to, size), out: { args: unknown }[] = [];
    for (let i = 0; i < parts.length; i += atOnce) out.push(...(await Promise.all(parts.slice(i, i + atOnce).map(([fromBlock, toBlock]) => c.getContractEvents({ address: desk, abi: JOINED[kind], eventName: "Joined", args: { id: b.id }, fromBlock, toBlock })))).flat());
    return out;
  };
  const slowly = () => (to - from <= LONGEST ? read(SMALL, FEW) : null), old = b.closedAt > 0 && Date.now() / 1000 - b.closedAt > FRESH;
  const found = await (old ? slowly() : read(PIECE, 10).catch(slowly));
  const all = [...new Set((found ?? []).map((l) => (l.args as { who?: Address }).who).filter((x) => x !== undefined))];
  return all.length >= b.wallets ? all : null;
}
/** Which of them still have something waiting at the desk. */
export async function stillOwed(c: Pick<Reads, "multicall">, kind: DeskKind, desk: Address, id: bigint, people: readonly Address[]): Promise<Owed[]> {
  if (!people.length) return [];
  if (kind === "fund") {
    const here = await c.multicall({ allowFailure: false, contracts: people.map((who) => ({ address: desk, abi: deskAbi, functionName: "isIn", args: [id, who] }) as const) });
    return people.filter((_, i) => here[i]).map((who) => ({ who, parts: 1 }));
  }
  const orders = await c.multicall({ allowFailure: false, contracts: people.map((who) => ({ address: desk, abi: vaultDeskAbi, functionName: "orderOf", args: [id, who] }) as const) });
  return people.flatMap((who, i) => { const [here, ...sides] = orders[i]; return here ? [{ who, parts: Math.max(1, sides.filter((h) => !/^0x0+$/.test(h)).length) }] : []; });
}

/* ---------- paying them ---------- */
/** As many as fit in one transaction, in order. The rest go in the next one. */
export function thisTime(owed: readonly Owed[]): Owed[] {
  const out: Owed[] = [];
  let used = 0;
  for (const o of owed) { if (used + o.parts > AT_ONCE) break; out.push(o); used += o.parts; }
  return out;
}
/** `first` opens the batch in the same transaction, and has to work or nothing happens. `off` is for a batch that was called off, where everyone gets their own money back. */
export function handOut(kind: DeskKind, desk: Address, id: bigint, owed: readonly Owed[], { first, off = false }: { first?: Hex; off?: boolean } = {}): Call {
  const now = thisTime(owed), functionName = off && kind === "fund" ? "giveBack" : "claim";
  return {
    address: BUNDLER, abi: bundlerAbi, functionName: "aggregate3",
    args: [[
      ...(first ? [{ target: desk, allowFailure: false, callData: first }] : []),
      // When somebody is quicker and collects their own, that one is skipped and the rest still goes through.
      ...now.map(({ who }) => ({ target: desk, allowFailure: true, callData: encodeFunctionData({ abi: payAbi, functionName, args: [id, who] }) })),
    ]],
    // Skipping would also hide a payout that ran out of gas, so a wallet can't work out by itself how much this needs.
    gas: 400_000n + (first ? 2_500_000n : 0n) + 1_000_000n * BigInt(now.reduce((n, o) => n + o.parts, 0)),
  } as unknown as Call;
}
/** How many wallets a desk really paid, by its own events. All of them name the batch first and the wallet second. */
export const paidIn = (r: Pick<TransactionReceipt, "logs">, desk: Address, id: bigint, people: readonly Address[]) => {
  const names = new Set(people.map((p) => pad(p).toLowerCase())), batch = pad(toHex(id));
  return new Set(r.logs.filter((l) => l.address.toLowerCase() === desk.toLowerCase() && l.topics[1] === batch && names.has((l.topics[2] ?? "").toLowerCase())).map((l) => l.topics[2]!.toLowerCase())).size;
};
export const said = (paid: number, of: number) => (paid >= of ? "Done. Everyone has their part, still sealed." : paid ? `Done. ${paid} of ${of} wallets have their part. The rest can be handed out below.` : "Done. Everyone can collect their part.");

type Desk = { kind: DeskKind; desk: Address; id: bigint };
/**
 * Opens a closed batch, and pays everyone in it at the same time. `make` asks Zama for the proof and gives the call that opens it.
 * Without a list of people it only opens, and everyone collects their own part.
 */
export function openAndPay(c: Reads, me: Address, { kind, desk, id }: Desk, people: readonly Address[] | null | undefined, make: () => Promise<{ call: Call; off?: boolean }>): Pick<Step, "call" | "after"> {
  let owed: Owed[] = [];
  return {
    call: async () => {
      const { call, off } = await make();
      if (!people?.length) return call;
      const open = call as unknown as { abi: Abi; functionName: string; args: readonly unknown[] };
      // Tried by itself first. Inside a bundle, the contract's own words for what's wrong get lost.
      const [left] = await Promise.all([stillOwed(c, kind, desk, id, people).catch(() => [] as Owed[]), c.simulateContract({ ...open, address: desk, account: me })]);
      owed = left;
      return left.length ? handOut(kind, desk, id, left, { first: encodeFunctionData(open), off }) : call;
    },
    after: (r) => (owed.length ? said(paidIn(r, desk, id, owed.map((o) => o.who)), owed.length) : undefined),
  };
}
/** For a batch that's already open: pays whoever is still waiting. */
export function payTheRest(c: Reads, { kind, desk, id }: Desk, people: readonly Address[], off = false): Pick<Step, "call" | "after"> {
  let owed: Owed[] = [];
  return {
    call: async () => {
      owed = await stillOwed(c, kind, desk, id, people);
      if (!owed.length) throw new Error("Nobody is waiting any more. Everyone already has their part.");
      return handOut(kind, desk, id, owed, { off });
    },
    after: (r) => said(paidIn(r, desk, id, owed.map((o) => o.who)), owed.length),
  };
}
