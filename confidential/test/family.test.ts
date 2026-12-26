import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getAddress, zeroAddress, zeroHash, type Address } from "viem";
import { DAY, usd } from "./fixture.js";
import { refused, sealedFrom } from "./helpers.js";
import { finger, Goes, interest, MOON, moonSide, part, worth } from "./moonFixture.js";

type Side = Awaited<ReturnType<typeof moonSide>>;
type Person = Side["ann"];
/** Ann names Ben for 60% and Cho for 40%. Six quiet moons here, because a test can't read sealed numbers more than a year ahead. */
async function family({ wait = 6, care = true, last = zeroAddress as Address, put = "5000" } = {}) {
  const f = await moonSide(), { ann, ben, cho, at } = f;
  await f.stock(ann, "10"); await f.move(ann, put);
  for (const p of [ben, cho]) await f.registry.write.selfCertify({ account: p.account });
  const names = [ben, cho].map((p) => finger(at(ann), at(p)));
  await f.family.write.name([names, [6000, 4000], wait, care, last], { account: ann.account });
  const quiet = async (moons: number) => f.until(Number((await f.family.read.planOf([at(ann)])).seenAt) + moons * MOON + 5);
  const by = (p: Person) => ({ account: p.account });
  return { ...f, names, quiet, by, me: at(ann) };
}

