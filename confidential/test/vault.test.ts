import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseEther } from "viem";
import { refused, sealedFrom } from "./helpers.js";
import { DAY, setup, usd } from "./fixture.js";
import { ONE, State, vaultSide } from "./vaultFixture.js";

/** The contract's own sums. Rounded down, always. */
const toShares = (money: bigint, price: bigint) => (money * ONE) / price, toMoney = (shares: bigint, price: bigint) => (shares * price) / ONE;

describe("A private vault", () => {
  it("lets people in together: one deposit reaches the vault, and everyone gets sealed shares", async () => {
    const f = await vaultSide(), { ann, ben, cho, eve, desk, vault, fhevm, at } = f;
    const amounts = [["100", ann], ["250", ben], ["650", cho]] as const;
    for (const [n, p] of amounts) { await f.stock(p, "1000", "0"); await f.order("in", p, n); }
    const [, mine] = await desk.read.orderOf([1n, at(ann)]);
    await sealedFrom(() => fhevm.helpers.decryptUint64({ euint64: mine, contractAddress: desk.address, userAddress: at(eve) }));
    assert.equal(await fhevm.helpers.decryptUint64({ euint64: mine, contractAddress: desk.address, userAddress: at(ann) }), usd(100));

    const before = await vault.read.totalAssets(), done = await f.settle();
    assert.deepEqual([done.movedIn, done.movedOut, done.info.state, done.info.wallets, done.info.goingIn, done.info.goingOut], [usd(1000), 0n, State.Done, 3, 3, 0]);
    assert.equal((await vault.read.totalAssets()) - before, parseEther("1000"));
    const deposits = await vault.getEvents.Deposit({}, { fromBlock: 0n });
    assert.equal(deposits.at(-1)!.args.sender!.toLowerCase(), desk.address.toLowerCase(), "the vault sees the desk, and nobody else");

    let out = 0n;
    for (const [n, p] of amounts) {
      await desk.write.claim([1n, at(p)], { account: eve.account }); // anyone can press it, the shares go to their owner
      assert.equal(await f.has("shares", p), toShares(usd(n), done.info.inPrice));
      await refused(desk.write.claim([1n, at(p)]), "NothingHere");
      out += await f.has("shares", p);
    }
    const backing = (await vault.read.balanceOf([f.shares.address])) / 10n ** 18n;
    assert.ok(out <= backing && backing - out <= 4n, `${out} of ${backing}`);
    // Worth what they put in, to a few millionths.
    const worth = await vault.read.convertToAssets([out * 10n ** 18n]);
    assert.ok(parseEther("1000") - worth < parseEther("0.00001"), String(worth));
  });

  it("lets people in and out meet inside, and only the difference opens", async () => {
    const f = await vaultSide(), { ann, ben, cho, eve, desk, vault, fhevm, at } = f;
    for (const p of [ann, ben, cho]) await f.stock(p);
    await f.order("in", ann, "900"); await f.order("in", ben, "300"); await f.order("out", cho, "700");
    const had = { ann: await f.has("shares", ann), cho: await f.has("money", cho) }, before = await vault.read.totalAssets();
    const { info, movedIn, movedOut } = await f.settle();
    assert.equal(movedIn, usd(1200) - toMoney(usd(700), info.price));
    assert.deepEqual([movedOut, info.goingIn, info.goingOut, info.outPrice], [0n, 2, 1, info.price]);
    assert.equal((await vault.read.totalAssets()) - before, movedIn * ONE);
    // Nobody can open one side's total, let alone an order.
    const [, , order] = await desk.read.orderOf([1n, at(cho)]);
    await sealedFrom(() => fhevm.helpers.decryptPublicUint64({ euint64: order }));
    await sealedFrom(() => fhevm.helpers.decryptUint64({ euint64: order, contractAddress: desk.address, userAddress: at(eve) }));
    for (const p of [ann, ben, cho]) await desk.write.claim([1n, at(p)]);
    assert.equal((await f.has("shares", ann)) - had.ann, toShares(usd(900), info.inPrice));
    assert.equal((await f.has("money", cho)) - had.cho, toMoney(usd(700), info.price));
    assert.equal(await f.has("shares", cho), usd(4300));
  });

  it("works the other way round when more goes out than in", async () => {
    const f = await vaultSide(), { ann, ben, cho, desk, vault, at } = f;
    for (const p of [ann, ben, cho]) await f.stock(p);
    await f.order("out", ann, "900"); await f.order("out", ben, "300"); await f.order("in", cho, "700");
    const before = await vault.read.totalAssets(), had = await f.has("money", ann), { info, movedIn, movedOut } = await f.settle();
    assert.equal(movedOut, usd(1200) - toShares(usd(700), info.price));
    assert.equal(movedIn, 0n);
    const left = before - (await vault.read.totalAssets()), fair = (movedOut * info.price);
    assert.ok(left >= fair && left - fair < ONE * 3n, `${left} against ${fair}`);
    for (const p of [ann, ben, cho]) await desk.write.claim([1n, at(p)]);
    assert.equal((await f.has("money", ann)) - had, toMoney(usd(900), info.outPrice));
    assert.equal((await f.has("shares", cho)) - usd(5000), toShares(usd(700), info.price));
  });

  it("lets everyone out together", async () => {
    const f = await vaultSide(), people = [f.ann, f.ben, f.cho];
    for (const p of people) { await f.stock(p); await f.order("out", p, "5000"); }
    const had = await f.has("money", f.ann), { info, movedOut } = await f.settle();
    assert.equal(movedOut, usd(15000));
    for (const p of people) { await f.desk.write.claim([1n, f.at(p)]); assert.equal(await f.has("shares", p), 0n); }
    assert.equal((await f.has("money", f.ann)) - had, toMoney(usd(5000), info.outPrice));
    assert.equal(await f.vault.read.balanceOf([f.shares.address]), 0n);
  });

  it("opens zero when too few orders are real, and gives everyone exactly what they sent", async () => {
    const f = await vaultSide(), { ann, ben, cho, dan } = f, all = [ann, ben, cho, dan];
    for (const p of all) await f.stock(p);
    // Ann and Dan are real. Ben sends less than the smallest order, and Cho more than he has, which moves nothing.
    await f.order("in", ann, "777"); await f.order("out", ben, "0.9"); await f.order("in", cho, "9999"); await f.order("out", dan, "250");
    assert.equal((await f.info(1n)).wallets, 4, "from outside it looks like four orders");
    const { info, movedIn, movedOut } = await f.settle();
    assert.deepEqual([movedIn, movedOut, info.state], [0n, 0n, State.Off]);
    for (const p of all) { await f.desk.write.claim([1n, f.at(p)], { account: f.eve.account }); assert.deepEqual([await f.has("money", p), await f.has("shares", p)], [usd(5000), usd(5000)]); }
    await refused(f.desk.write.claim([1n, f.at(ann)]), "NothingHere");
  });

  it("calls it off when both sides match to the last digit, because nothing is left to open", async () => {
    const f = await vaultSide({ yielded: "0" }), all = [f.ann, f.ben, f.cho];
    for (const p of all) await f.stock(p);
    await f.order("in", f.ann, "100"); await f.order("in", f.ben, "50"); await f.order("out", f.cho, "150");
    const { info } = await f.settle();
    assert.deepEqual([info.price, info.state], [ONE, State.Off]);
    for (const p of all) { await f.desk.write.claim([1n, f.at(p)]); assert.deepEqual([await f.has("money", p), await f.has("shares", p)], [usd(5000), usd(5000)]); }
  });

  it("lets you take your order back while it's open, and forgets you", async () => {
    const f = await vaultSide(), { ann, ben, cho, dan, desk } = f;
    for (const p of [ann, ben, cho, dan]) await f.stock(p);
    await f.order("in", ann, "10"); await f.order("out", ann, "20"); await f.order("in", ann, "5"); // both ways, still one wallet
    let i = await f.info(1n);
    assert.deepEqual([i.wallets, i.goingIn, i.goingOut], [1, 1, 1]);
    const [, first] = await desk.read.batch([1n]);
    await desk.write.takeBack({ account: ann.account });
    i = await f.info(1n);
    assert.deepEqual([i.wallets, i.goingIn, i.goingOut, i.firstOrderAt, (await desk.read.batch([1n]))[1]], [0, 0, 0, 0, 0], "an empty batch starts over");
    assert.ok(first > 0);
    assert.deepEqual([await f.has("money", ann), await f.has("shares", ann)], [usd(5000), usd(5000)]);
    await refused(desk.write.takeBack({ account: ann.account }), "NothingHere");
    // Dan's big order leaves again, so it's not in what opens. A tiny order topped up counts once.
    await f.order("in", ann, "0.4"); await f.order("in", ann, "0.6"); await f.order("in", ann, "9"); await f.order("in", ben, "20"); await f.order("in", dan, "4000"); await f.order("in", cho, "30");
    await desk.write.takeBack({ account: dan.account });
    assert.equal((await f.settle()).movedIn, usd(60));
  });

  it("doesn't count a real order that left again", async () => {
    const f = await vaultSide(), { ann, ben, cho, dan, desk } = f;
    for (const p of [ann, ben, cho, dan]) await f.stock(p, "5000", "0");
    await f.order("in", ann, "500"); await f.order("in", ben, "20"); await f.order("in", cho, "30"); await f.order("in", dan, "0.1");
    await desk.write.takeBack({ account: cho.account });
    assert.equal((await f.settle()).movedIn, 0n); // three wallets, two real orders
  });

  it("won't close early, with too few wallets, or while the last batch is unfinished", async () => {
    const f = await vaultSide(), people = [f.ann, f.ben, f.cho], { desk } = f;
    for (const p of people) await f.stock(p, "5000", "0");
    await f.order("in", f.ann, "10"); await f.order("in", f.ann, "10"); await f.order("in", f.ben, "10");
    await f.cutoff();
    await refused(desk.write.close(), "TooFewOrders");
    await desk.write.takeBack({ account: f.ann.account }); await desk.write.takeBack({ account: f.ben.account });
    for (const p of people) await f.order("in", p, "10");
    await refused(desk.write.close(), "StillOpen");
    await f.cutoff(); await desk.write.close();
    await refused(desk.write.claim([1n, f.at(f.ann)]), "NotReady");
    for (const p of people) await f.order("in", p, "20");
    await f.cutoff();
    await refused(desk.write.close(), "LastBatchNotDone");
    await desk.write.finish([...(await f.opened(1n)).args]);
    assert.equal((await f.settle()).movedIn, usd(60));
    for (const id of [1n, 2n]) for (const p of people) await desk.write.claim([id, f.at(p)]);
    const { inPrice: a } = await f.info(1n), { inPrice: b } = await f.info(2n);
    assert.equal(await f.has("shares", f.ann), toShares(usd(10), a) + toShares(usd(20), b));
  });
});

