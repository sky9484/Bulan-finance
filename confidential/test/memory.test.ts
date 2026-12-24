import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { describe, it } from "node:test";
import { bytesToBigInt, toHex, zeroHash } from "viem";
import { setup } from "./fixture.js";
import { refused, sealedFrom } from "./helpers.js";

const WALRUS = 1;
describe("the assistant's memory", () => {
  async function book() {
    const s = await setup(), memory = await s.viem.deployContract("MemoryBook");
    const keyFor = async (p: typeof s.ann, key = bytesToBigInt(randomBytes(32))) => {
      const { externalEuint256, inputProof } = await s.fhevm.helpers.encryptUint256({ value: key, contractAddress: memory.address, userAddress: s.at(p) });
      return { key, args: [externalEuint256, inputProof] as const };
    };
    const open = (handle: `0x${string}`, p: typeof s.ann) => s.fhevm.helpers.decryptUint256({ euint256: handle, contractAddress: memory.address, userAddress: s.at(p) });
    return { ...s, memory, keyFor, open, file: () => toHex(randomBytes(32)) };
  }

  it("keeps a key that only its owner can open", async () => {
    const { memory, keyFor, open, file, at, ann, eve, admin } = await book(), k = await keyFor(ann), f = file();
    await memory.write.save([WALRUS, f, ...k.args, 0], { account: ann.account });
    const m = await memory.read.memoryOf([at(ann)]);
    assert.equal(m.file, f);
    assert.equal(m.version, 1);
    assert.equal(m.place, WALRUS);
    assert.notEqual(BigInt(m.key), k.key, "the key must never be stored in the open");
    assert.equal(await open(m.key, ann), k.key);
    await sealedFrom(() => open(m.key, eve));
    await sealedFrom(() => open(m.key, admin));
  });

  it("gives every save its own key, and won't let an old tab undo a newer save", async () => {
    const { memory, keyFor, open, file, at, ann } = await book(), a = await keyFor(ann), b = await keyFor(ann), late = await keyFor(ann), second = file();
    await memory.write.save([WALRUS, file(), ...a.args, 0], { account: ann.account });
    await memory.write.save([WALRUS, second, ...b.args, 1], { account: ann.account });
    await refused(memory.write.save([WALRUS, file(), ...late.args, 1], { account: ann.account }), "NewerCopyExists");
    const m = await memory.read.memoryOf([at(ann)]);
    assert.equal(m.version, 2);
    assert.equal(m.file, second);
    assert.equal(await open(m.key, ann), b.key);
  });

  it("refuses a key that was sealed by someone else, or for someone else", async () => {
    const { memory, keyFor, file, ann, eve } = await book(), k = await keyFor(ann);
    await refused(memory.write.save([WALRUS, file(), ...k.args, 0], { account: eve.account }), /./);
    await refused(memory.write.save([WALRUS, zeroHash, ...k.args, 0], { account: ann.account }), "NoFile");
  });

  it("keeps wallets apart", async () => {
    const { memory, keyFor, open, file, at, ann, ben } = await book(), a = await keyFor(ann), b = await keyFor(ben);
    await memory.write.save([WALRUS, file(), ...a.args, 0], { account: ann.account });
    await memory.write.save([WALRUS, file(), ...b.args, 0], { account: ben.account });
    const [ma, mb] = [await memory.read.memoryOf([at(ann)]), await memory.read.memoryOf([at(ben)])];
    assert.notEqual(ma.file, mb.file);
    await sealedFrom(() => open(ma.key, ben));
    await sealedFrom(() => open(mb.key, ann));
  });

  it("forgets when asked, and an old tab can't bring it back", async () => {
    const { memory, keyFor, file, at, ann } = await book(), a = await keyFor(ann), b = await keyFor(ann), c = await keyFor(ann);
    await refused(memory.write.forget({ account: ann.account }), "NothingSaved");
    await memory.write.save([WALRUS, file(), ...a.args, 0], { account: ann.account });
    await memory.write.forget({ account: ann.account });
    const m = await memory.read.memoryOf([at(ann)]);
    assert.equal(m.file, zeroHash);
    assert.equal(BigInt(m.key), 0n);
    assert.equal(m.version, 2);
    await refused(memory.write.save([WALRUS, file(), ...b.args, 1], { account: ann.account }), "NewerCopyExists");
    await memory.write.save([WALRUS, file(), ...c.args, 2], { account: ann.account });
    assert.equal((await memory.read.memoryOf([at(ann)])).version, 3);
  });
});
