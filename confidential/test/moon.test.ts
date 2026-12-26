import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseEther, zeroAddress } from "viem";
import { DAY, usd } from "./fixture.js";
import { refused, sealedFrom } from "./helpers.js";
import { asShares, Goes, HOUR, interest, MOON, moonSide, Night, ONE, part, Side, worth } from "./moonFixture.js";

describe("Payday, every full moon", () => {
  it("pays everybody's interest together, and only one total opens", async () => {
    const f = await moonSide(), { ann, ben, cho, eve, at, moon, fhevm } = f, who = [ann, ben, cho], put = ["900", "2500", "4000"];
    for (const [i, p] of who.entries()) { await f.stock(p, "10"); await f.move(p, put[i], Goes.wallet); }
    const before = await Promise.all(who.map(f.saved)), had = await Promise.all(who.map((p) => f.holds("money", p)));
    await f.pay("50"); // the vault earns
    const { wallet, night } = await f.payday(0, who), p = night.price;
    const gains = before.map((m) => interest(m.shares, m.cost, p)), sum = gains.reduce((a, b) => a + b);
    assert.deepEqual([wallet!.total, wallet!.state, wallet!.people, night.state], [sum, Side.Paid, 3, Night.Closing]);
    for (const [i, q] of who.entries()) {
      const all = worth(gains[i], wallet!.rate), after = await f.saved(q);
      assert.equal((await f.holds("money", q)) - had[i], all - part(all, 1000), "their interest, less a tenth");
      assert.equal(after.shares, before[i].shares - gains[i], "only the interest left the savings");
      assert.equal(after.cost, before[i].cost);
      // The savings are still worth what they were, to a few millionths.
      const now = worth(after.shares, p); assert.ok(now >= before[i].cost - 3n && now <= before[i].cost + 3n, `${now} against ${before[i].cost}`);
    }
    // Nobody else can open anything about one person, before or after.
    const m = await moon.read.memberOf([at(ann)]);
    for (const h of [m.shares, m.cost]) { await sealedFrom(() => fhevm.helpers.decryptUint64({ euint64: h, contractAddress: moon.address, userAddress: at(eve) })); await sealedFrom(() => fhevm.helpers.decryptPublicUint64({ euint64: h })); }
    await refused(moon.write.pay([0, [at(ann)]]), "NothingDue");
  });

  it("buys units of a fund with one order for everyone who chose that", async () => {
    const f = await moonSide(), { ann, ben, cho, dan } = f, who = [ann, ben, cho];
    for (const p of [...who, dan]) await f.stock(p, "10");
    for (const p of who) await f.move(p, "5000", Goes.fund);
    await f.move(dan, "5000"); await f.pay("80");
    const before = await f.saved(ann), { fund, wallet, night } = await f.payday(0, [...who, dan]), gain = interest(before.shares, before.cost, night.price);
    assert.deepEqual([wallet, fund!.state, fund!.people, fund!.total], [null, Side.Paid, 3, gain * 3n]);
    const units = worth(gain, fund!.rate); assert.equal(await f.holds("units", ann), units - part(units, 1000));
    // Our own part waits until the fund has approved us too, and holds up nothing else.
    await refused(f.moon.write.sendFees([Goes.fund]), "NotEligible"); await f.moon.write.sendFees([Goes.stay]); await f.registry.write.selfCertify({ account: f.treasury.account }); await f.moon.write.sendFees([Goes.fund]); assert.equal(await f.holds("units", f.treasury), part(units, 1000) * 3n);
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
    assert.deepEqual([(await f.saved(ann)).shares, (await f.saved(ann)).cost], [before.shares, before.cost], "back in the savings, with no fee");
    // Next moon a third person joins them, and both moons of interest are paid.
    await moon.write.choose([Goes.wallet, at(cho)], { account: cho.account }); await f.pay("40");
    const had = await f.holds("money", ann), next = await f.payday(1, [ann, ben, cho]), gain = interest(before.shares, before.cost, next.night.price), all = worth(gain, next.wallet!.rate);
    assert.equal((await f.holds("money", ann)) - had, all - part(all, 980)); // the fee has started to fall
  });

  it("opens zero when three came but one has no interest, and nobody can tell which", async () => {
    const f = await moonSide(), { ann, ben, cho } = f; for (const p of [ann, ben, cho]) await f.stock(p, "10");
    await f.move(ann, "5000", Goes.wallet); await f.move(ben, "5000", Goes.wallet); await f.move(cho, "0", Goes.wallet); await f.pay("40");
    const before = await f.saved(ann), { wallet } = await f.payday(0, [ann, ben, cho]);
    assert.deepEqual([wallet!.total, wallet!.state, wallet!.people], [0n, Side.Off, 3]); assert.equal((await f.saved(ann)).shares, before.shares);
  });

  it("gives everything back when the fund says no, and pays it at the next full moon", async () => {
    const f = await moonSide({ first: 8 * DAY }), { ann, ben, cho } = f, who = [ann, ben, cho]; // the fund's price is good for seven days
    for (const p of who) { await f.stock(p, "10"); await f.move(p, "5000", Goes.fund); }
    const before = await f.saved(ann); await f.pay("40"); const { fund } = await f.payday(0, who);
    assert.deepEqual([fund!.state, fund!.rate], [Side.Off, 0n]); assert.ok(fund!.total > 0n);
    assert.deepEqual([(await f.saved(ann)).shares, await f.holds("units", ann)], [before.shares, 0n]);
    await f.fullMoon(1); await f.postPrice(parseEther("1.03")); const next = await f.payday(1, who); assert.equal(next.fund!.state, Side.Paid);
    const gain = interest(before.shares, before.cost, next.night.price), units = worth(gain, next.fund!.rate); assert.equal(await f.holds("units", ann), units - part(units, 980));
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
    await moon.write.count([[at(ann)]]); await refused(moon.write.count([[at(ann)]]), "AlreadyCounted"); await refused(moon.write.count([[at(dan)]]), "NotHere");
    await f.move(dan, "100"); await refused(moon.write.count([[at(dan)]]), "AlreadyCounted"); // came in during a payday, so the next one is theirs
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
    const f = await moonSide(), { ann, ben, cho, dan, moon, treasury } = f, who = [ann, ben, cho]; for (const p of [...who, dan]) await f.stock(p, "10");
    for (const p of who) await f.move(p, "4000", Goes.wallet); await f.move(dan, "4000"); await f.pay("60"); const b = await f.saved(dan), { wallet, night } = await f.payday(0, [...who, dan]);
    for (const kind of [0, 1, 2]) await moon.write.sendFees([kind], { account: f.eve.account }); const gain = interest(b.shares, b.cost, night.price);
    assert.equal(await f.holds("money", treasury), part(worth(gain, wallet!.rate), 1000) * 3n); assert.equal(await f.holds("shares", treasury), part(gain, 1000));
    await moon.write.sendFees([0]); assert.equal(await f.holds("shares", treasury), part(gain, 1000), "nothing is sent twice");
  });

  it("never holds less than it owes", async () => {
    const f = await moonSide(), { ann, ben, cho, dan, moon } = f, all = [ann, ben, cho, dan]; for (const p of all) await f.stock(p, "10");
    await f.move(ann, "777.777777", Goes.wallet); await f.move(ben, "1234.567891", Goes.wallet); await f.move(cho, "3", Goes.wallet); await f.move(dan, "4999.999999");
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
    const make = (fees: [number, number, number], nights: number[]) => viem.deployContract("MoonLaunch", [money.address, shares.address, at(ann), fees, HOUR, MOON, [DAY, MOON], nights, []]);
    for (const [fees, nights] of [[[1001, 500, 100], [1]], [[500, 600, 100], [1]], [[1000, 500, 1001], [1]], [[1000, 500, 100], []], [[1000, 500, 100], [5, 5]]] as [[number, number, number], number[]][]) await refused(make(fees, nights), "BadSettings");
    assert.equal(ONE, BigInt(await moon.read.ONE())); assert.equal(asShares(ONE, ONE), ONE);
  });
});
