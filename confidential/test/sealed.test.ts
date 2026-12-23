import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseEther, zeroAddress, zeroHash, type Hex } from "viem";
import { refused, sealedFrom } from "./helpers.js";
import { NAV, setup, usd } from "./fixture.js";

describe("Sealed USDT", () => {
  it("seals, sends and unseals, one for one, and only the holder can read the balance", async () => {
    const f = await setup();
    const { ann, ben, eve, money, usdt, fhevm, at } = f;
    await f.join(ann, "1000");
    assert.equal(await f.mine("money", ann), usd(1000));
    const handle = await money.read.confidentialBalanceOf([at(ann)]);
    await sealedFrom(() => fhevm.helpers.decryptUint64({ euint64: handle, contractAddress: money.address, userAddress: at(eve) }));
    await sealedFrom(() => fhevm.helpers.decryptPublicUint64({ euint64: handle }));

    const [h, p] = await f.seal(usd(250), money.address, ann);
    await money.write.confidentialTransfer([at(ben), h, p], { account: ann.account });
    assert.deepEqual([await f.mine("money", ann), await f.mine("money", ben)], [usd(750), usd(250)]);

    const before = await usdt.read.balanceOf([at(ben)]);
    const [h2, p2] = await f.seal(usd(100), money.address, ben);
    await money.write.unwrap([at(ben), at(ben), h2, p2], { account: ben.account });
    const [ask] = await money.getEvents.UnwrapRequested();
    const id = ask.args.unwrapRequestId as Hex;
    const { clearValue, checkSignaturesArgs: s } = await fhevm.helpers.decryptPublicUint64WithSignatures({ euint64: await money.read.unwrapAmount([id]) });
    assert.equal(clearValue, usd(100));
    // Someone else may finish it, but not with another figure, not twice, and the money still goes to Ben.
    await refused(money.write.finalizeUnwrap([id, usd(5000), s.decryptionProof], { account: eve.account }), /revert|Invalid/);
    await money.write.finalizeUnwrap([id, clearValue, s.decryptionProof], { account: eve.account });
    assert.equal((await usdt.read.balanceOf([at(ben)])) - before, parseEther("100"));
    await refused(money.write.finalizeUnwrap([id, clearValue, s.decryptionProof], { account: eve.account }), "InvalidUnwrapRequest");
    assert.equal(await f.mine("money", ben), usd(150));
    // Backed one for one, always.
    assert.equal(await usdt.read.balanceOf([money.address]), parseEther("900"));
  });

  it("moves nothing when you send more than you have, and doesn't say so in public", async () => {
    const f = await setup();
    await f.join(f.ann, "10");
    const [h, p] = await f.seal(usd(11), f.money.address, f.ann);
    await f.money.write.confidentialTransfer([f.at(f.ben), h, p], { account: f.ann.account });
    assert.deepEqual([await f.mine("money", f.ann), await f.mine("money", f.ben)], [usd(10), 0n]);
  });

  it("refuses a sealed amount made by someone else", async () => {
    const f = await setup();
    await f.join(f.ann, "10"); await f.join(f.eve, "10");
    const [h, p] = await f.seal(usd(5), f.money.address, f.ann);
    await refused(f.money.write.confidentialTransfer([f.at(f.eve), h, p], { account: f.eve.account }), /revert|Invalid|signature/i);
  });
});