describe("Family", () => {
  it("passes everything on, not only the interest, each their own part, and nobody sees the amounts", async () => {
    const f = await family(), { ann, ben, cho, eve, family: book, moon, me, by, at } = f;
    await f.pay("500"); const before = await f.saved(ann);
    await refused(book.write.ask([me, 0n], by(ben)), "NotYet"); await f.quiet(6);
    await book.write.ask([me, 0n], by(ben)); await refused(book.write.collect([me, 0n], by(ben)), "NotYet");
    await f.until((await f.now()) + 30 * DAY + 5);
    await refused(book.write.collect([me, 0n], by(eve)), "NotNamed"); await refused(book.write.collect([me, 1n], by(ben)), "NotNamed");
    await book.write.collect([me, 0n], by(ben)); const six = part(before.shares, 6000); assert.equal(await f.holds("shares", ben), six - part(six, 100));
    await refused(book.write.collect([me, 0n], by(ben)), "AlreadyTaken");
    await book.write.collect([me, 1n], by(cho)); const four = part(before.shares, 4000); assert.equal(await f.holds("shares", cho), four - part(four, 100));
    // It's the savings with all their interest: more than Ann ever put in.
    assert.ok(worth(six + four, await moon.read.priceNow()) > usd(5000));
    const h = await f.shares.read.confidentialBalanceOf([at(ben)]); await sealedFrom(() => f.fhevm.helpers.decryptUint64({ euint64: h, contractAddress: f.shares.address, userAddress: at(eve) }));
    await moon.write.sendFees([0]); assert.equal(await f.holds("shares", f.treasury), part(six, 100) + part(four, 100), "one percent, and nothing more");
    assert.deepEqual(await moon.read.people(), []); assert.equal((await book.read.planOf([me])).who.length, 0);
  });

  it("stops the moment the owner says they're here, for free, or uses their savings", async () => {
    const f = await family(), { ann, ben, eve, family: book, me, by, moon } = f; await f.quiet(12); await book.write.ask([me, 0n], by(ben));
    // Ann signs, and somebody else brings it. She needs no BNB for it.
    const sign = async (stamp: number) => ann.signTypedData({ domain: { name: "Bulan Family", version: "1", chainId: await f.reads.getChainId(), verifyingContract: book.address }, types: { Here: [{ name: "owner", type: "address" }, { name: "at", type: "uint48" }] }, primaryType: "Here", message: { owner: me, at: stamp } });
    const stamp = await f.now(), said = await sign(stamp);
    await refused(book.write.hereFor([me, stamp + 1, said], by(eve)), "BadSignature"); await book.write.hereFor([me, stamp, said], by(eve));
    await f.until(stamp + 31 * DAY); await refused(book.write.collect([me, 0n], by(ben)), "NotYet");
    await refused(book.write.hereFor([me, stamp, said], by(eve)), "BadSignature"); // the same one doesn't work twice
    await refused(book.write.hereFor([me, (await f.now()) + 5000, await sign((await f.now()) + 5000)], by(eve)), "BadSignature");
    // Using the savings counts too, and so does the button.
    await f.quiet(12); await book.write.ask([me, 1n], by(f.cho)); await moon.write.choose([Goes.stay, zeroAddress], by(ann)); assert.equal((await book.read.planOf([me])).askedAt, 0);
    await f.quiet(12); await book.write.ask([me, 0n], by(ben)); await book.write.here(by(ann)); assert.equal((await book.read.planOf([me])).askedAt, 0);
  });

  it("lets one of them look after the interest for the bills, while the savings stay where they are", async () => {
    const f = await family(), { ann, ben, cho, dan, eve, family: book, me, by, moon, at } = f; for (const p of [dan, cho]) { await f.stock(p, "10"); await f.move(p, "5000", Goes.wallet); }
    await refused(book.write.lookAfter([me, 0n], by(ben)), "NotYet"); await f.quiet(3); await refused(book.write.lookAfter([me, 0n], by(eve)), "NotNamed");
    await book.write.lookAfter([me, 0n], by(ben)); await refused(book.write.lookAfter([me, 1n], by(cho)), "BadPlan"); assert.equal(getAddress(await book.read.carerOf([me])), at(ben));
    await f.pay("50"); const before = await f.saved(ann), id = 4, { wallet, night } = await f.payday(id, [ann, dan, cho]), gain = interest(before.shares, before.cost, night.price), all = worth(gain, wallet!.rate);
    assert.equal(await f.holds("money", ben), all - part(all, 1000 - Math.floor((500 * Number(await moon.read.moonsOf([me]))) / 24))); assert.equal((await f.saved(ann)).shares, before.shares - gain);
    // Ann is back. The interest is hers again.
    await book.write.here(by(ann)); assert.equal(await book.read.carerOf([me]), zeroAddress);
  });

  it("only looks after somebody who allowed it, and only pays a checked wallet", async () => {
    const f = await family({ care: false }), { ben, family: book, me, by, registry, at } = f; await f.quiet(12); await refused(book.write.lookAfter([me, 0n], by(ben)), "BadPlan");
    await book.write.ask([me, 0n], by(ben)); await refused(book.write.ask([me, 1n], by(f.cho)), "AlreadyTaken"); await f.until((await f.now()) + 30 * DAY + 5);
    await registry.write.setEligible([at(ben), false]); await refused(book.write.collect([me, 0n], by(ben)), "NotChecked"); await registry.write.setEligible([at(ben), true]); await book.write.collect([me, 0n], by(ben));
  });

  it("gives the owner the rest, with no fee, if they come back after somebody collected", async () => {
    const f = await family({ put: "4000" }), { ann, ben, family: book, me, by, moon } = f, before = await f.saved(ann), had = await f.holds("shares", ann); await f.quiet(6); await book.write.ask([me, 0n], by(ben)); await f.until((await f.now()) + 30 * DAY + 5); await book.write.collect([me, 0n], by(ben));
    await refused(book.write.here(by(ann)), "AlreadyTaken"); await refused(book.write.name([[], [], 12, false, zeroAddress], by(ann)), "AlreadyTaken");
    // New savings are a new start, and don't get mixed up with what's still to be collected.
    await f.move(ann, "100"); assert.equal((await f.saved(ann)).shares, usd(100));
    await book.write.takeRest(by(ann)); assert.equal((await f.holds("shares", ann)) - had, part(before.shares, 4000) - usd(100)); await refused(book.write.takeRest(by(ann)), "BadPlan");
    assert.deepEqual((await moon.read.people()).length, 1); await book.write.name([f.names, [5000, 5000], 6, false, zeroAddress], by(ann));
  });

  it("sends what's left to the last place, only if the owner named one and nobody came for two years", async () => {
    const f = await family({ last: "0x00000000000000000000000000000000000c4a21" }), { ben, eve, family: book, me, by } = f; await f.quiet(20); await refused(book.write.sendToLast([me], by(eve)), "NotYet");
    await book.write.ask([me, 0n], by(ben)); await f.until((await f.now()) + 30 * DAY + 5); await book.write.collect([me, 0n], by(ben)); await f.quiet(26); await book.write.sendToLast([me], by(eve));
    assert.notEqual(await f.shares.read.confidentialBalanceOf(["0x00000000000000000000000000000000000c4a21"]), zeroHash); await refused(book.write.sendToLast([me], by(eve)), "BadPlan");
    const g = await family({ wait: 12 }), kept = (await g.moon.read.memberOf([g.me])).shares; await g.quiet(11); await refused(g.family.write.ask([g.me, 0n], g.by(g.ben)), "NotYet"); await g.quiet(60);
    await refused(g.family.write.sendToLast([g.me]), "BadPlan"); assert.equal((await g.moon.read.memberOf([g.me])).shares, kept, "without one, the money just stays Ann's");
  });

  it("turns away plans that don't add up, and strangers", async () => {
    const f = await family(), { ann, ben, eve, family: book, by, names, me } = f, plan = (who: typeof names, parts: number[], wait = 12, last: Address = zeroAddress) => book.write.name([who, parts, wait, false, last], by(ann));
    for (const bad of [() => plan(names, [6000, 3999]), () => plan(names, [10_000, 0]), () => plan([names[0], names[0]], [5000, 5000]), () => plan([finger(me, me)], [10_000]), () => plan(names, [6000]), () => plan(names, [6000, 4000], 5), () => plan(names, [6000, 4000], 61), () => plan([zeroHash], [10_000]), () => plan(names, [6000, 4000], 12, me)]) await refused(bad(), "BadPlan");
    await refused(book.write.seen([me], by(eve)), "OnlyTheMoon"); await refused(book.write.setMoon([f.moon.address]), "OnlyOnce"); await plan([], []); await f.quiet(12); await refused(book.write.ask([me, 0n], by(ben)), "NotNamed"); assert.equal(await book.read.askFrom([me]), 0);
  });
});
