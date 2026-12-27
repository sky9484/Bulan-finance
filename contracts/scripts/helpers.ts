/**
 * Auto-rebalance, for people who asked for it. It reads every range and every loop under the two helpers' watch, and acts on the ones
 * that are ready: a range that left today's price moves back around it, and a loop that came close to a sale gets smaller. Run it every
 * few minutes, for example from cron:
 *
 *   npm run helpers         looks, and does what's ready
 *   LOOK=1 npm run helpers  only looks, and needs no key
 *
 * The wallet that runs it only pays the network fee. It can't choose where anything goes: the contracts give everything back to its
 * owner, within the limits that owner set. Use a wallet of its own, with a little test BNB and nothing else in it, and put its key in
 * KEEPER_PRIVATE_KEY in contracts/.env. Without one, it uses DEPLOYER_PRIVATE_KEY.
 */
import { network, ethers } from "hardhat";
import live from "../../web/src/config/helpers.bscTestnet.json";

const RANGE = ["Ready", "NotWatched", "Ended", "NotYoursNow", "NoPermission", "Empty", "TooSoon", "InRange", "PriceJumping", "NoHistory"] as const;
const LOOP = ["Ready", "NotWatched", "Ended", "NoPermission", "NoLoan", "Safe", "TooLate", "NoPrice"] as const;
/** How many it helps in one run, and how many it tries. It starts somewhere else in the list each time, so a rule that always fails can't keep the others waiting. */
const PAGE = 50n, MOST = 20, TRIES = 200, ROUNDS = 8;
const turned = <T,>(all: T[]): T[] => { const n = all.length ? Math.floor(Math.random() * all.length) : 0; return [...all.slice(n), ...all.slice(0, n)]; };
type Wallet = Awaited<ReturnType<typeof ethers.getSigners>>[number] | InstanceType<typeof ethers.Wallet>;

const stamp = () => new Date().toISOString();
const sum = (names: readonly string[], found: string[]) => names.map((w) => [w, found.filter((f) => f === w).length] as const).filter(([, n]) => n).map(([w, n]) => `${n} ${w}`).join(", ");
const reason = (e: unknown) => { const x = e as { revert?: { name?: string }; shortMessage?: string; message?: string }; return x.revert?.name ?? x.shortMessage ?? x.message ?? "it didn't go through"; };
const open = async (name: string, at: string, me: Wallet | null) => { if (!ethers.isAddress(at) || (await ethers.provider.getCode(at)) === "0x") throw new Error(`There's no contract at ${at} on ${network.name}.`); return (await ethers.getContractAt(name, at)).connect(me ?? ethers.provider) as Awaited<ReturnType<typeof ethers.getContractAt>>; };

async function ranges(at: string, me: Wallet | null) {
  const helper = await open("RangeKeeper", at, me), all: bigint = await helper.count(), found: { id: bigint; why: string }[] = [];
  for (let from = 0n; from < all; from += PAGE) { const [ids, whys] = await helper.page(from, PAGE); ids.forEach((id: bigint, i: number) => found.push({ id, why: RANGE[Number(whys[i])] })); }
  const s = sum(RANGE, found.map((f) => f.why));
  console.log(`${stamp()} ranges: ${all} under watch${s ? `, ${s}` : ""}`);
  if (!me) return;
  let moved = 0, left = 0;
  for (const { id } of turned(found.filter((f) => f.why === "Ready")).slice(0, TRIES)) {
    if (moved >= MOST) break;
    try {
      // Tried first, so a move that would cost more than its owner allows never costs us a fee.
      await helper.move.staticCall(id);
      const r = await (await helper.move(id)).wait(); moved++;
      console.log(`  moved ${id}  gas ${r!.gasUsed}  ${r!.hash}`);
    } catch (e) { left++; console.log(`  left ${id}: ${reason(e)}`); }
  }
  // Rules that can never run again are cleared away, a few at a time, so the list stays short.
  for (const { id } of found.filter((f) => f.why === "Ended" || f.why === "NotYoursNow").slice(0, MOST)) await helper.clear(id).then((t: { wait: () => Promise<unknown> }) => t.wait()).then(() => console.log(`  cleared ${id}`), () => {});
  console.log(`  ${moved} moved, ${left} left`);
}

