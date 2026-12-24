/**
 * Keeps price ranges in range for people who asked for it. It reads every range under the helper's watch, and moves the ones that
 * are ready. Run it every few minutes, for example from cron:
 *
 *   npm run ranges         looks, and moves what's ready
 *   LOOK=1 npm run ranges  only looks, and needs no key
 *
 * The wallet that runs it only pays the network fee. It can't choose where anything goes: the contract gives every range and all the
 * change back to its owner, within the limits that owner set. Use a wallet of its own, with a little test BNB and nothing else in it,
 * and put its key in KEEPER_PRIVATE_KEY in contracts/.env. Without one, it uses DEPLOYER_PRIVATE_KEY.
 */
import { network, ethers } from "hardhat";
import live from "../../web/src/config/ranges.bscTestnet.json";

const WHY = ["Ready", "NotWatched", "Ended", "NotYoursNow", "NoPermission", "Empty", "TooSoon", "InRange", "PriceJumping", "NoHistory"] as const;
const PAGE = 50n, MOST = 20;

async function main() {
  const look = process.env.LOOK === "1", at = process.env.HELPER || live.address;
  if (!at || !ethers.isAddress(at)) throw new Error("No helper yet. Publish it from the app's Publish page, then set HELPER or put its address in web/src/config/ranges.bscTestnet.json.");
  if ((await ethers.provider.getCode(at)) === "0x") throw new Error(`There's no contract at ${at} on ${network.name}.`);
  const own = process.env.KEEPER_PRIVATE_KEY, me = own ? new ethers.Wallet(own, ethers.provider) : (await ethers.getSigners())[0];
  if (!look && !me) throw new Error("No wallet to pay the fee with. Set KEEPER_PRIVATE_KEY in contracts/.env, or use LOOK=1.");
  const helper = (await ethers.getContractAt("RangeKeeper", at)).connect(look ? ethers.provider : me), all: bigint = await helper.count(), found: { id: bigint; why: string }[] = [];
  for (let from = 0n; from < all; from += PAGE) { const [ids, whys] = await helper.page(from, PAGE); ids.forEach((id: bigint, i: number) => found.push({ id, why: WHY[Number(whys[i])] })); }
  const sum = WHY.map((w) => [w, found.filter((f) => f.why === w).length] as const).filter(([, n]) => n).map(([w, n]) => `${n} ${w}`).join(", ");
  console.log(`${new Date().toISOString()} ${all} under watch${sum ? `: ${sum}` : ""}`);
  if (look) return;
  let moved = 0, failed = 0;
  for (const { id } of found.filter((f) => f.why === "Ready").slice(0, MOST)) {
    try {
      // Tried first, so a move that would cost more than its owner allows never costs us a fee.
      await helper.move.staticCall(id);
      const r = await (await helper.move(id)).wait(); moved++;
      console.log(`  moved ${id}  gas ${r!.gasUsed}  ${r!.hash}`);
    } catch (e) { const x = e as { revert?: { name?: string }; shortMessage?: string }; failed++; console.log(`  left ${id}: ${x.revert?.name ?? x.shortMessage ?? "it didn't go through"}`); }
  }
  // Rules that can never run again are cleared away, a few at a time, so the list stays short.
  for (const { id } of found.filter((f) => f.why === "Ended" || f.why === "NotYoursNow").slice(0, MOST)) await helper.clear(id).then((t) => t.wait()).then(() => console.log(`  cleared ${id}`), () => {});
  console.log(`  ${moved} moved, ${failed} left`);
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exitCode = 1; });
