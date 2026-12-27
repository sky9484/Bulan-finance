import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { type Address, encodeFunctionData, getAddress, type Hex, parseAbi, zeroAddress, zeroHash } from "viem";
import { DAY, setup, usd } from "./fixture.js";
import { refused, sealedFrom } from "./helpers.js";

/**
 * An accepted auditor asks, the person shares or says no, and the sharing ends by itself. The book never touches an amount: these tests
 * open balances through Zama's own access list, the way the auditor's browser does.
 */
/** Countries are two letters. */
const MY = "0x4d59", UG = "0x5547", WEEK = 7 * DAY, Stage = { Open: 0, Accepted: 1, TurnedDown: 2, TakenBack: 3 }, LICENCE = "https://example.org/licence/1";
const State = { Waiting: 0, Sharing: 1, Ended: 2, Refused: 3, NoAnswer: 4, Closed: 5 }, HOUR = 3_600;
const acl = { address: "0x50157CFfD6bBFA2DECe204a89ec419c23ef5755D" as Address, abi: parseAbi(["function multicall(bytes[] data) returns (bytes[])", "function delegateForUserDecryption(address delegate, address contractAddress, uint64 expirationDate)", "function revokeDelegationForUserDecryption(address delegate, address contractAddress)"]) };
async function room() {
  const f = await setup(), book = await f.viem.deployContract("AuditBook", [f.registry.address, WEEK, [f.at(f.eve)], [MY], ["Demo Audit Firm"]]);
  type Person = typeof f.ann;
  const as = (p: Person) => ({ account: p.account }), now = async () => BigInt(await f.time.time.latest());
  const ask = (p: Person, coins: Address[], { by = f.eve, why = 0, lasts = DAY, wait = 3 * DAY } = {}) => book.write.ask([f.at(p), coins, why, lasts, wait], as(by));
  /** What pressing Share does: one signature on Zama's list, for every coin that was asked about. */
  const share = async (p: Person, coins: readonly Address[], to: Person = f.eve, lasts = DAY) => { const until = (await now()) + BigInt(lasts); await p.writeContract({ ...acl, functionName: "multicall", args: [coins.map((c) => encodeFunctionData({ abi: acl.abi, functionName: "delegateForUserDecryption", args: [f.at(to), c, until] }))] }); return until; };
  const stop = (p: Person, coin: Address, to: Person = f.eve) => p.writeContract({ ...acl, functionName: "revokeDelegationForUserDecryption", args: [f.at(to), coin] });
  const state = async (id: bigint) => (await book.read.stateOf([id]))[0];
  const read = async (coin: "money" | "units", whose: Person, by: Person) => { const handle = await f[coin].read.confidentialBalanceOf([f.at(whose)]); return f.fhevm.helpers.decryptUint64({ euint64: handle, contractAddress: f[coin].address, userAddress: f.at(by), options: { delegatorAddress: f.at(whose) } }); };
  const apply = (p: Person, { country = UG as Hex, name = "Second Firm", licence = LICENCE } = {}) => book.write.applyFor([country, name, licence], as(p));
  /** The whole way onto the list, for a country that has nobody yet. */
  const join2 = async (p: Person, name = "Second Firm") => { await apply(p, { name }); await book.write.decide([await book.read.applicationOf([f.at(p)]), true]); };
  return { ...f, book, apply, join2, as, ask, share, stop, state, read, now };
}