describe("Certificates", () => {
  it("proves you hold enough USDT, to one reader only, without showing the balance", async () => {
    const f = await setup();
    const { ann, ben, eve, money, fhevm, at } = f;
    await f.join(ann, "5000");
    const issue = async (n: number) => {
      const [h, p] = await f.seal(usd(n), money.address, ann);
      await money.write.issueCertificate([at(ben), h, p], { account: ann.account });
      return (await money.read.certificatesBy([at(ann)]))[0];
    };
    const read = async (id: bigint, who: typeof ann) => {
      const c = await money.read.certificate([id]);
      return [await fhevm.helpers.decryptBool({ ebool: c.answer, contractAddress: money.address, userAddress: at(who) }), await fhevm.helpers.decryptUint64({ euint64: c.figure, contractAddress: money.address, userAddress: at(who) })];
    };
    const yes = await issue(5000), no = await issue(5001);
    assert.deepEqual(await read(yes, ben), [true, usd(5000)]);
    assert.deepEqual(await read(yes, ann), [true, usd(5000)]);
    assert.deepEqual(await read(no, ben), [false, usd(5001)]);
    await sealedFrom(() => read(yes, eve));
    // The reader learns yes or no. The balance stays shut.
    const balance = await money.read.confidentialBalanceOf([at(ann)]);
    await sealedFrom(() => fhevm.helpers.decryptUint64({ euint64: balance, contractAddress: money.address, userAddress: at(ben) }));
    assert.deepEqual(await money.read.certificatesFor([at(ben)]), [no, yes]);
    assert.deepEqual(await money.read.certificatesFor([at(eve)]), []);
  });

  it("says no for an empty wallet, and won't be sent to nobody or to yourself", async () => {
    const f = await setup();
    const [h, p] = await f.seal(usd(1), f.money.address, f.eve);
    await f.money.write.issueCertificate([f.at(f.ben), h, p], { account: f.eve.account });
    const c = await f.money.read.certificate([0n]);
    assert.equal(await f.fhevm.helpers.decryptBool({ ebool: c.answer, contractAddress: f.money.address, userAddress: f.at(f.ben) }), false);
    for (const reader of [zeroAddress, f.at(f.eve)]) await refused(f.money.write.issueCertificate([reader, h, p], { account: f.eve.account }), "BadReader");
  });

  it("can't be buried under certificates from strangers", async () => {
    const f = await setup();
    const [h, p] = await f.seal(usd(1), f.money.address, f.eve);
    for (let i = 0; i < 53; i++) await f.money.write.issueCertificate([f.at(f.ben), h, p], { account: f.eve.account });
    const mine = await f.money.read.certificatesFor([f.at(f.ben)]);
    assert.equal(mine.length, 50);
    assert.equal(mine[0], 52n);
  });

  it("values fund units at the signed price, rounds against the holder, and stops when the price is old", async () => {
    const f = await setup();
    const { ann, ben, units, share, router, usdt, at, fhevm } = f;
    await f.join(ann, "1");
    await usdt.write.approve([router.address, 2n ** 256n - 1n], { account: ann.account });
    await router.write.subscribe([parseEther("1000"), 0n, `0x${"01".repeat(32)}`], { account: ann.account });
    const held = await share.read.balanceOf([at(ann)]);
    await share.write.approve([units.address, held], { account: ann.account });
    await units.write.wrap([at(ann), held], { account: ann.account });
    const sealed = await f.mine("units", ann), worth = (sealed * (NAV / 10n ** 12n)) / 10n ** 6n;
    const ask = async (figure: bigint) => {
      const [h, p] = await f.seal(figure, units.address, ann);
      await units.write.issueCertificate([at(ben), h, p], { account: ann.account });
      const c = await units.read.certificate([(await units.read.certificatesBy([at(ann)]))[0]]);
      assert.equal(c.price, 1_025_400n);
      return fhevm.helpers.decryptBool({ ebool: c.answer, contractAddress: units.address, userAddress: at(ben) });
    };
    assert.equal(await ask(worth), true);
    assert.equal(await ask(worth + 1n), false);
    await f.time.time.increase(8 * 86_400);
    const [h, p] = await f.seal(1n, units.address, ann);
    await refused(units.write.issueCertificate([at(ben), h, p], { account: ann.account }), "StaleNav");
  });
});

describe("Sealed fund units", () => {
  it("lets the holder and the fund's registrar read a balance, and nobody else", async () => {
    const f = await setup();
    const { ann, eve, registrar, units, share, router, usdt, at, fhevm } = f;
    await f.join(ann, "1");
    await usdt.write.approve([router.address, 2n ** 256n - 1n], { account: ann.account });
    await router.write.subscribe([parseEther("100"), 0n, `0x${"02".repeat(32)}`], { account: ann.account });
    await share.write.approve([units.address, 2n ** 256n - 1n], { account: ann.account });
    await units.write.wrap([at(ann), parseEther("50")], { account: ann.account });
    const h = await units.read.confidentialBalanceOf([at(ann)]);
    const as = (p: typeof ann) => fhevm.helpers.decryptUint64({ euint64: h, contractAddress: units.address, userAddress: at(p) });
    assert.equal(await as(ann), usd(50));
    assert.equal(await as(registrar), usd(50));
    await sealedFrom(() => as(eve));
    // Units only go to people the fund has approved, sealed or not.
    const [x, y] = await f.seal(usd(1), units.address, ann);
    await refused(units.write.confidentialTransfer([at(eve), x, y], { account: ann.account }), "NotEligible");
    const [x2, y2] = await f.seal(usd(1), units.address, ann);
    await refused(units.write.unwrap([at(ann), at(eve), x2, y2], { account: ann.account }), "NotEligible");
  });

  it("names the withdrawal desk once, and only for whoever created it", async () => {
    const f = await setup();
    await refused(f.units.write.setExitDesk([f.at(f.eve)], { account: f.eve.account }), "NotAllowed");
    await refused(f.units.write.setExitDesk([f.at(f.admin)]), "NotAllowed");
    await refused(f.viem.deployContract("SealedUnits", ["x", "x", f.router.address, zeroAddress]), "BadRegistrar");
    assert.notEqual(zeroHash, f.units.address);
  });
});
