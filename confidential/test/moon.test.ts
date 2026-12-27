import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { encodeAbiParameters, keccak256, parseEther, zeroAddress, type Hex } from "viem";
import { DAY, usd } from "./fixture.js";
import { refused, sealedFrom } from "./helpers.js";
import { asShares, Goes, HOUR, interest, MOON, moonSide, net, Night, ONE, part, Side, worth } from "./moonFixture.js";

describe("Payday, every full moon", () => {
  it("pays everybody's interest together, and only one total opens", async () => {
    const f = await moonSide(), { ann, ben, cho, eve, at, moon, fhevm } = f, who = [ann, ben, cho], put = ["900", "2500", "4000"];
    for (const [i, p] of who.entries()) { await f.stock(p, "10"); await f.move(p, put[i], Goes.wallet); }
    const before = await Promise.all(who.map(f.saved)), had = await Promise.all(who.map((p) => f.holds("money", p)));
    await f.pay("50"); // the vault earns
    const { wallet, night } = await f.payday(0, who), p = night.price;
    const gains = before.map((m) => interest(m.shares, m.cost, p)), sum = gains.map((g) => net(g, 1000)).reduce((a, b) => a + b);
    assert.deepEqual([wallet!.total, wallet!.state, wallet!.people, night.state], [sum, Side.Paid, 3, Night.Closing]);
    for (const [i, q] of who.entries()) {
      const all = worth(net(gains[i], 1000), wallet!.rate), after = await f.saved(q);
      assert.equal((await f.holds("money", q)) - had[i], all, "their interest, less a tenth");
      assert.equal(after.shares, before[i].shares - gains[i], "only the interest left the savings");
      assert.equal(after.cost, before[i].cost);
      // The savings are still worth what they were, to a few millionths.
      const now = worth(after.shares, p); assert.ok(now >= before[i].cost - 3n && now <= before[i].cost + 3n, `${now} against ${before[i].cost}`);
    }
    // Nobody else can open anything about one person, before or after.
    const m = await moon.read.memberOf([at(ann)]);
    for (const h of [m.shares, m.cost]) { await sealedFrom(() => fhevm.helpers.decryptUint64({ euint64: h, contractAddress: moon.address, userAddress: at(eve) })); await sealedFrom(() => fhevm.helpers.decryptPublicUint64({ euint64: h })); }
    { const once = await f.holds("money", ann); await moon.write.pay([0, [at(ann)]]); assert.equal(await f.holds("money", ann), once, "nobody is paid twice"); }
  });

  it("buys units of a fund with one order for everyone who chose that", async () => {
    const f = await moonSide(), { ann, ben, cho, dan } = f, who = [ann, ben, cho];
    for (const p of [...who, dan]) await f.stock(p, "10");
    for (const p of who) await f.move(p, "5000", Goes.fund);
    await f.move(dan, "5000"); await f.pay("80");
    const before = await f.saved(ann), { fund, wallet, night } = await f.payday(0, [...who, dan]), gain = interest(before.shares, before.cost, night.price);
    assert.deepEqual([wallet, fund!.state, fund!.people, fund!.total], [null, Side.Paid, 3, net(gain, 1000) * 3n]);
    assert.equal(await f.holds("units", ann), worth(net(gain, 1000), fund!.rate));
    // The fund's total is public, so everybody can work out the fee behind it. Dan is the only one left in the pot, and it stays shut for him.
    await f.moon.write.sendFees([0]); assert.equal(await f.holds("shares", f.treasury), 0n);
    // The fund saw one order, from the moon.
    const orders = await f.router.getEvents.Subscribed({}, { fromBlock: 0n }); assert.equal(orders.length, 1);
    assert.equal(orders[0].args.investor!.toLowerCase(), f.moon.address.toLowerCase());
  });

  it("keeps the interest in the savings when that's what you chose, so it earns too", async () => {
    const f = await moonSide(), { ann } = f; await f.stock(ann, "10"); await f.move(ann, "5000");
    const before = await f.saved(ann); await f.pay("100"); await f.payday(0, [ann]);
    const p = (await f.moon.read.night([0])).price, gain = interest(before.shares, before.cost, p), after = await f.saved(ann);
    assert.equal(after.shares, before.shares - part(gain, 1000)); assert.equal(after.cost, worth(before.shares, p));
    await f.pay("100"); await f.payday(1, [ann]);
    const q = (await f.moon.read.night([1])).price, more = interest(after.shares, after.cost, q), fee = await f.moon.read.feeOf([f.at(ann)]);
    assert.equal((await f.saved(ann)).shares, after.shares - part(more, fee)); assert.ok(more > 0n && fee < 1000);
  });

  it("waits for a bigger crowd when fewer than three chose the same place", async () => {
    const f = await moonSide(), { ann, ben, cho, moon, at } = f;
    for (const p of [ann, ben, cho]) await f.stock(p, "10");
    await f.move(ann, "5000", Goes.wallet); await f.move(ben, "5000", Goes.wallet); await f.move(cho, "5000");
    const before = await f.saved(ann); await f.pay("40"); const { wallet } = await f.payday(0, [ann, ben, cho]);
    assert.equal(wallet, null); assert.equal((await moon.read.side([0, Goes.wallet])).state, Side.Off);
    // It stays in, exactly as if she had chosen that, and nothing is taken from it a second time.
    const p0 = (await moon.read.night([0])).price, g0 = interest(before.shares, before.cost, p0), kept = await f.saved(ann); assert.equal(kept.shares, before.shares - part(g0, 1000)); assert.equal(kept.cost, before.cost + worth(net(g0, 1000), p0));
    // Next moon a third person joins them, and that moon's interest is paid.
    await moon.write.choose([Goes.wallet, at(cho)], { account: cho.account }); await f.pay("40");
    const had = await f.holds("money", ann), next = await f.payday(1, [ann, ben, cho]), gain = interest(kept.shares, kept.cost, next.night.price);
    assert.equal((await f.holds("money", ann)) - had, worth(net(gain, 980), next.wallet!.rate)); // the fee has started to fall
  });

  it("opens zero when three came but one has no interest, and nobody can tell which", async () => {
    const f = await moonSide(), { ann, ben, cho } = f; for (const p of [ann, ben, cho]) await f.stock(p, "10");
    await f.move(ann, "5000", Goes.wallet); await f.move(ben, "5000", Goes.wallet); await f.move(cho, "0", Goes.wallet); await f.pay("40");
    const before = await f.saved(ann), { wallet } = await f.payday(0, [ann, ben, cho]);
    assert.deepEqual([wallet!.total, wallet!.state, wallet!.people], [0n, Side.Off, 3]); assert.equal((await f.saved(ann)).shares, before.shares - part(interest(before.shares, before.cost, (await f.moon.read.night([0])).price), 1000));
  });

  it("waits a day for a fund that says no, then keeps everything in the savings", async () => {
    const f = await moonSide({ first: 8 * DAY }), { ann, ben, cho } = f, who = [ann, ben, cho]; // the fund's price is good for seven days
    for (const p of who) { await f.stock(p, "10"); await f.move(p, "5000", Goes.fund); }
    const before = await f.saved(ann); await f.pay("40"); await f.fullMoon(); await f.moon.write.count([who.map(f.at)]);
    await refused(f.settleSide(0, Goes.fund), "StaleNav"); assert.equal((await f.moon.read.side([0, Goes.fund])).state, Side.Opening, "one try that fails changes nothing");
    await f.tooLate(); const fund = await f.settleSide(0, Goes.fund); assert.deepEqual([fund!.state, fund!.rate], [Side.Off, 0n]); assert.ok(fund!.total > 0n);
    await f.moon.write.pay([0, who.map(f.at)]); const g0 = interest(before.shares, before.cost, (await f.moon.read.night([0])).price), kept = await f.saved(ann);
    assert.deepEqual([kept.shares, await f.holds("units", ann)], [before.shares - part(g0, 1000), 0n]);
    await f.pay("40");
    await f.fullMoon(1); await f.postPrice(parseEther("1.03")); const next = await f.payday(1, who); assert.equal(next.fund!.state, Side.Paid);
    const gain = interest(kept.shares, kept.cost, next.night.price); assert.equal(await f.holds("units", ann), worth(net(gain, 980), next.fund!.rate));
  });

  it("takes plain money in at the door, and lets you out on any day, also in the middle of a payday", async () => {
    const f = await moonSide(), { ann, ben, cho, moon, at, usdt, seal } = f;
    await usdt.write.mint([at(ann), parseEther("1000")]); await usdt.write.approve([moon.address, 2n ** 256n - 1n], { account: ann.account });
    await moon.write.putIn([parseEther("1000"), Goes.wallet, at(ann)], { account: ann.account });
    const m = await f.saved(ann), price = await moon.read.priceNow(); assert.ok(usd(1000) - worth(m.shares, price) <= 3n); assert.ok(usd(1000) - m.cost <= 3n);
    for (const p of [ben, cho]) { await f.stock(p, "10"); await f.move(p, "5000", Goes.wallet); }
    // Part of it. What it had cost goes down with it, and the rest stays.
    const [h, proof] = await seal(usd(300), moon.address, ann); await moon.write.takeOut([h, proof], { account: ann.account });
    assert.equal(await f.holds("shares", ann), usd(300)); const left = await f.saved(ann); assert.equal(left.shares, m.shares - usd(300)); assert.equal(left.cost, m.cost - worth(usd(300), price));
    // More than there is gives all of it, and never fails.
    const [h2, proof2] = await seal(usd(9999), moon.address, ann); await moon.write.takeOut([h2, proof2], { account: ann.account }); assert.equal((await f.saved(ann)).shares, 0n);
    await f.pay("40"); await f.fullMoon(); await moon.write.count([[at(ben)]]); assert.equal((await moon.read.night([0])).left, 2);
    await moon.write.leave({ account: cho.account }); assert.equal((await moon.read.night([0])).left, 1); assert.equal(await f.holds("shares", cho), usd(5000));
    await moon.write.leave({ account: ben.account }); assert.equal((await moon.read.night([0])).left, 1, "ben was counted already");
    await moon.write.count([[at(ann)]]); assert.equal((await moon.read.night([0])).state, Night.Closing);
    // Ben's interest wasn't paid, because two are too few. He has left, so it goes to his wallet.
    const had = await f.holds("shares", ben), due = await f.read((await moon.read.dueTo([0, at(ben)])).shares, ben); await moon.write.pay([0, [at(ben)]]); assert.equal((await f.holds("shares", ben)) - had, due); assert.ok(due > 0n);
    assert.deepEqual((await moon.read.people()).map((x) => x.toLowerCase()), [at(ann).toLowerCase()]); await refused(moon.write.leave({ account: ben.account }), "NotHere");
  });

  it("keeps to the moon: not before it, once each time, and late is fine", async () => {
    const f = await moonSide(), { ann, ben, dan, moon, at, until } = f; for (const p of [ann, ben, dan]) await f.stock(p, "10"); await f.move(ann, "100"); await f.move(ben, "100");
    await refused(moon.write.count([[at(ann)]]), "TooEarly"); await refused(moon.write.close(), "NotReady"); await f.fullMoon();
    await moon.write.count([[at(ann)]]); const left = async () => (await moon.read.night([0])).left; await moon.write.count([[at(ann), at(ann), at(dan)]]); assert.equal(await left(), 1, "somebody counted already, or not here, is skipped");
    await f.move(dan, "100"); await moon.write.count([[at(dan)]]); assert.equal(await left(), 1); assert.equal((await moon.read.memberOf([at(dan)])).next, 1); // came in during a payday, so the next one is theirs
    await refused(moon.write.close(), "TooEarly"); await until((await f.now()) + HOUR + 5); await moon.write.close(); assert.deepEqual([await moon.read.current(), (await moon.read.night([0])).left], [1, 1]);
    // Nobody pressed for two moons. The third comes next, and nothing is lost.
    await f.fullMoon(3); await f.pay("30"); await moon.write.count([[at(ann), at(ben)]]); assert.equal(await moon.read.current(), 3); await moon.write.count([[at(dan)]]); assert.equal(await moon.read.current(), 4);
    assert.equal(Number(await moon.read.nightAt([5])) - Number(await moon.read.nightAt([2])), 3 * MOON);
  });

  it("asks for less as your moon fills up, and starts empty again if you leave", async () => {
    const f = await moonSide(), { ann, moon, at, until, now } = f, me = [at(ann)] as const; await f.stock(ann, "10"); assert.deepEqual([await moon.read.moonsOf(me), await moon.read.feeOf(me)], [0n, 1000]); await f.move(ann, "100");
    const t = await now(); for (const [moons, fee] of [[6, 875], [12, 750], [24, 500], [60, 500]]) { await until(t + moons * MOON + 10); assert.deepEqual([await moon.read.moonsOf(me), await moon.read.feeOf(me)], [BigInt(moons), fee]); }
    await moon.write.leave({ account: ann.account }); await f.move(ann, "100"); assert.equal(await moon.read.feeOf(me), 1000);
  });

  it("sends the fee to the treasury sealed, and it's exactly a part of the interest", async () => {
    const f = await moonSide(), { ann, ben, cho, dan, manager, admin, moon, treasury } = f, who = [ann, ben, cho], stay = [dan, manager, admin]; for (const p of [...who, ...stay]) await f.stock(p, "10");
    for (const p of who) await f.move(p, "4000", Goes.wallet); for (const p of stay) await f.move(p, "4000"); await f.pay("60"); const b = await f.saved(dan), { wallet, night } = await f.payday(0, [...who, ...stay]);
    for (const kind of [0, 1, 2]) await moon.write.sendFees([kind], { account: f.eve.account }); assert.ok(wallet!.rate > 0n); const gain = interest(b.shares, b.cost, night.price);
    assert.equal(await f.holds("shares", treasury), part(gain, 1000) * 6n);
    await moon.write.sendFees([0]); assert.equal(await f.holds("shares", treasury), part(gain, 1000) * 6n, "nothing is sent twice");
  });

  it("never holds less than it owes", async () => {
    const f = await moonSide(), { ann, ben, cho, dan, manager, admin, moon } = f, all = [ann, ben, cho, dan, manager, admin]; for (const p of all) await f.stock(p, "10");
    await f.move(manager, "41.7"); await f.move(admin, "2500.000001"); await f.move(ann, "777.777777", Goes.wallet); await f.move(ben, "1234.567891", Goes.wallet); await f.move(cho, "3", Goes.wallet); await f.move(dan, "4999.999999");
    for (const id of [0, 1]) { await f.pay("33.333333"); await f.payday(id, all); }
    for (const p of all) await moon.write.leave({ account: p.account }); for (const kind of [0, 1]) await moon.write.sendFees([kind]);
    // Everyone is out and paid, so every sealed share and dollar is back with somebody. If the moon had owed more than it held, a transfer would have come up short.
    const held = (await Promise.all([...all, f.treasury].map((p) => f.holds("shares", p)))).reduce((a, b) => a + b), backing = (await f.vault.read.balanceOf([f.shares.address])) / 10n ** 18n;
    assert.ok(held <= backing && backing - held <= 12n, `${held} of ${backing}`);
  });

  it("turns away wrong places, wrong coins and wrong settings", async () => {
    const f = await moonSide(), { ann, moon, at, viem, money, shares, registry } = f; assert.deepEqual(f.worked.map((x) => x.toLowerCase()), [f.family.address, moon.address].map((x) => x.toLowerCase())); await f.stock(ann, "100");
    await refused(moon.write.choose([Goes.wallet, at(ann)], { account: ann.account }), "NotHere"); await f.move(ann, "100");
    for (const [goes, to] of [[Goes.wallet, zeroAddress], [Goes.wallet, moon.address], [3, at(ann)], [Goes.fund, money.address]] as const) await refused(moon.write.choose([goes, to], { account: ann.account }), "NotAPlace");
    const [h, proof] = await f.seal(usd(5), money.address, ann); await refused(money.write.confidentialTransferAndCall([moon.address, h, proof, "0x"], { account: ann.account }), "NotOurCoin");
    await refused(moon.write.sell([0, 1, 5n]), "OnlyTheMoon"); await refused(moon.write.passOn([at(ann), at(f.eve), 10_000, true]), "OnlyTheFamily");
    const make = (fees: [number, number, number], nights: number[]) => viem.deployContract("MoonLaunch", [money.address, shares.address, at(ann), fees, [HOUR, DAY, MOON], [DAY, MOON], nights, []]);
    for (const [fees, nights] of [[[1001, 500, 100], [1]], [[500, 600, 100], [1]], [[1000, 500, 1001], [1]], [[1000, 500, 100], []], [[1000, 500, 100], [5, 5]]] as [[number, number, number], number[]][]) await refused(make(fees, nights), "BadSettings");
    assert.equal(ONE, BigInt(await moon.read.ONE())); assert.equal(asShares(ONE, ONE), ONE);
  });

  it("never lets the treasury learn one person's part, whoever presses what and when", async () => {
    const f = await moonSide(), { ann, ben, cho, eve, moon, at, treasury } = f, by = { account: eve.account }; for (const p of [ann, ben, cho]) { await f.stock(p, "10"); await f.move(p, "3000"); }
    await f.pay("50"); await f.fullMoon(); await moon.write.count([[at(ann)]], by); await refused(moon.write.sendFees([0], by), "NotReady");
    // Only two were counted when it closed, so nothing goes. Pressing again changes nothing, and the fee isn't lost.
    await moon.write.count([[at(ben)]], by); await f.until((await f.now()) + HOUR + 5); await moon.write.close(by); for (let i = 0; i < 2; i++) await moon.write.sendFees([0], by); assert.equal(await f.holds("shares", treasury), 0n);
    // The next payday has two people as well. Two and two aren't three.
    await f.pay("50"); await f.fullMoon(1); await moon.write.count([[ann, ben].map(at)], by); await f.until((await f.now()) + HOUR + 5); await moon.write.close(by); await moon.write.sendFees([0], by); assert.equal(await f.holds("shares", treasury), 0n);
    await f.pay("50"); await f.payday(2, [ann, ben, cho]); await moon.write.sendFees([0], by); assert.ok((await f.holds("shares", treasury)) > 0n, "with three, all of it goes at once");
  });

  it("keeps the fee shut while one person's part could be told from it and a public total", async () => {
    // Three share a place and one stays in. The place's total opens, and with it the fee behind it. What's left in the pot is one person's.
    const f = await moonSide(), { ann, ben, cho, dan, manager, moon, treasury } = f; for (const p of [ann, ben, cho, dan, manager]) await f.stock(p, "10");
    for (const p of [ann, ben, cho]) await f.move(p, "3000", Goes.wallet); await f.move(dan, "3000"); await f.pay("50"); await f.payday(0, [ann, ben, cho, dan]); await moon.write.sendFees([0]); assert.equal(await f.holds("shares", treasury), 0n);
    // It doesn't come out with the next payday either, as long as only two stay in there.
    await f.move(manager, "100"); await f.pay("50"); await f.payday(1, [ann, ben, cho, dan, manager]); await moon.write.sendFees([0]); assert.equal(await f.holds("shares", treasury), 0n);
    await moon.write.choose([Goes.stay, zeroAddress], { account: ann.account }); await f.pay("50"); await f.payday(2, [ann, ben, cho, dan, manager]); await moon.write.sendFees([0]); assert.ok((await f.holds("shares", treasury)) > 0n);
  });

  it("can't be stopped by somebody who uses up its order numbers", async () => {
    const f = await moonSide(), { ann, ben, cho, eve, moon, router, usdt, at } = f, who = [ann, ben, cho]; for (const p of who) { await f.stock(p, "10"); await f.move(p, "5000", Goes.fund); }
    await f.registry.write.selfCertify({ account: eve.account }); await usdt.write.mint([at(eve), 10_000n]); await usdt.write.approve([router.address, 10_000n], { account: eve.account }); await f.pay("40"); await f.fullMoon(); await moon.write.count([who.map(at)]);
    // The old number, and the one for every second of the next minute.
    const start = await f.now(), taken = [keccak256(encodeAbiParameters([{ type: "address" }, { type: "uint32" }, { type: "uint8" }], [moon.address, 0, 2])), ...Array.from({ length: 60 }, (_, i) => keccak256(encodeAbiParameters([{ type: "address" }, { type: "uint32" }, { type: "uint8" }, { type: "uint256" }], [moon.address, 0, 2, BigInt(start + 100 + i)])))];
    for (const id of taken) await router.write.subscribe([100n, 0n, id], { account: eve.account });
    await f.until(start + 105); assert.equal((await f.settleSide(0, Goes.fund))!.state, Side.Paid);
  });

  it("isn't called off by one failed try, also when a stranger makes it fail on purpose", async () => {
    const f = await moonSide(), { ann, ben, cho, eve, moon, money, at } = f, who = [ann, ben, cho]; for (const p of who) { await f.stock(p, "10"); await f.move(p, "5000", Goes.wallet); }
    await f.pay("40"); await f.fullMoon(); await moon.write.count([who.map(at)]);
    const h = await moon.read.toOpen([0, 1]), { clearValue, checkSignaturesArgs } = await f.fhevm.helpers.decryptPublicUint64WithSignatures({ euint64: h }), bomb = await f.viem.deployContract("DepthBomb"); let refusedBy = 0;
    // Sealing nothing many times in the same transaction uses up what Zama allows in a row, so the payment inside fails.
    for (let n = 9n; n < 17n; n++) { const snap = await f.time.takeSnapshot(); try { await bomb.write.go([money.address, n, moon.address, 0, 1, clearValue as bigint, checkSignaturesArgs.decryptionProof as Hex], { account: eve.account }); assert.equal((await moon.read.side([0, 1])).state, Side.Paid); } catch (e) { if (e instanceof assert.AssertionError) throw e; refusedBy++; } await snap.restore(); }
    assert.ok(refusedBy > 0, "the trick has to fail somewhere, or this test shows nothing"); assert.equal((await moon.read.side([0, 1])).state, Side.Opening); assert.equal((await f.settleSide(0, Goes.wallet))!.state, Side.Paid);
  });

  it("lets honest people count everybody, also when a stranger counted one of them first", async () => {
    const f = await moonSide(), { ann, ben, cho, dan, eve, moon, at } = f, all = [ann, ben, cho, dan]; for (const p of all) { await f.stock(p, "10"); await f.move(p, "3000", Goes.wallet); } await f.pay("40"); await f.fullMoon();
    await moon.write.count([[at(ann)]], { account: eve.account }); await moon.write.count([all.map(at)], { account: ben.account }); assert.equal((await moon.read.night([0])).state, Night.Closing); assert.equal((await f.settleSide(0, Goes.wallet))!.people, 4);
  });

  it("keeps units for a wallet the fund dropped, pays everybody else, and lets the owner name another", async () => {
    const f = await moonSide(), { ann, ben, cho, dan, moon, at, registry } = f, who = [ann, ben, cho]; for (const p of who) { await f.stock(p, "10"); await f.move(p, "5000", Goes.fund); }
    await f.pay("40"); await f.fullMoon(); await moon.write.count([who.map(at)]); await f.settleSide(0, 2); await registry.write.setEligible([at(ann), false]); await registry.write.setEligible([at(dan), false]);
    await moon.write.pay([0, who.map(at)]); assert.ok((await f.holds("units", ben)) > 0n); assert.notEqual((await moon.read.dueTo([0, at(ann)])).to, zeroAddress, "hers waits");
    const mine = { account: ann.account }; await refused(moon.write.redirect([0, at(dan)], mine), "NotAPlace"); await refused(moon.write.redirect([0, at(ben)], { account: dan.account }), "NothingDue");
    const had = await f.holds("units", ben); await moon.write.redirect([0, at(ben)], mine); await moon.write.pay([0, [at(ann)]]); assert.equal((await f.holds("units", ben)) - had, had);
  });
});