describe("the auditors' book", () => {
  it("lets one signature share exactly what was asked, and nothing before that", async () => {
    const f = await room(), { ann, ben, eve, money, units, book } = f;
    await f.join(ann, "750"); await f.join(ben, "20");
    await f.ask(ann, [money.address, units.address], { why: 1 });
    assert.equal(await f.state(1n), State.Waiting);
    await sealedFrom(() => f.read("money", ann, eve));
    const until = await f.share(ann, [money.address, units.address]);
    assert.deepEqual(await book.read.stateOf([1n]), [State.Sharing, until]);
    assert.equal(await f.read("money", ann, eve), usd(750));
    // Not somebody else's money, and not for somebody else.
    await sealedFrom(() => f.read("money", ben, eve)); await sealedFrom(() => f.read("money", ann, f.dan));
  });
  it("says how it stands to both of them, newest first", async () => {
    const f = await room(), { ann, eve, money, book } = f;
    await f.ask(ann, [money.address], { why: 2, lasts: HOUR }); await book.write.close([1n], f.as(eve)); await f.ask(ann, [money.address], { why: 3, wait: HOUR });
    const [last, first] = await book.read.requestsFor([f.at(ann)]);
    assert.deepEqual([last.id, last.state, last.request.why, first.id, first.state], [2n, State.Waiting, 3, 1n, State.Closed]);
    assert.deepEqual([last.request.auditor, last.request.person, last.request.coins].flat(), [f.at(eve), f.at(ann), getAddress(money.address)]);
    assert.equal(last.request.answerBy - last.request.askedAt, HOUR); assert.equal(first.request.lasts, HOUR);
    assert.deepEqual(await book.read.requestsBy([f.at(eve)]), await book.read.requestsFor([f.at(ann)]));
    assert.deepEqual(await book.read.requestsFor([f.at(f.ben)]), []);
  });
  it("ends by itself, at the hour the person saw", async () => {
    const f = await room(), { ann, eve, money } = f;
    await f.join(ann, "750"); await f.ask(ann, [money.address], { lasts: HOUR }); await f.share(ann, [money.address], eve, HOUR);
    await f.time.time.increase(HOUR + 1);
    assert.equal(await f.state(1n), State.Ended); await sealedFrom(() => f.read("money", ann, eve));
    // Asking again is allowed now. While one was open it wasn't.
    await f.ask(ann, [money.address]); await refused(f.ask(ann, [money.address]), "StillAsking");
  });
  it("lets the person say no, stop early, or change their mind", async () => {
    const f = await room(), { ann, eve, money, book } = f;
    await f.join(ann, "750"); await f.ask(ann, [money.address]);
    await refused(book.write.refuse([1n], f.as(eve)), "NotYours"); await refused(book.write.refuse([1n], f.as(f.admin)), "NotYours");
    await book.write.refuse([1n], f.as(ann)); assert.equal(await f.state(1n), State.Refused); await refused(book.write.refuse([1n], f.as(ann)), "AlreadyOver");
    await f.share(ann, [money.address]); assert.equal(await f.state(1n), State.Sharing);
    await f.stop(ann, money.address); assert.equal(await f.state(1n), State.Refused); await sealedFrom(() => f.read("money", ann, eve));
  });
  it("needs all of what was asked, and notes when nobody answered in time", async () => {
    const f = await room(), { ann, money, units, book } = f;
    await f.ask(ann, [money.address, units.address], { wait: HOUR }); await f.share(ann, [money.address]);
    assert.deepEqual(await book.read.stateOf([1n]), [State.Waiting, 0n]);
    await f.time.time.increase(HOUR + 1); assert.equal(await f.state(1n), State.NoAnswer);
    // Late is still fine.
    await f.share(ann, [units.address]); assert.equal(await f.state(1n), State.Sharing);
  });
  it("notes when the auditor looked, so nobody who shared is taken for somebody who stayed silent", async () => {
    const f = await room(), { ann, ben, eve, money, book } = f, open = (id: bigint, by = eve) => book.write.open([id], f.as(by));
    await f.join(ann, "750"); await f.ask(ann, [money.address], { wait: HOUR });
    // Nothing to note before there's a yes, and only the one who asked can note it.
    await refused(open(1n), "NotShared"); await book.write.refuse([1n], f.as(ann)); await refused(open(1n), "NotShared");
    await f.share(ann, [money.address]); await refused(open(1n, ann), "NotYours"); await refused(open(1n, ben), "NotYours"); await refused(open(9n), "NotYours");
    await open(1n); const [page] = await book.read.requestsFor([f.at(ann)]); assert.equal(BigInt(page.request.openedAt), await f.now()); assert.equal(page.state, State.Sharing); await refused(open(1n), "AlreadyOver");
    // They stop it. It's over, before the time to answer ran out and after it. A no from before they changed their mind doesn't come back.
    await f.stop(ann, money.address); assert.equal(await f.state(1n), State.Ended); await f.time.time.increase(HOUR + 1); assert.equal(await f.state(1n), State.Ended); await sealedFrom(() => f.read("money", ann, eve));
    // Stopped before anybody looked: the question simply stands again.
    await f.ask(ann, [money.address], { wait: HOUR }); await f.share(ann, [money.address]); await f.stop(ann, money.address); assert.equal(await f.state(2n), State.Waiting); await refused(open(2n), "NotShared");
    await f.share(ann, [money.address]); await book.write.drop([f.at(eve)]); await refused(open(2n), "NotShared");
  });
});