describe("What a private vault refuses", () => {
  it("a forged figure, a proof from the other side, another batch, or the same proof twice", async () => {
    const f = await vaultSide(), { ann, ben, cho, desk } = f;
    for (const p of [ann, ben, cho]) await f.stock(p);
    await f.order("in", ann, "900"); await f.order("in", ben, "300"); await f.order("out", cho, "700");
    await f.cutoff(); await desk.write.close();
    const { args, movedIn } = await f.opened(1n), [id, , a, , b] = args;
    await refused(desk.write.finish([id, movedIn * 2n, a, 0n, b]), /revert|Invalid/);
    await refused(desk.write.finish([id, movedIn, a, usd(5), b]), /revert|Invalid/);
    await refused(desk.write.finish([id, 0n, b, movedIn, a]), /revert|Invalid/);
    await refused(desk.write.finish([2n, movedIn, a, 0n, b]), "NotReady");
    await desk.write.finish([...args]);
    await refused(desk.write.finish([...args]), "NotReady");
    // With one side only, nothing may be claimed about the other.
    for (const p of [ann, ben, cho]) await f.order("in", p, "50");
    await f.cutoff(); await desk.write.close();
    const two = await f.opened(2n);
    await refused(desk.write.finish([2n, two.movedIn, two.args[2], usd(1), "0x"]), "NothingToOpen");
    await refused(desk.write.finish([2n, usd(149), two.args[2], 0n, "0x"]), /revert|Invalid/);
    await desk.write.finish([...two.args]);
  });

  it("nothing, when a stranger does the first half of the last step", async () => {
    const f = await vaultSide(), { ann, ben, cho, desk } = f;
    for (const p of [ann, ben, cho]) await f.stock(p);
    await f.order("in", ann, "100"); await f.order("out", ben, "300"); await f.order("out", cho, "700");
    await f.cutoff(); await desk.write.close();
    const o = await f.opened(1n), [m, s] = await desk.read.toOpen([1n]);
    await f.money.write.finalizeUnwrap([m, o.movedIn, o.args[2]], { account: f.eve.account });
    await f.shares.write.finalizeUnwrap([s, o.movedOut, o.args[4]], { account: f.eve.account });
    await refused(desk.write.finish([1n, o.movedIn, o.args[2], o.movedOut + 1n, o.args[4]]), /revert|Invalid/);
    await desk.write.finish([...o.args]);
    assert.equal((await f.info(1n)).state, State.Done);
  });

  it("other coins, strangers who pretend to be a coin, and anyone who wants to move the money", async () => {
    const f = await vaultSide(), fake = [f.at(f.ann), f.at(f.ann), `0x${"00".repeat(32)}`, "0x"] as const;
    await refused(f.desk.write.onConfidentialTransferReceived([...fake], { account: f.eve.account }), "NotOurCoin");
    await f.join(f.ann, "10");
    const [h, p] = await f.seal(usd(1), f.units.address, f.ann);
    await refused(f.units.write.confidentialTransferAndCall([f.desk.address, h, p, "0x"], { account: f.ann.account }), /NotOurCoin|NotEligible/);
    await refused(f.desk.write.move([1n], { account: f.admin.account }), "OnlyTheDesk");
  });

  it("a crowd of two, no window, and a coin the vault doesn't use", async () => {
    const f = await vaultSide(), g = await setup();
    const make = (money: string, orders: number, window = 300, patience = DAY, least = 1n) => f.viem.deployContract("VaultDesk", [money as `0x${string}`, f.shares.address, window, patience, orders, least]);
    await refused(make(f.money.address, 2), "BadSettings"); await refused(make(f.money.address, 3, 0), "BadSettings"); await refused(make(f.money.address, 3, 300, 0), "BadSettings"); await refused(make(f.money.address, 3, 300, DAY, 0n), "BadSettings");
    const other = await f.viem.deployContract("SealedUSDT", [f.vault.address]);
    await refused(make(other.address, 3), "BadSettings");
    assert.ok(g);
  });
});

