import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { type Address, encodeFunctionData, type Hex, parseAbi, stringToHex, hexToString, toHex, zeroHash } from "viem";
import { DAY, setup } from "./fixture.js";
import { refused, sealedFrom } from "./helpers.js";

/** Everybody in here is made up. */
const acl = { address: "0x50157CFfD6bBFA2DECe204a89ec419c23ef5755D" as Address, abi: parseAbi(["function multicall(bytes[] data) returns (bytes[])", "function delegateForUserDecryption(address delegate, address contractAddress, uint64 expirationDate)"]) };
const NAME = 0, BORN = 1, COUNTRY = 2, NUMBER = 3, ADULT = 4, word = (s: string) => BigInt(stringToHex(s, { size: 32 })), said = (n: bigint) => hexToString(toHex(n, { size: 32 }), { size: 32 });
const daysSince1900 = (seconds: number) => Math.floor(seconds / DAY) + 25_567;
async function desk() {
  const f = await setup(), papers = await f.viem.deployContract("Papers", [f.registry.address]), drawers = await papers.read.drawers();
  type Person = typeof f.ann;
  const as = (p: Person) => ({ account: p.account }), now = f.now, birthday = async (years: number) => daysSince1900(await now()) - Math.ceil(years * 365.25);
  const put = async (p: Person, born: number, { name = "Aminah binti Contoh", checker = f.admin } = {}) => {
    const { encryptedValues: v, inputProof } = await f.fhevm.client.encryptValues({ contractAddress: papers.address, userAddress: f.at(p), values: [{ type: "uint256", value: word(name) }, { type: "uint32", value: born }, { type: "uint16", value: 0x4d59 }, { type: "uint256", value: word("SAMPLE-0001") }] });
    return papers.write.put([v[0] as Hex, v[1] as Hex, v[2] as Hex, v[3] as Hex, inputProof as Hex, f.at(checker)], as(p));
  };
  const share = async (p: Person, to: Person, kinds: number[], lasts = DAY) => { const until = BigInt((await now()) + lasts); await p.writeContract({ ...acl, functionName: "multicall", args: [kinds.map((k) => encodeFunctionData({ abi: acl.abi, functionName: "delegateForUserDecryption", args: [f.at(to), drawers[k], until] }))] }); };
  /** Open one drawer of somebody's, the way the app does. */
  const read = async (kind: number, whose: Person, by: Person = whose) => {
    const h = await (await f.viem.getContractAt("Drawer", drawers[kind])).read.valueOf([f.at(whose)]), a = { contractAddress: drawers[kind], userAddress: f.at(by), ...(by === whose ? {} : { options: { delegatorAddress: f.at(whose) } }) };
    return kind === ADULT ? f.fhevm.helpers.decryptBool({ ebool: h, ...a }) : kind === BORN ? f.fhevm.helpers.decryptUint32({ euint32: h, ...a }) : kind === COUNTRY ? f.fhevm.helpers.decryptUint16({ euint16: h, ...a }) : f.fhevm.helpers.decryptUint256({ euint256: h, ...a });
  };
  return { ...f, papers, drawers, put, share, read, as, birthday };
}