describe("becoming an auditor", () => {
  it("is open to anyone, for a country that has nobody yet, and gives nothing before the yes", async () => {
    const f = await room(), { ben, ann, money, book } = f; await f.apply(ben, { name: "Kampala Audit" });
    const [ids, [a]] = await book.read.applications([0n]); assert.deepEqual([ids, a.who, a.country, a.stage, a.name, a.licence, a.decideFrom], [[1n], f.at(ben), UG, Stage.Open, "Kampala Audit", LICENCE, a.at]);
    await refused(f.ask(ann, [money.address], { by: ben }), "NotAnAuditor"); await refused(f.apply(ben), "StillAsking");
    await book.write.decide([1n, true]); await f.ask(ann, [money.address], { by: ben }); assert.equal(await book.read.auditorsIn([UG]), 1n);
  });
  it("tells the auditor a country already has, and waits for them", async () => {
    const f = await room(), { ben, cho, eve, book } = f; await f.apply(ben, { country: MY });
    await refused(book.write.decide([1n, true]), "TellThemFirst");
    // Only this country's own auditor has a say, once. It's a say, not a veto.
    await f.join2(cho); await refused(book.write.remark([1n, 1], f.as(cho)), "NotAnAuditor"); await refused(book.write.remark([1n, 1], f.as(ben)), "NotAnAuditor");
    await book.write.remark([1n, 2], f.as(eve)); await refused(book.write.remark([1n, 1], f.as(eve)), "AlreadyOver");
    const [ids, page] = await book.read.applications([0n]); assert.deepEqual(ids, [2n, 1n]); assert.deepEqual(page[1].remarks, [{ by: f.at(eve), says: 2 }]);
    await book.write.decide([1n, true]); assert.equal(await book.read.auditorsIn([MY]), 2n);
    // Somebody who says nothing can't hold it up for ever.
    await f.apply(f.dan, { country: MY }); await refused(book.write.decide([3n, true]), "TellThemFirst"); await f.time.time.increase(WEEK + 1); await book.write.decide([3n, true]); assert.equal(await book.read.auditorsIn([MY]), 3n);
  });
  it("can end with a no at any time, or be taken back, and then you can try again", async () => {
    const f = await room(), { ben, eve, book } = f; await f.apply(ben, { country: MY }); await refused(book.write.takeBack([1n], f.as(eve)), "NotYours"); await book.write.decide([1n, false]);
    for (const again of [book.write.decide([1n, true]), book.write.takeBack([1n], f.as(ben)), book.write.remark([1n, 1], f.as(eve))]) await refused(again, "AlreadyOver"); assert.equal(await book.read.isAuditor([f.at(ben)]), false);
    await f.apply(ben); await book.write.takeBack([2n], f.as(ben)); await f.apply(ben); assert.equal(await book.read.applicationOf([f.at(ben)]), 3n);
    assert.deepEqual((await book.read.applications([3n]))[0], [2n, 1n]); assert.deepEqual((await book.read.applications([0n]))[1].map((a) => a.stage), [Stage.Open, Stage.TakenBack, Stage.TurnedDown]); await refused(book.write.decide([9n, true]), "BadRequest");
  });
});

