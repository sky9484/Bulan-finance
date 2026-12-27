import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getAddress, zeroAddress, zeroHash, type Address } from "viem";
import { DAY, usd } from "./fixture.js";
import { refused, sealedFrom } from "./helpers.js";
import { finger, Goes, interest, MOON, moonSide, part, worth } from "./moonFixture.js";

type Side = Awaited<ReturnType<typeof moonSide>>;
type Person = Side["ann"];
/** Ann names Ben for 60% and Cho for 40%. Six quiet moons here, because a test can't read sealed numbers more than a year ahead. */
async function family({ wait = 6, care = true, last = zeroAddress as Address, later = 6, put = "5000" } = {}) {
  const f = await moonSide(), { ann, ben, cho, at } = f;
  await f.stock(ann, "10"); await f.move(ann, put);
  const names = [ben, cho].map((p) => finger(at(ann), at(p)));
  await f.family.write.name([names, [6000, 4000], wait, care, last, later], { account: ann.account });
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
    // Ann has left the list of savers. Cho still finds what's hers, because the book says whose savings are being handed out.
    assert.deepEqual([await moon.read.people(), await book.read.handingOut()], [[], [me]]);
    await book.write.collect([me, 1n], by(cho)); const four = part(before.shares, 4000); assert.equal(await f.holds("shares", cho), four - part(four, 100));
    assert.deepEqual(await book.read.handingOut(), [], "and the list is empty once everything is gone");
    // It's the savings with all their interest: more than Ann ever put in.
    assert.ok(worth(six + four, await moon.read.priceNow()) > usd(5000));
    const h = await f.shares.read.confidentialBalanceOf([at(ben)]); await sealedFrom(() => f.fhevm.helpers.decryptUint64({ euint64: h, contractAddress: f.shares.address, userAddress: at(eve) }));
    await moon.write.sendFees([1]); assert.equal(await f.holds("shares", f.treasury), 0n, "one family alone would show what they had, so the fee waits for two more");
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
    await f.pay("50"); const before = await f.saved(ann), id = 4, { wallet, night } = await f.payday(id, [ann, dan, cho]), gain = interest(before.shares, before.cost, night.price), fee = 1000 - Math.floor((500 * Number(await moon.read.moonsOf([me]))) / 24);
    assert.equal(await f.holds("money", ben), worth(gain - part(gain, fee), wallet!.rate)); assert.equal((await f.saved(ann)).shares, before.shares - gain);
    // Ann is back. The interest is hers again.
    await book.write.here(by(ann)); assert.equal(await book.read.carerOf([me]), zeroAddress);
  });

  it("only looks after somebody who allowed it, and asks nobody for documents", async () => {
    const f = await family({ care: false }), { ben, family: book, me, by, registry, at } = f; await f.quiet(12); await refused(book.write.lookAfter([me, 0n], by(ben)), "BadPlan");
    await book.write.ask([me, 0n], by(ben)); await refused(book.write.ask([me, 1n], by(f.cho)), "AlreadyTaken"); await f.until((await f.now()) + 30 * DAY + 5);
    assert.equal(await registry.read.isEligible([at(ben)]), false, "no fund ever approved Ben"); await book.write.collect([me, 0n], by(ben));
  });

  it("gives the owner the rest, with no fee, if they come back after somebody collected", async () => {
    const f = await family({ put: "4000" }), { ann, ben, family: book, me, by, moon } = f, before = await f.saved(ann), had = await f.holds("shares", ann); await f.quiet(6); await book.write.ask([me, 0n], by(ben)); await f.until((await f.now()) + 30 * DAY + 5); await book.write.collect([me, 0n], by(ben));
    await refused(book.write.here(by(ann)), "AlreadyTaken"); await refused(book.write.name([[], [], 12, false, zeroAddress, 0], by(ann)), "AlreadyTaken");
    // New savings are a new start, and don't get mixed up with what's still to be collected.
    await f.move(ann, "100"); assert.equal((await f.saved(ann)).shares, usd(100));
    assert.deepEqual(await book.read.handingOut(), [me]); await book.write.takeRest(by(ann)); assert.deepEqual(await book.read.handingOut(), []); assert.equal((await f.holds("shares", ann)) - had, part(before.shares, 4000) - usd(100)); await refused(book.write.takeRest(by(ann)), "BadPlan");
    assert.deepEqual((await moon.read.people()).length, 1); await book.write.name([f.names, [5000, 5000], 6, false, zeroAddress, 0], by(ann));
  });

  it("sends what's left to the last place, only if the owner named one and nobody came for as long as they said", async () => {
    const f = await family({ last: "0x00000000000000000000000000000000000c4a21", later: 18 }), { ben, eve, family: book, me, by } = f; await f.quiet(20); await refused(book.write.sendToLast([me], by(eve)), "NotYet");
    await book.write.ask([me, 0n], by(ben)); await f.until((await f.now()) + 30 * DAY + 5); await book.write.collect([me, 0n], by(ben)); await f.quiet(26); assert.deepEqual(await book.read.handingOut(), [me], "the last place finds it too"); await book.write.sendToLast([me], by(eve)); assert.deepEqual(await book.read.handingOut(), []);
    assert.notEqual(await f.shares.read.confidentialBalanceOf(["0x00000000000000000000000000000000000c4a21"]), zeroHash); await refused(book.write.sendToLast([me], by(eve)), "BadPlan");
    const g = await family({ wait: 12 }), kept = (await g.moon.read.memberOf([g.me])).shares; await g.quiet(11); await refused(g.family.write.ask([g.me, 0n], g.by(g.ben)), "NotYet"); await g.quiet(60);
    await refused(g.family.write.sendToLast([g.me]), "BadPlan"); assert.equal((await g.moon.read.memberOf([g.me])).shares, kept, "without one, the money just stays Ann's");
  });

  it("needs a yes from both sides, and shows who said it", async () => {
    const f = await family({ last: "0x00000000000000000000000000000000000c4a21" }), { ann, ben, cho, eve, family: book, me, by, at } = f, said = async () => Number((await book.read.planOf([me])).accepted);
    assert.equal(await said(), 0); await refused(book.write.accept([me, 0n], by(eve)), "NotNamed"); await refused(book.write.accept([me, 0n], by(cho)), "NotNamed"); await refused(book.write.accept([me, 2n], by(eve)), "NotNamed");
    await book.write.accept([me, 0n], by(ben)); await book.write.accept([me, 0n], by(ben)); assert.equal(await said(), 1); await f.quiet(6); await book.write.ask([me, 1n], by(cho)); assert.equal(await said(), 3, "asking says yes too");
    // Ann changes her mind about a custodian. Everybody says yes again, and so does the custodian.
    await book.write.name([f.names, [6000, 4000], 6, false, at(eve), 6], by(ann)); assert.equal(await said(), 0); await book.write.accept([me, 2n], by(eve)); assert.equal(await said(), 256);
  });

  it("pays a custodian when a couple is gone together, half a year after the family could have asked", async () => {
    const f = await family({ wait: 6 }), { ann, eve, dan, family: book, me, by, at } = f; await book.write.name([f.names, [6000, 4000], 6, false, at(eve), 6], by(ann));
    await f.quiet(12); await refused(book.write.sendToLast([me], by(dan)), "NotYet"); await f.until((await f.now()) + 30 * DAY + 5); await book.write.sendToLast([me], by(dan));
    assert.notEqual(await f.shares.read.confidentialBalanceOf([at(eve)]), zeroHash); assert.deepEqual(await f.moon.read.people(), []);
  });

  it("turns away plans that don't add up, and strangers", async () => {
    const f = await family(), { ann, ben, eve, family: book, by, names, me } = f, plan = (who: typeof names, parts: number[], wait = 12, last: Address = zeroAddress, later = 6) => book.write.name([who, parts, wait, false, last, later], by(ann));
    for (const bad of [() => plan(names, [6000, 3999]), () => plan(names, [10_000, 0]), () => plan([names[0], names[0]], [5000, 5000]), () => plan([finger(me, me)], [10_000]), () => plan(names, [6000]), () => plan(names, [6000, 4000], 5), () => plan(names, [6000, 4000], 61), () => plan([zeroHash], [10_000]), () => plan(names, [6000, 4000], 12, me), () => plan(names, [6000, 4000], 12, f.at(eve), 5), () => plan(names, [6000, 4000], 12, f.at(eve), 61)]) await refused(bad(), "BadPlan");
    await refused(book.write.seen([me], by(eve)), "OnlyTheMoon"); await refused(book.write.setMoon([f.moon.address]), "OnlyOnce"); await plan([], []); await f.quiet(12); await refused(book.write.ask([me, 0n], by(ben)), "NotNamed"); assert.equal(await book.read.askFrom([me]), 0);
  });

  it("sends the fee once three families have paid it, and it's one percent of each", async () => {
    const f = await moonSide(), { ann, cho, dan, ben, family: book, moon, at } = f, by = { account: ben.account }; let sum = 0n;
    for (const p of [ann, cho, dan]) { await f.stock(p, "10"); await f.move(p, p === ann ? "5000" : "3000"); await book.write.name([[finger(at(p), at(ben))], [10_000], 6, false, zeroAddress, 0], { account: p.account }); }
    await f.until((await f.now()) + 6 * MOON + 5); for (const p of [ann, cho, dan]) { sum += part((await f.saved(p)).shares, 100); await book.write.ask([at(p), 0n], by); } await f.until((await f.now()) + 30 * DAY + 5);
    for (const [i, p] of [ann, cho, dan].entries()) { await book.write.collect([at(p), 0n], by); await moon.write.sendFees([1]); assert.equal(await f.holds("shares", f.treasury), i < 2 ? 0n : sum); }
  });

  it("drops a question that turns out to be too early, and 'I'm here' stays the last word", async () => {
    const f = await family(), { ann, ben, eve, family: book, me, by } = f, start = Number((await book.read.planOf([me])).seenAt), sign = async (stamp: number) => ann.signTypedData({ domain: { name: "Bulan Family", version: "1", chainId: await f.reads.getChainId(), verifyingContract: book.address }, types: { Here: [{ name: "owner", type: "address" }, { name: "at", type: "uint48" }] }, primaryType: "Here", message: { owner: me, at: stamp } });
    const late = start + 5 * MOON, held = await sign(late); await f.quiet(6); await book.write.ask([me, 0n], by(ben)); await book.write.hereFor([me, late, held], by(eve)); assert.equal((await book.read.planOf([me])).askedAt, 0);
    await book.write.here(by(ann)); await refused(book.write.ask([me, 0n], by(ben)), "NotYet");
  });

  it("isn't held up by an old signature that turns up later, only by the days it really adds", async () => {
    const f = await family(), { ann, ben, eve, family: book, me, by } = f, start = Number((await book.read.planOf([me])).seenAt), sign = async (stamp: number) => ann.signTypedData({ domain: { name: "Bulan Family", version: "1", chainId: await f.reads.getChainId(), verifyingContract: book.address }, types: { Here: [{ name: "owner", type: "address" }, { name: "at", type: "uint48" }] }, primaryType: "Here", message: { owner: me, at: stamp } });
    await f.quiet(6); await book.write.ask([me, 0n], by(ben)); await f.until((await f.now()) + 29 * DAY); await book.write.hereFor([me, start + 2 * DAY, await sign(start + 2 * DAY)], by(eve));
    const from = start + 2 * DAY + 6 * MOON; assert.equal((await book.read.planOf([me])).askedAt, from); await f.until(from + 30 * DAY - 10); await refused(book.write.collect([me, 0n], by(ben)), "NotYet"); await f.until(from + 30 * DAY + 1); await book.write.collect([me, 0n], by(ben));
  });
});