/** A swap from Venus's own test service, signed for the helper and for nobody else. */
async function quote(give: string, get: string, amount: bigint, to: string, swapper: string): Promise<string> {
  const q = new URLSearchParams({ chainId: "97", tokenInAddress: give, tokenOutAddress: get, exactAmountInMantissa: String(amount), type: "exact-in", slippagePercentage: "0.005", recipientAddress: to, refundAddress: to, shouldTransferToReceiver: "true", deadlineTimestampSecs: String(Math.max(Math.floor(Date.now() / 1000), (await ethers.provider.getBlock("latest"))!.timestamp) + 1200) });
  const r = await fetch(`https://testnetapi.venus.io/find-swap?${q}`, { signal: AbortSignal.timeout(20_000) }), body = (await r.json().catch(() => null)) as { quotes?: { amountIn?: unknown; swapHelperMulticall?: { target?: unknown; calldata?: { encodedCall?: unknown } } }[] } | null;
  const x = body?.quotes?.[0], data = x?.swapHelperMulticall?.calldata?.encodedCall;
  if (!x || String(x.amountIn) !== String(amount) || String(x.swapHelperMulticall?.target).toLowerCase() !== swapper.toLowerCase() || !ethers.isHexString(data)) throw new Error("Venus's test swap service gave no usable price.");
  return data as string;
}

async function loops(at: string, me: Wallet | null) {
  const helper = await open("LoopKeeper", at, me), all: bigint = await helper.count(), found: { who: string; why: string; room: bigint }[] = [], swapper: string = await helper.swapper();
  for (let from = 0n; from < all; from += PAGE) { const [who, looks] = await helper.page(from, PAGE); who.forEach((w: string, i: number) => found.push({ who: w, why: LOOP[Number(looks[i].why)], room: BigInt(looks[i].room) })); }
  const s = sum(LOOP, found.map((f) => f.why));
  console.log(`${stamp()} loops: ${all} under watch${s ? `, ${s}` : ""}`);
  if (!me) return;
  const coinOf = async (market: string): Promise<string> => (await ethers.getContractAt("IVenusMarket", market)).underlying();
  let helped = 0, left = 0;
  // The loans closest to a sale go first, and the same sale can't hold up the rest.
  for (const { who } of turned(found.filter((f) => f.why === "Ready")).sort((a, b) => (a.room < b.room ? -1 : a.room > b.room ? 1 : 0)).slice(0, TRIES)) {
    if (helped >= MOST) break;
    let rounds = 0;
    try {
      const rule = await helper.rules(who), coin = await coinOf(rule.coin), loan = await coinOf(rule.loan);
      // Venus only lets out so much of the coin at a time, so a big loan can take a few rounds.
      for (; rounds < ROUNDS; rounds++) {
        const k = await helper.look(who);
        if (LOOP[Number(k.why)] !== "Ready") break;
        // A second of interest makes the most a hair smaller, so this asks for a hair less.
        const sell: bigint = k.most - k.most / 1000n, swap = await quote(coin, loan, sell, at, swapper);
        await helper.trim.staticCall(who, sell, swap);
        const r = await (await helper.trim(who, sell, swap)).wait();
        console.log(`  smaller for ${who}  a sale was ${Number(k.room) / 100}% away  gas ${r!.gasUsed}  ${r!.hash}`);
      }
      const now = await helper.look(who); helped++;
      console.log(`  ${who}: ${rounds} ${rounds === 1 ? "round" : "rounds"}, a sale is ${Number(now.room) / 100}% away now`);
    } catch (e) { left++; console.log(`  left ${who} after ${rounds} ${rounds === 1 ? "round" : "rounds"}: ${reason(e)}`); }
  }
  for (const { who } of found.filter((f) => f.why === "Ended").slice(0, MOST)) await helper.clear(who).then((t: { wait: () => Promise<unknown> }) => t.wait()).then(() => console.log(`  cleared ${who}`), () => {});
  console.log(`  ${helped} made smaller, ${left} left`);
}

async function main() {
  const look = process.env.LOOK === "1", range = process.env.HELPER || live.ranges, loop = process.env.LOOP_HELPER || live.loops;
  if (!range && !loop) throw new Error("No helper yet. Publish them from the app's Publish page, then set HELPER and LOOP_HELPER, or put their addresses in web/src/config/helpers.bscTestnet.json.");
  const own = process.env.KEEPER_PRIVATE_KEY, me = look ? null : own ? new ethers.Wallet(own, ethers.provider) : ((await ethers.getSigners())[0] ?? null);
  if (!look && !me) throw new Error("No wallet to pay the fee with. Set KEEPER_PRIVATE_KEY in contracts/.env, or use LOOK=1.");
  // One helper that can't be read doesn't stop the other.
  let bad = 0;
  if (range) await ranges(range, me).catch((e) => { bad++; console.error(`ranges: ${reason(e)}`); });
  if (loop) await loops(loop, me).catch((e) => { bad++; console.error(`loops: ${reason(e)}`); });
  if (bad) process.exitCode = 1;
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exitCode = 1; });
