import { NextResponse } from "next/server";
import { createPublicClient, http, isAddress, numberToHex, pad, parseAbi, parseEventLogs, toEventSelector, type Address, type RpcLog, formatLog } from "viem";
import { bscTestnet } from "viem/chains";
import { BOTH } from "@/lib/both";
import { deployment, isDeployed } from "@/lib/deployment";
import { BSC_TESTNET_RPCS, testnetReads } from "@/lib/wagmi";
import { isPruned, scan, type Range } from "@/lib/history";
import type { Receipt, ReceiptKind, ReceiptsResult } from "@/lib/receipts";
import { limiter, visitor } from "@/lib/server/limit";
import { PUBLISHED_VAULTS, vaultAt } from "@/lib/vaults";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const abi = parseAbi([
  "event Subscribed(bytes32 indexed orderId, address indexed investor, uint256 amount, uint256 fee, uint256 shares, uint256 nav, address trustee)",
  "event RedemptionRequested(bytes32 indexed orderId, address indexed investor, uint256 shares)",
  "event RedemptionSettled(bytes32 indexed orderId, address indexed investor, uint256 shares, uint256 payout, uint256 nav)",
  "event RedemptionCancelled(bytes32 indexed orderId, address indexed investor, uint256 shares)",
  "event Bought(bytes32 indexed orderId, address indexed investor, address indexed fund, uint256 amount, uint256 fee, uint256 units, uint256 nav, bool fromVault)",
  "event Deposit(address indexed sender, address indexed owner, uint256 assets, uint256 shares)",
  "event Withdraw(address indexed sender, address indexed receiver, address indexed owner, uint256 assets, uint256 shares)",
]);
const SIGNATURES = abi.map((e) => toEventSelector(e));

/** publicnode serves up to 10,000 blocks per eth_getLogs, but keeps only the last few hours of events (see lib/history). */
const client = createPublicClient({ chain: bscTestnet, transport: http(BSC_TESTNET_RPCS[0], { timeout: 5_000, retryCount: 2, retryDelay: 250 }) });
/** Blocks and times can come from any of the servers. */
const blocks = createPublicClient({ chain: bscTestnet, transport: testnetReads(5_000) });
/** These keep every event, but allow only 1,000 blocks and a few questions at a time. */
const FULL = ["https://97.rpc.thirdweb.com", "https://bnb-testnet.api.onfinality.io/public"].map((url) => createPublicClient({ chain: bscTestnet, transport: http(url, { timeout: 4_000, retryCount: 0 }) }));
/** History is served in fixed pages of blocks, about three days each, so a finished page never needs reading again. */
const PAGE = 640_000n;
/** How long one read may spend on doubtful spots. The rest are reported as unchecked and tried again next time. */
const PATIENCE = 10_000;

/**
 * Every event we care about has the investor in the same indexed slot, so one filter covers all funds, the vaults and Both Sides at
 * once. Naming the wallet also keeps doubtful spots rare. (Our app always withdraws from the vault to the owner's wallet.)
 */
async function read(investor: Address, [oldest, latest]: Range, both: Address | null): Promise<{ receipts: Receipt[]; unsure: Range[] }> {
  const address = [...deployment.funds.map((f) => f.router), ...Object.values(PUBLISHED_VAULTS), ...(both ? [both] : [])];
  const ask = (c: typeof client) => (a: bigint, b: bigint) =>
    c.request({ method: "eth_getLogs", params: [{ address, topics: [SIGNATURES, null, pad(investor)], fromBlock: numberToHex(a), toBlock: numberToHex(b) }] }) as Promise<RpcLog[]>;
  const stop = Date.now() + PATIENCE;
  // If it doesn't answer at all, the servers below are asked instead, the same way as for deleted events.
  const recent = (a: bigint, b: bigint) => ask(client)(a, b).catch((e) => { throw isPruned(e) ? e : new Error("pruned: no answer"); });
  const { items: logs, unsure } = await scan<RpcLog>(oldest, latest, recent, async (a, b) => {
    if (Date.now() > stop) throw new Error("Out of time");
    for (const c of FULL.slice(0, -1)) {
      const found = await ask(c)(a, b).catch(() => null);
      if (found) return found;
    }
    return ask(FULL[FULL.length - 1])(a, b);
  });
  const receipts = parseEventLogs({ abi, logs: logs.map((l) => formatLog(l)) as never }).map((l) => {
    const log = l as unknown as { eventName: ReceiptKind; address: Address; transactionHash: string; blockNumber: bigint; logIndex: number; args: Record<string, bigint> & { fund?: Address; fromVault?: boolean } };
    // Both Sides names the fund it bought from. A fund's own record comes from the fund itself.
    const at = (log.args.fund ?? log.address).toLowerCase(), fund = deployment.funds.find((f) => f.router.toLowerCase() === at), vault = fund ? undefined : vaultAt(log.address);
    return {
      id: `${log.transactionHash}-${log.logIndex}`,
      kind: log.args.fromVault ? "Moved" : log.eventName,
      product: fund?.name ?? vault?.name ?? "Stablecoin Vault",
      ...(vault && vault.id !== "USDT" ? { coin: vault.sym, places: vault.places } : {}),
      txHash: log.transactionHash,
      blockNumber: String(log.blockNumber),
      amount: log.args.amount ?? log.args.payout ?? log.args.assets,
      units: fund ? log.args.units ?? log.args.shares : undefined,
      nav: log.args.nav,
    };
  }).map((r) => ({ ...r, amount: r.amount?.toString(), units: r.units?.toString(), nav: r.nav?.toString() }));
  return { receipts, unsure };
}

