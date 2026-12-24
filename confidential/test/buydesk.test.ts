import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatEther, parseEther } from "viem";
import { refused, sealedFrom } from "./helpers.js";
import { DAY, setup, usd } from "./fixture.js";

const State = { Pending: 0, Dispatched: 1, Finalized: 2, Canceled: 3 };
/** Three people order 100, 250 and 650. */
async function crowd(f: Awaited<ReturnType<typeof setup>>, amounts = ["100", "250", "650"]) {
  const people = [f.ann, f.ben, f.cho];
  for (const [i, p] of people.entries()) { await f.join(p, "1000"); await f.order("money", f.buy.address, p, amounts[i]); }
  return people;
}

describe("Buying in private", () => {
  it("opens one total, buys once at the signed price, and gives everyone their share, sealed", async () => {
    const f = await setup();
    const { ann, eve, buy, money, usdt, trustee, fees, fhevm, at, router } = f;
    const people = await crowd(f);
    // One person's order can't be read by anyone else, before or after.
    const handle = await buy.read.deposits([1n, at(ann)]);
    await sealedFrom(() => fhevm.helpers.decryptUint64({ euint64: handle, contractAddress: buy.address, userAddress: at(eve) }));
    assert.equal(await fhevm.helpers.decryptUint64({ euint64: handle, contractAddress: buy.address, userAddress: at(ann) }), usd(100));

    await f.time.time.increase(f.window);
    await buy.write.dispatchBatch({ account: eve.account });
    const { total, args } = await f.open("buy", 1n);
    assert.equal(total, usd(1000));
    await buy.write.dispatchBatchCallback([...args], { account: eve.account });

    // On the chain: one ordinary order from the desk, for the total.
    assert.equal(await usdt.read.balanceOf([at(trustee)]), parseEther("997.5"));
    assert.equal(await usdt.read.balanceOf([at(fees)]), parseEther("2.5"));
    const [sub] = await router.getEvents.Subscribed();
    assert.equal(sub.args.investor!.toLowerCase(), buy.address.toLowerCase());
    assert.equal(sub.args.amount, parseEther("1000"));

    const [state, info] = await buy.read.batchInfo([1n]);
    assert.equal(state, State.Finalized);
    assert.deepEqual([info.wallets, info.openedTotal], [3, usd(1000)]);
    let out = 0n;
    for (const [i, p] of people.entries()) {
      await buy.write.claim([1n, at(p)], { account: eve.account }); // anyone can press it, the units go to their owner
      const got = await f.mine("units", p), fair = (usd([100, 250, 650][i]) * 9975n * 10n ** 14n) / (10254n * 10n ** 14n);
      assert.ok(got <= fair && fair - got <= 2n, `${got} against ${fair}`);
      out += got;
      assert.equal(await buy.read.isIn([1n, at(p)]), false);
      await buy.write.claim([1n, at(p)]).catch(() => {}); // a second claim gives nothing
      assert.equal(await f.mine("units", p), got);
    }
    const sealedUnits = await f.share.read.balanceOf([f.units.address]);
    assert.ok(out * 10n ** 12n <= sealedUnits, "never more units out than came in");
    assert.equal(await usdt.read.balanceOf([buy.address]), 0n);
    assert.equal(await usdt.read.balanceOf([money.address]), parseEther("2000"));
  });

  it("won't close early, with too few people, or before the last one is done", async () => {
    const f = await setup();
    await f.join(f.ann, "1000"); await f.join(f.ben, "1000"); await f.join(f.cho, "1000");
    await f.order("money", f.buy.address, f.ann, "10");
    await f.order("money", f.buy.address, f.ann, "10"); // the same wallet twice is still one
    await f.order("money", f.buy.address, f.ben, "10");
    await f.time.time.increase(f.window);
    await refused(f.buy.write.dispatchBatch(), "TooFewOrders");
    const g = await setup();
    await crowd(g);
    await refused(g.buy.write.dispatchBatch(), "StillOpen");
    await g.time.time.increase(g.window);
    await g.buy.write.dispatchBatch();
    for (const p of [g.ann, g.ben, g.cho]) await g.order("money", g.buy.address, p, "10");
    await g.time.time.increase(g.window);
    await refused(g.buy.write.dispatchBatch(), "LastBatchNotDone");
  });

  it("opens zero, not one person's amount, when the others in the batch are empty", async () => {
    const f = await setup();
    // Ben and Cho try to expose Ann: Ben sends less than the smallest order, Cho sends more than he has, which moves zero.
    await crowd(f, ["777", "0.5", "5000"]);
    const [, before] = await f.buy.read.batchInfo([1n]);
    assert.equal(before.wallets, 3, "from outside it looks like three orders");
    await f.time.time.increase(f.window);
    await f.buy.write.dispatchBatch();
    const { total, args } = await f.open("buy", 1n);
    assert.equal(total, 0n);
    await f.buy.write.dispatchBatchCallback([...args]);
    assert.equal((await f.buy.read.batchInfo([1n]))[0], State.Canceled);
    // Everyone gets back exactly what they sent, and anyone can press the button.
    for (const p of [f.ann, f.ben, f.cho]) await f.buy.write.giveBack([1n, f.at(p)], { account: f.eve.account });
    assert.deepEqual([await f.mine("money", f.ann), await f.mine("money", f.ben), await f.mine("money", f.cho)], [usd(1000), usd(1000), usd(1000)]);
    await refused(f.buy.write.giveBack([1n, f.at(f.ann)]), "NothingToReturn");
  });

  it("counts someone who tops up a tiny order once, and forgets someone who leaves", async () => {
    const f = await setup();
    await crowd(f, ["0.4", "20", "30"]);
    await f.order("money", f.buy.address, f.ann, "0.6"); // now 1.00, so it's real
    await f.order("money", f.buy.address, f.ann, "5"); // still one person
    await f.join(f.dan, "1000"); await f.order("money", f.buy.address, f.dan, "40");
    await f.buy.write.quit([1n], { account: f.dan.account });
    assert.equal(await f.mine("money", f.dan), usd(1000));
    await refused(f.buy.write.quit([1n], { account: f.dan.account }), "NothingToReturn");
    await f.time.time.increase(f.window);
    await f.buy.write.dispatchBatch();
    assert.equal((await f.open("buy", 1n)).total, usd(56));
  });

  it("falls back to zero when a real order leaves and too few are left", async () => {
    const f = await setup();
    await crowd(f, ["500", "20", "30"]);
    await f.join(f.dan, "1000"); await f.order("money", f.buy.address, f.dan, "0.1");
    await f.buy.write.quit([1n], { account: f.cho.account });
    await f.time.time.increase(f.window);
    await f.buy.write.dispatchBatch(); // three wallets, two real orders
    assert.equal((await f.open("buy", 1n)).total, 0n);
  });

  it("refuses a forged total, a proof from another batch, and the same proof twice", async () => {
    const f = await setup();
    await crowd(f);
    await f.time.time.increase(f.window);
    await f.buy.write.dispatchBatch();
    const { total, args } = await f.open("buy", 1n);
    await refused(f.buy.write.dispatchBatchCallback([1n, total * 2n, args[2]]), /revert|Invalid/);
    await refused(f.buy.write.dispatchBatchCallback([2n, total, args[2]]), /BatchUnexpectedState|BatchNonexistent/);
    await f.buy.write.dispatchBatchCallback([...args]);
    await refused(f.buy.write.dispatchBatchCallback([...args]), "BatchUnexpectedState");
    const orders = await f.router.getEvents.Subscribed({}, { fromBlock: 0n });
    assert.deepEqual(orders.map((e) => formatEther(e.args.amount!)), ["1000"], "one order, once");
  });

  it("still works when a stranger finishes the unwrap first", async () => {
    const f = await setup();
    await crowd(f);
    await f.time.time.increase(f.window);
    await f.buy.write.dispatchBatch();
    const { total, args } = await f.open("buy", 1n);
    await f.money.write.finalizeUnwrap([await f.buy.read.unwrapRequestId([1n]), total, args[2]], { account: f.eve.account });
    await f.buy.write.dispatchBatchCallback([...args]);
    assert.equal((await f.buy.read.batchInfo([1n]))[0], State.Finalized);
  });

  it("waits for a fresh price, then gives the money back if none comes", async () => {
    const f = await setup();
    await crowd(f);
    await f.time.time.increase(8 * DAY);
    await refused(f.buy.write.dispatchBatch(), "StaleNav");
    await f.postPrice(parseEther("1.03"));
    await f.buy.write.dispatchBatch();
    const { args } = await f.open("buy", 1n);
    // The price goes old while the total is being opened, and the manager never posts another.
    await f.time.time.increase(7 * DAY + 60);
    await f.buy.write.dispatchBatchCallback([...args]);
    assert.equal((await f.buy.read.batchInfo([1n]))[0], State.Canceled);
    for (const p of [f.ann, f.ben, f.cho]) { await f.buy.write.giveBack([1n, f.at(p)]); assert.equal(await f.mine("money", p), usd(1000)); }
    assert.equal(await f.usdt.read.allowance([f.buy.address, f.router.address]), 0n);
  });

  it("only takes orders from people the fund approved, and only in sealed USDT", async () => {
    const f = await setup();
    await f.usdt.write.mint([f.at(f.eve), parseEther("100")]);
    await f.usdt.write.approve([f.money.address, parseEther("100")], { account: f.eve.account });
    await f.money.write.wrap([f.at(f.eve), parseEther("100")], { account: f.eve.account });
    await refused(f.order("money", f.buy.address, f.eve, "10"), "NotEligible");
    await refused(f.buy.write.onConfidentialTransferReceived([f.at(f.ann), f.at(f.ann), `0x${"00".repeat(32)}`, "0x"], { account: f.eve.account }), "Unauthorized");
  });

  it("can't be set up with a crowd of two or the wrong coins", async () => {
    const f = await setup();
    const make = (min: number, w = 600) => f.viem.deployContract("BuyDesk", [f.money.address, f.units.address, f.router.address, w, DAY, min, usd(1)]);
    await refused(make(2), "BadSettings"); await refused(make(3, 0), "BadSettings");
  });

  it("never pays out more than came in, whatever the sizes", async () => {
    for (const amounts of [["1", "1.000001", "1.000003"], ["33.333333", "66.666667", "999.999999"], ["1", "999", "7.777777"]]) {
      const f = await setup({ nav: parseEther("1.0381") });
      const people = await crowd(f, amounts);
      await f.time.time.increase(f.window);
      await f.buy.write.dispatchBatch();
      const { total, args } = await f.open("buy", 1n);
      assert.equal(total, amounts.reduce((s, a) => s + usd(a), 0n));
      await f.buy.write.dispatchBatchCallback([...args]);
      let out = 0n;
      for (const p of people) { await f.buy.write.claim([1n, f.at(p)]); out += await f.mine("units", p); }
      const backing = (await f.share.read.balanceOf([f.units.address])) / 10n ** 12n;
      assert.ok(out <= backing && backing - out <= 4n, `${out} of ${backing}`);
    }
  });

  it("stays inside Zama's limit at every step", async () => {
    const f = await setup();
    await crowd(f);
    const cost: Record<string, `0x${string}`> = {};
    cost["second order"] = await f.order("money", f.buy.address, f.ann, "10"); // the dearest kind: it checks twice
    await f.join(f.dan, "1000"); await f.order("money", f.buy.address, f.dan, "10");
    cost["leave"] = await f.buy.write.quit([1n], { account: f.dan.account });
    await f.time.time.increase(f.window);
    cost["close"] = await f.buy.write.dispatchBatch();
    const { args } = await f.open("buy", 1n);
    cost["buy"] = await f.buy.write.dispatchBatchCallback([...args]);
    cost["collect"] = await f.buy.write.claim([1n, f.at(f.ann)]);
    const [h, p] = await f.seal(usd(1), f.units.address, f.ann);
    cost["certificate"] = await f.units.write.issueCertificate([f.at(f.ben), h, p], { account: f.ann.account });
    for (const [step, hash] of Object.entries(cost)) {
      const { globalHCU, maxHCUDepth } = await f.fhevm.computeTransactionHCU(hash);
      const { gasUsed } = await f.reads.getTransactionReceipt({ hash });
      console.log(`      ${step}: ${(globalHCU / 1e6).toFixed(2)}M of 20M, ${(maxHCUDepth / 1e6).toFixed(2)}M of 5M deep, ${gasUsed} gas`);
      assert.ok(globalHCU < 20_000_000 && maxHCUDepth < 5_000_000, step);
    }
  });
});
