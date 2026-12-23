import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseEther } from "viem";
import { refused } from "./helpers.js";
import { DAY, setup, usd } from "./fixture.js";

const State = { Pending: 0, Dispatched: 1, Finalized: 2, Canceled: 3 };
/** Three people who already hold sealed units, each asking to take some out. */
async function holders(f: Awaited<ReturnType<typeof setup>>, amounts = ["100", "200", "300"]) {
  const people = [f.ann, f.ben, f.cho];
  await f.usdt.write.mint([f.at(f.trustee), parseEther("1000000")]);
  for (const [i, p] of people.entries()) {
    await f.join(p, "1");
    await f.usdt.write.approve([f.router.address, 2n ** 256n - 1n], { account: p.account });
    await f.router.write.subscribe([parseEther("1000"), 0n, `0x${String(i + 1).repeat(64)}`], { account: p.account });
    await f.share.write.approve([f.units.address, 2n ** 256n - 1n], { account: p.account });
    await f.units.write.wrap([f.at(p), parseEther("500")], { account: p.account });
    await f.order("units", f.exit.address, p, amounts[i]);
  }
  return people;
}
async function askTrustee(f: Awaited<ReturnType<typeof setup>>) {
  await f.time.time.increase(f.window);
  await f.exit.write.dispatchBatch();
  const o = await f.open("exit", 1n);
  await f.exit.write.dispatchBatchCallback([...o.args]);
  return { ...o, order: await f.exit.read.redemptionOf([1n]) };
}

describe("Leaving in private", () => {
  it("asks the trustee once for the total, then pays everyone their share, sealed", async () => {
    const f = await setup();
    const people = await holders(f);
    const { total, args, order } = await askTrustee(f);
    assert.equal(total, usd(600));
    await refused(f.exit.write.dispatchBatchCallback([...args]), "WaitingForTrustee");
    await f.router.write.settleRedemption([order], { account: f.trustee.account });
    await f.exit.write.dispatchBatchCallback([...args], { account: f.eve.account });
    assert.equal((await f.exit.read.batchInfo([1n]))[0], State.Finalized);
    for (const [i, p] of people.entries()) {
      const before = await f.mine("money", p);
      await f.exit.write.claim([1n, f.at(p)]);
      const got = (await f.mine("money", p)) - before, fair = (usd([100, 200, 300][i]) * 10254n) / 10000n;
      assert.ok(got <= fair && fair - got <= 2n, `${got} against ${fair}`);
      assert.equal(await f.mine("units", p), usd([400, 300, 200][i]));
    }
  });

  it("hands the units back when the trustee never pays, even to someone the fund has since dropped", async () => {
    const f = await setup();
    const people = await holders(f);
    const { args } = await askTrustee(f);
    await f.registry.write.setEligible([f.at(f.ben), false]);
    await f.time.time.increase(DAY + 60);
    await f.exit.write.dispatchBatchCallback([...args]);
    assert.equal((await f.exit.read.batchInfo([1n]))[0], State.Canceled);
    for (const p of people) { await f.exit.write.giveBack([1n, f.at(p)]); assert.equal(await f.mine("units", p), usd(500)); }
  });

  it("gives the money back when the trustee cancels", async () => {
    const f = await setup();
    await holders(f);
    const { args, order } = await askTrustee(f);
    await f.router.write.cancelRedemption([order], { account: f.trustee.account });
    await f.exit.write.dispatchBatchCallback([...args]);
    assert.equal((await f.exit.read.batchInfo([1n]))[0], State.Canceled);
    await f.exit.write.quit([1n], { account: f.ann.account });
    assert.equal(await f.mine("units", f.ann), usd(500));
  });

  it("lets a holder leave after the fund drops them, and hides a lone order", async () => {
    const f = await setup();
    await holders(f, ["450", "0.2", "900"]);
    await f.registry.write.setEligible([f.at(f.ann), false]);
    await f.time.time.increase(f.window);
    await f.exit.write.dispatchBatch();
    const { total, args } = await f.open("exit", 1n);
    assert.equal(total, 0n);
    await f.exit.write.dispatchBatchCallback([...args]);
    await f.exit.write.giveBack([1n, f.at(f.ann)]);
    assert.equal(await f.mine("units", f.ann), usd(500));
  });
});