describe("Papers that stay yours", () => {
  it("keeps every answer sealed, for its owner alone", async () => {
    const f = await desk(), { ann, admin, eve } = f, born = await f.birthday(34); await f.put(ann, born);
    assert.equal(said((await f.read(NAME, ann)) as bigint), "Aminah binti Contoh"); assert.equal(Number(await f.read(BORN, ann)), born); assert.equal(Number(await f.read(COUNTRY, ann)), 0x4d59); assert.equal(said((await f.read(NUMBER, ann)) as bigint), "SAMPLE-0001"); assert.equal(await f.read(ADULT, ann), true);
    // Not a stranger, and not us, whoever we are.
    for (const p of [admin, eve]) for (const k of [NAME, BORN, COUNTRY, NUMBER, ADULT]) await sealedFrom(() => f.read(k, ann, p));
  });
  it("shares one drawer and none of the others, and only until the hour you gave", async () => {
    const f = await desk(), { ann, eve } = f; await f.put(ann, await f.birthday(34)); await f.share(ann, eve, [ADULT], 7200);
    assert.equal(await f.read(ADULT, ann, eve), true); for (const k of [NAME, BORN, COUNTRY, NUMBER]) await sealedFrom(() => f.read(k, ann, eve));
    await f.time.time.increase(7201); await sealedFrom(() => f.read(ADULT, ann, eve));
  });
  it("knows who is over 18 without opening a birthday, and never a day too early", async () => {
    const f = await desk(), today = daysSince1900(await f.now()); await f.put(f.ann, today - 6575); await f.put(f.ben, today - 6573); assert.deepEqual([await f.read(ADULT, f.ann), await f.read(ADULT, f.ben)], [true, false]);
  });
  it("lets the checker look once, and write down nothing but a date", async () => {
    const f = await desk(), { ann, admin, papers, at, as } = f, me = [at(ann)] as const, all = [NAME, BORN, COUNTRY, NUMBER, ADULT]; await f.put(ann, await f.birthday(34)); const until = (await f.now()) + 365 * DAY, seal = await papers.read.sealOf(me);
    await refused(papers.write.confirm([at(ann), seal, until]), "NotAsked"); await f.share(ann, admin, all); await papers.write.look(me); await refused(papers.write.look(me), "OnlyOnce");
    assert.equal(said((await f.read(NAME, ann, admin)) as bigint), "Aminah binti Contoh"); await papers.write.confirm([at(ann), seal, until]); assert.equal(await papers.read.checkedUntil(me), until);
    // What's left in public: who, when and until when.
    const file = await papers.read.fileOf(me); assert.deepEqual(Object.keys(file).sort(), ["checkedUntil", "checker", "lookedAt", "putAt", "seal"]);
    await f.time.time.increase(DAY + 1); await sealedFrom(() => f.read(NAME, ann, admin)); assert.equal(await papers.read.checkedUntil(me), until, "checked, and we can't look again");
    await f.time.time.increaseTo(until + 1); assert.equal(await papers.read.checkedUntil(me), 0); await refused(papers.write.look(me, as(f.eve)), "NotAChecker");
  });
  it("ends the check when a paper changes, also between the look and the yes", async () => {
    const f = await desk(), { ann, papers, at, as } = f, me = [at(ann)] as const, born = await f.birthday(34), until = (await f.now()) + 90 * DAY; await f.put(ann, born); await papers.write.look(me); const seen = await papers.read.sealOf(me);
    await f.put(ann, born, { name: "Somebody Else" }); await refused(papers.write.confirm([at(ann), seen, until]), "NotAsked"); await papers.write.look(me); await refused(papers.write.confirm([at(ann), seen, until]), "Changed");
    await papers.write.confirm([at(ann), await papers.read.sealOf(me), until]); assert.equal(await papers.read.checkedUntil(me), until); await f.put(ann, born); assert.equal(await papers.read.checkedUntil(me), 0);
    await papers.write.empty(as(ann)); assert.equal(await papers.read.valueOf([at(ann), NAME]), zeroHash); await refused(papers.write.look(me), "NotAsked");
  });
  it("only counts a checker who is one, was asked, and gives a sensible date", async () => {
    const f = await desk(), { ann, ben, eve, admin, papers, at, as, registry } = f, me = [at(ann)] as const, born = await f.birthday(34); await refused(f.put(ann, born, { checker: eve }), "NotAChecker"); await f.put(ann, born);
    await registry.write.grantRole([await registry.read.COMPLIANCE_ROLE(), at(ben)]); await refused(papers.write.look(me, as(ben)), "NotAsked"); await papers.write.look(me); const seal = await papers.read.sealOf(me), t = await f.now();
    for (const until of [t - 5, t + 800 * DAY]) await refused(papers.write.confirm([at(ann), seal, until]), "BadDate"); await papers.write.confirm([at(ann), seal, t + 30 * DAY]); await papers.write.turnDown(me); assert.equal(await papers.read.checkedUntil(me), 0);
    await f.put(ben, born); await f.put(ann, born); assert.deepEqual(await papers.read.askedOf([at(admin)]), [at(ben), at(ann)], "newest first, everybody once"); assert.equal(await papers.read.isChecker([at(admin)]), true); assert.equal(papers.abi.some((x) => "stateMutability" in x && x.stateMutability === "payable"), false);
  });
});