type Page = { to: bigint; receipts: Receipt[]; unsure: Range[] };
/** What this server has already read, and what it's reading now, by wallet and page. */
const seen = new Map<string, Page>();
const reading = new Map<string, Promise<Page>>();
/** The first read of a page of history takes dozens of questions to the chain. Nobody needs many of those, and a stranger could use them to wear the public servers out. */
const firstReads = limiter(40, 600_000), everyonesFirst = limiter(600, 600_000);
class Busy extends Error {}

/** Reads only what's missing: new blocks, and any spot that couldn't be checked last time. */
async function topUp(investor: Address, known: Page | undefined, start: bigint, end: bigint, both: Address | null): Promise<Page> {
  // Go back over the last few blocks each time in case the chain reorganised.
  const from = known && known.to - 20n > start ? known.to - 20n : start;
  const missing: Range[] = known && known.to >= end ? known.unsure : [...(known?.unsure.filter(([, b]) => b < from) ?? []), [from, end]];
  const receipts = (known?.receipts ?? []).filter((r) => known!.to >= end || BigInt(r.blockNumber) < from);
  const unsure: Range[] = [];
  for (const range of missing) {
    const fresh = await read(investor, range, both);
    receipts.push(...fresh.receipts);
    unsure.push(...fresh.unsure);
  }
  return { to: end, receipts: receipts.sort((a, b) => Number(BigInt(b.blockNumber) - BigInt(a.blockNumber))), unsure };
}

async function readPage(investor: Address, page: bigint, start: bigint, end: bigint, both: Address | null, who: string): Promise<Page> {
  const key = `${investor}:${page}:${both}`.toLowerCase();
  const known = seen.get(key);
  if (known && !known.unsure.length && known.to >= end) return known;
  const busy = reading.get(key); // a second tab, or an impatient refresh, waits for the first
  if (busy) return busy;
  if (!known && !(firstReads(who) && everyonesFirst())) throw new Busy();
  if (seen.size > 600) seen.clear();
  const job = topUp(investor, known, start, end, both).then((r) => (seen.set(key, r), r)).finally(() => reading.delete(key));
  reading.set(key, job);
  return job;
}

/** Receipts come straight from contract events, newest page first. No database: the chain is the record. */
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const raw = params.get("address");
  const asked = params.get("page");
  // Both Sides, when it was just published and isn't in the code yet. It only changes what the person asking sees.
  const spot = params.get("both");
  if (!raw || !isAddress(raw)) return NextResponse.json({ error: "A wallet address is needed." }, { status: 400 });
  if (spot !== null && !isAddress(spot)) return NextResponse.json({ error: "That isn’t an address." }, { status: 400 });
  if (asked !== null && !/^\d{1,9}$/.test(asked)) return NextResponse.json({ error: "Unknown page." }, { status: 400 });
  if (!isDeployed) return NextResponse.json({ receipts: [], since: null, next: null, complete: true, unsure: 0 } satisfies ReceiptsResult);
  try {
    const latest = await blocks.getBlockNumber({ cacheTime: 0 });
    const deployed = BigInt(deployment.deployBlock || 0);
    const page = asked === null ? latest / PAGE : BigInt(asked);
    const start = page * PAGE > deployed ? page * PAGE : deployed;
    const end = (page + 1n) * PAGE - 1n < latest ? (page + 1n) * PAGE - 1n : latest;
    if (start > end) return NextResponse.json({ error: "Unknown page." }, { status: 400 });

    const { receipts, unsure } = await readPage(raw, page, start, end, BOTH ?? spot, visitor(req));
    const first = await blocks.getBlock({ blockNumber: start }).catch(() => null);
    return NextResponse.json({ receipts, since: first ? Number(first.timestamp) : null, next: start > deployed ? Number(page - 1n) : null, complete: start <= deployed, unsure: unsure.length } satisfies ReceiptsResult);
  } catch (e) {
    if (e instanceof Busy) return NextResponse.json({ error: "That’s a lot of records at once. Try again in a few minutes." }, { status: 429 });
    console.warn("[receipts] RPC failed", e instanceof Error ? e.message.split("\n")[0] : e);
    return NextResponse.json({ error: "Couldn't read your records from BNB Chain. Try again in a minute." }, { status: 502 });
  }
}