describe("When the vault misbehaves", () => {
  const trouble = async () => {
    const f = await vaultSide({ moody: true }), people = [f.ann, f.ben, f.cho];
    for (const p of people) await f.stock(p);
    return { f, people, moody: await f.viem.getContractAt("MoodyVault", f.vault.address) };
  };
  for (const way of ["in", "out"] as const) it(`waits a day for a vault that refuses, then gives everyone their own back (more going ${way})`, async () => {
    const { f, people, moody } = await trouble(), other = way === "in" ? "out" : "in";
    await f.order(way, f.ann, "900"); await f.order(way, f.ben, "300"); await f.order(other, f.cho, "100");
    await f.cutoff(); await f.desk.write.close();
    const { args } = await f.opened(1n);
    await moody.write.setRefuses([true]);
    await refused(f.desk.write.finish([...args]), "NotToday");
    await f.time.time.increase(DAY + 60);
    await f.desk.write.finish([...args]);
    assert.equal((await f.info(1n)).state, State.Off);
    for (const p of people) { await f.desk.write.claim([1n, f.at(p)]); assert.deepEqual([await f.has("money", p), await f.has("shares", p)], [usd(5000), usd(5000)]); }
    // Nothing plain is left lying around, and the vault may take nothing.
    assert.deepEqual([await f.usdt.read.balanceOf([f.desk.address]), await f.usdt.read.allowance([f.desk.address, f.vault.address])], [0n, 0n]);
  });

  it("still finishes late when the vault works again", async () => {
    const { f } = await trouble();
    await f.order("in", f.ann, "900"); await f.order("in", f.ben, "300"); await f.order("out", f.cho, "100");
    await f.cutoff(); await f.desk.write.close();
    const { args } = await f.opened(1n);
    await f.time.time.increase(3 * DAY);
    await f.desk.write.finish([...args]);
    assert.equal((await f.info(1n)).state, State.Done);
  });

  it("makes nobody trade at a price that moved by more than one percent", async () => {
    const { f, people, moody } = await trouble();
    await f.order("out", f.ann, "900"); await f.order("out", f.ben, "300"); await f.order("in", f.cho, "100");
    await f.cutoff(); await f.desk.write.close();
    const { args } = await f.opened(1n);
    await moody.write.lose([(await f.vault.read.totalAssets()) / 50n]); // the vault loses 2%
    await refused(f.desk.write.finish([...args]), "PriceMoved");
    await f.time.time.increase(DAY + 60);
    await f.desk.write.finish([...args]);
    assert.equal((await f.info(1n)).state, State.Off);
    for (const p of people) { await f.desk.write.claim([1n, f.at(p)]); assert.deepEqual([await f.has("money", p), await f.has("shares", p)], [usd(5000), usd(5000)]); }
  });

  it("shares a small loss fairly: people going out get what the vault still pays", async () => {
    const { f, people, moody } = await trouble();
    await f.order("out", f.ann, "900"); await f.order("out", f.ben, "300"); await f.order("in", f.cho, "100");
    const { info } = await f.settle(async () => { await moody.write.lose([(await f.vault.read.totalAssets()) / 200n]); }); // 0.5%
    assert.ok(info.outPrice < info.price && info.outPrice > (info.price * 994n) / 1000n);
    assert.equal(info.inPrice, info.price);
    for (const p of people) await f.desk.write.claim([1n, f.at(p)]);
    assert.equal((await f.has("money", f.ann)) - usd(5000), toMoney(usd(900), info.outPrice));
  });

  it("charges people going in for interest that lands between closing and finishing", async () => {
    const f = await vaultSide(), people = [f.ann, f.ben, f.cho];
    for (const p of people) await f.stock(p);
    await f.order("in", f.ann, "900"); await f.order("in", f.ben, "300"); await f.order("out", f.cho, "100");
    const { info } = await f.settle(() => f.pay("50"));
    const now = await f.desk.read.priceNow();
    assert.ok(info.inPrice > info.price && info.inPrice <= now + 1n, `${info.price} ${info.inPrice} ${now}`);
    for (const p of people) await f.desk.write.claim([1n, f.at(p)]);
    assert.equal((await f.has("shares", f.ann)) - usd(5000), toShares(usd(900), info.inPrice));
    assert.equal((await f.has("money", f.cho)) - usd(5000), toMoney(usd(100), info.price));
  });
});
