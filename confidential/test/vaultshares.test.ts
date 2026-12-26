import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseEther, type Hex } from "viem";
import { refused, sealedFrom } from "./helpers.js";
import { usd } from "./fixture.js";
import { ONE, vaultSide } from "./vaultFixture.js";

describe("Sealed vault shares", () => {
  it("are backed one for one, and can be read by their holder only: not by the keeper, and not by us", async () => {
    const f = await vaultSide(), { ann, ben, admin, manager, registrar, shares, vault, fhevm, at } = f;
    await f.stock(ann, "1", "500");
    assert.equal(await f.has("shares", ann), usd(500));
    assert.deepEqual([await shares.read.decimals(), await shares.read.rate(), await shares.read.symbol(), (await shares.read.vault()).toLowerCase()], [6, 10n ** 18n, "sVault", vault.address.toLowerCase()]);
    const h = await shares.read.confidentialBalanceOf([at(ann)]);
    for (const who of [ben, admin, manager, registrar]) await sealedFrom(() => fhevm.helpers.decryptUint64({ euint64: h, contractAddress: shares.address, userAddress: at(who) }));
    assert.equal(await vault.read.balanceOf([shares.address]), parseEther("500") * 10n ** 6n);

    // Send some to a friend, who turns them back into plain shares and takes the money out like anyone else.
    const [a, p] = await f.seal(usd(200), shares.address, ann);
    await shares.write.confidentialTransfer([at(ben), a, p], { account: ann.account });
    const [b, q] = await f.seal(usd(200), shares.address, ben);
    await shares.write.unwrap([at(ben), at(ben), b, q], { account: ben.account });
    const id = (await shares.getEvents.UnwrapRequested())[0].args.unwrapRequestId as Hex;
    const { clearValue, checkSignaturesArgs: s } = await fhevm.helpers.decryptPublicUint64WithSignatures({ euint64: await shares.read.unwrapAmount([id]) });
    await shares.write.finalizeUnwrap([id, clearValue, s.decryptionProof]);
    assert.equal(await vault.read.balanceOf([at(ben)]), parseEther("200") * 10n ** 6n);
    await vault.write.redeem([await vault.read.balanceOf([at(ben)]), at(ben), at(ben)], { account: ben.account });
    assert.ok((await f.usdt.read.balanceOf([at(ben)])) > parseEther("200"), "with the interest");
  });

  it("prove what they're worth today, with a yes or a no", async () => {
    const f = await vaultSide(), { ann, ben, eve, shares, fhevm, at } = f;
    await f.stock(ann, "1", "1000");
    const worth = (usd(1000) * (await f.desk.read.priceNow())) / ONE;
    const ask = async (figure: bigint) => {
      const [h, p] = await f.seal(figure, shares.address, ann);
      await shares.write.issueCertificate([at(ben), h, p], { account: ann.account });
      const c = await shares.read.certificate([(await shares.read.certificatesBy([at(ann)]))[0]]);
      await sealedFrom(() => fhevm.helpers.decryptBool({ ebool: c.answer, contractAddress: shares.address, userAddress: at(eve) }));
      return fhevm.helpers.decryptBool({ ebool: c.answer, contractAddress: shares.address, userAddress: at(ben) });
    };
    assert.deepEqual([await ask(usd(1000)), await ask(worth - usd("0.001")), await ask(worth + 1n)], [true, true, false]);
    await f.pay("500"); // interest comes in, and the same shares prove more
    assert.equal(await ask(worth + 1n), true);
  });

  it("are made by a launcher that has no other power, and nothing has an owner", async () => {
    const f = await vaultSide(), names = [f.launch, f.shares, f.desk].flatMap((c) => (c.abi as readonly { type: string; name?: string; stateMutability?: string }[]).filter((x) => x.type === "function").map((x) => x.name!));
    assert.deepEqual(names.filter((n) => /owner|admin|role|pause|upgrade|fee|sweep|rescue|registrar|^set(?!Operator)/i.test(n)), []);
    assert.deepEqual((f.launch.abi as readonly { type: string; name?: string }[]).filter((x) => x.type === "function").map((x) => x.name).sort(), ["desk", "shares"]);
    await refused(f.desk.write.move([1n]), "OnlyTheDesk");
  });

  it("stay inside Zama's limit at every step", async () => {
    const f = await vaultSide(), { ann, ben, cho, dan, desk, shares, at } = f, cost: Record<string, `0x${string}`> = {};
    for (const p of [ann, ben, cho, dan]) await f.stock(p);
    await f.order("in", ann, "10"); await f.order("out", ann, "20");
    cost["an order, the dearest kind"] = await f.order("in", ann, "900");
    await f.order("in", ben, "300"); await f.order("out", cho, "100"); await f.order("in", dan, "5"); await f.order("out", dan, "5");
    cost["take it back, both ways"] = await desk.write.takeBack({ account: dan.account });
    await f.cutoff();
    cost["close, both ways"] = await desk.write.close();
    cost["finish"] = await desk.write.finish([...(await f.opened(1n)).args]);
    cost["claim, both ways"] = await desk.write.claim([1n, at(ann)]);
    const [h, p] = await f.seal(usd(1), shares.address, ann);
    cost["certificate"] = await shares.write.issueCertificate([at(ben), h, p], { account: ann.account });
    for (const [step, hash] of Object.entries(cost)) {
      const { globalHCU, maxHCUDepth } = await f.fhevm.computeTransactionHCU(hash), { gasUsed } = await f.reads.getTransactionReceipt({ hash });
      console.log(`      ${step}: ${(globalHCU / 1e6).toFixed(2)}M of 20M, ${(maxHCUDepth / 1e6).toFixed(2)}M of 5M deep, ${gasUsed} gas`);
      assert.ok(globalHCU < 20_000_000 && maxHCUDepth < 5_000_000, step);
    }
  });
});