describe("the auditors' book, against people who shouldn't", () => {
  it("only lets whoever runs the investor list choose auditors, and gives them nothing else", async () => {
    const f = await room(), { admin, ann, ben, eve, money, book } = f;
    assert.deepEqual([await book.read.isKeeper([f.at(admin)]), await book.read.isKeeper([f.at(eve)]), await book.read.isAuditor([f.at(admin)])], [true, false, false]);
    await f.apply(ann, { name: "Me" }); for (const p of [ann, eve]) { await refused(book.write.decide([1n, true], f.as(p)), "NotYourList"); await refused(book.write.drop([f.at(eve)], f.as(p)), "NotYourList"); }
    await refused(f.ask(ann, [money.address], { by: admin }), "NotAnAuditor"); await refused(f.ask(ann, [money.address], { by: ben }), "NotAnAuditor");
    await f.join2(ben); await f.ask(ann, [money.address], { by: ben });
    for (const bad of [{ name: "" }, { name: "x".repeat(65) }, { licence: "" }, { licence: "x".repeat(161) }, { country: "0x6d79" as Hex }, { country: "0x0000" as Hex }]) await refused(f.apply(f.cho, bad), "BadRequest");
    await refused(f.apply(ben), "BadRequest"); // on the list already
    // The choice follows the investor list. When its admin changes, so does this.
    await f.registry.write.grantRole([zeroHash, f.at(f.dan)]); await f.registry.write.renounceRole([zeroHash, f.at(admin)]);
    await f.apply(f.cho, { country: "0x5347" }); await refused(book.write.decide([3n, true]), "NotYourList"); await book.write.decide([3n, true], f.as(f.dan)); assert.equal(await book.read.isAuditor([f.at(f.cho)]), true);
  });
  it("closes everything a dropped auditor asked, and shows when somebody is still sharing with them", async () => {
    const f = await room(), { ann, eve, money, book } = f;
    await f.join(ann, "750"); await f.ask(ann, [money.address]); const until = await f.share(ann, [money.address]);
    await book.write.drop([f.at(eve)]);
    assert.deepEqual(await book.read.stateOf([1n]), [State.Closed, until]); await refused(f.ask(f.ben, [money.address]), "NotAnAuditor"); await refused(book.write.drop([f.at(eve)]), "NotAnAuditor");
    // Only the person can take it off Zama's list. We couldn't if we wanted to.
    await f.stop(ann, money.address); assert.deepEqual(await book.read.stateOf([1n]), [State.Closed, 0n]);
    const list = async () => (await book.read.auditors()).map((a) => [a.who, a.name, a.country, a.accepted]);
    assert.deepEqual(await list(), [[f.at(eve), "Demo Audit Firm", MY, false]]); assert.equal(await book.read.auditorsIn([MY]), 0n);
    // Coming back means applying again, like everybody else.
    await f.apply(eve, { name: "New Name", country: MY }); await book.write.decide([1n, true]); assert.deepEqual(await list(), [[f.at(eve), "New Name", MY, true]]); assert.equal(await book.read.auditorsIn([MY]), 1n);
  });
  it("refuses a request for everything at once, or for something that isn't a contract", async () => {
    const f = await room(), { ann, eve, money } = f, every = "0xffffffffffffffffffffffffffffffffffffffff" as Address;
    for (const coins of [[], [zeroAddress], [every], [money.address, every], [f.at(f.ben)], Array(21).fill(money.address) as Address[]]) await refused(f.ask(ann, coins), "BadRequest");
    for (const more of [{ lasts: 59 }, { lasts: 31 * DAY }, { wait: 59 }, { wait: 31 * DAY }]) await refused(f.ask(ann, [money.address], more), "BadRequest");
    await refused(f.ask(eve, [money.address]), "BadRequest"); await refused(f.book.write.close([7n], f.as(eve)), "NotYours"); await refused(f.book.read.stateOf([7n]), "BadRequest");
    for (const bad of [[f.at(ann), WEEK, [], [], []], [f.registry.address, 0, [], [], []], [f.registry.address, WEEK, [f.at(eve)], [MY], []], [f.registry.address, WEEK, [f.at(eve)], [], ["A"]], [f.registry.address, WEEK, [f.at(eve)], ["0x3030"], ["A"]]] as [Address, number, Address[], Hex[], string[]][]) await refused(f.viem.deployContract("AuditBook", bad), "BadRequest");
  });
  it("can't hold money, and has no way to share or read for anyone", async () => {
    const f = await room(), acts = f.book.abi.filter((x) => x.type === "function" && x.stateMutability !== "view").map((x) => (x as { name: string }).name).sort();
    assert.deepEqual(acts, ["applyFor", "ask", "close", "decide", "drop", "open", "refuse", "remark", "takeBack"]); assert.equal(f.book.abi.some((x) => "stateMutability" in x && x.stateMutability === "payable"), false);
    await assert.rejects(f.ann.sendTransaction({ to: f.book.address, value: 1n }));
  });

  it("hears every auditor of the country, and one who was dropped doesn't speak for the rest", async () => {
    const f = await room(), { book, ann, ben, dan, eve, at, as, ask, state, money } = f; await f.apply(dan, { country: MY }); await book.write.remark([1n, 1], as(eve)); await book.write.decide([1n, true]);
    await ask(ann, [money.address]); await f.apply(ben, { country: MY, name: "Third Firm" }); await book.write.remark([2n, 1], as(eve)); await refused(book.write.decide([2n, true]), "TellThemFirst");
    await book.write.drop([at(eve)]); await refused(book.write.decide([2n, true]), "TellThemFirst"); await book.write.remark([2n, 0], as(dan)); await book.write.decide([2n, true]); assert.equal(await book.read.isAuditor([at(ben)]), true);
    // Eve comes back. What she asked before stays closed.
    await f.apply(eve); await book.write.decide([3n, true]); assert.equal(await state(1n), State.Closed); await ask(ann, [money.address]); assert.equal(await state(2n), State.Waiting);
  });

  it("can't push somebody else's question out of sight", async () => {
    const f = await room(), { book, ann, dan, eve, at, as, ask, money } = f; await f.join2(dan); await ask(ann, [money.address], { by: dan });
    for (let i = 2n; i <= 21n; i++) { await ask(ann, [money.address]); await book.write.close([i], as(eve)); }
    assert.equal((await book.read.requestsFor([at(ann)])).length, 20); assert.deepEqual((await book.read.earlierFor([at(ann), 20n])).map((p) => p.id), [1n]); assert.deepEqual(await book.read.earlierFor([at(ann), 21n]), []);
  });

  it("shows a no as a no, also while an older yes still runs", async () => {
    const f = await room(), { book, ann, eve, as, ask, share, state, money } = f; await ask(ann, [money.address]); await share(ann, [money.address], eve, 10 * DAY); await book.write.close([1n], as(eve));
    await ask(ann, [money.address], { why: 1 }); await book.write.refuse([2n], as(ann)); assert.equal(await state(2n), State.Refused); await refused(book.write.open([2n], as(eve)), "NotShared");
    await share(ann, [money.address], eve, 12 * DAY); assert.equal(await state(2n), State.Sharing, "a newer yes counts");
    await book.write.close([2n], as(eve)); await ask(ann, [money.address]); await book.write.refuse([3n], as(ann)); await share(ann, [money.address], eve, DAY); assert.equal(await state(3n), State.Sharing, "also when it's a shorter one");
  });
});
