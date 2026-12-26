import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { usd } from "./fixture.js";
import { refused } from "./helpers.js";
import { ONE, State, usdcSide } from "./vaultFixture.js";

/** A second dollar, sealed. Everything the first one does, with a coin that has six decimals and a vault that lends on Venus by itself. */
describe("sealed USDC, and the private side of the USDC vault", () => {
  it("is born right, with nobody in charge", async () => {
    const f = await usdcSide(), { money, usdc, shares, desk, vault, second } = f; assert.deepEqual(f.worked.map((x) => x.toLowerCase()), [money.address, f.book.address, f.papersAt].map((x) => x.toLowerCase()));
    assert.deepEqual([await money.read.name(), await money.read.symbol(), await money.read.decimals(), await money.read.rate()], ["Sealed Test USDC", "cUSDC", 6, 1n]);
    assert.equal((await money.read.underlying()).toLowerCase(), usdc.address.toLowerCase()); assert.equal((await desk.read.vault()).toLowerCase(), vault.address.toLowerCase()); assert.equal((await desk.read.money()).toLowerCase(), money.address.toLowerCase());
    assert.equal(await shares.read.rate(), 10n ** 6n);
    for (const c of [money, second]) assert.deepEqual(c.abi.filter((x) => x.type === "function" && /owner|admin|role|pause|upgrade|mint|sweep|rescue|setE/i.test(x.name)), []);
    // Dollars are counted in millionths, so a coin that can't be cut that fine is refused.
    const cents = await f.viem.deployContract("splashz-treasury-contracts/contracts/mocks/MockVenus.sol:MockCoin" as "MockCoin", [2]);
    await refused(f.viem.deployContract("SealedDollar", [cents.address, "a", "b"]), "NotSixDecimals");
  });
  it("goes in and out again without losing a millionth", async () => {
    const f = await usdcSide(), { ann, money, usdc, at } = f, had = usd(1_000_000);
    await f.stock(ann, "123.456789", "0");
    assert.equal(await f.has("money", ann), 123_456_789n); assert.equal(await usdc.read.balanceOf([money.address]), 123_456_789n); assert.equal(await usdc.read.balanceOf([at(ann)]), had - 123_456_789n);
    const [h, proof] = await f.seal(123_456_789n, money.address, ann);
    await money.write.unwrap([at(ann), at(ann), h, proof], { account: ann.account });
    const [asked] = await f.reads.getContractEvents({ address: money.address, abi: money.abi, eventName: "UnwrapRequested", fromBlock: 0n }), id = (asked.args as unknown as { unwrapRequestId: `0x${string}` }).unwrapRequestId;
    const { clearValue, checkSignaturesArgs } = await f.fhevm.helpers.decryptPublicUint64WithSignatures({ euint64: await money.read.unwrapAmount([id]) });
    await money.write.finalizeUnwrap([id, clearValue, checkSignaturesArgs.decryptionProof]);
    assert.equal(await usdc.read.balanceOf([at(ann)]), had); assert.equal(await f.has("money", ann), 0n);
  });
  it("lets people going in and out pay each other, and opens only the difference", async () => {
    const f = await usdcSide(), { ann, ben, cho, desk, venus, vault } = f;
    for (const p of [ann, ben, cho]) await f.stock(p);
    await f.order("in", ann, "300"); await f.order("in", ben, "150"); await f.order("out", cho, "100");
    // Venus pays a little more while the batch is closing.
    const { info, movedIn, movedOut } = await f.settle(async () => { await venus.write.grow([1n]); });
    assert.equal(info.state, State.Done); assert.ok(info.price > ONE); assert.deepEqual([movedOut, movedIn], [0n, usd(450) - (usd(100) * info.price) / ONE]);
    const had = await f.has("money", cho);
    for (const p of [ann, ben, cho]) await desk.write.claim([1n, f.at(p)]);
    assert.equal(await f.has("shares", ann), usd(5_000) + (usd(300) * ONE) / info.inPrice); assert.equal((await f.has("money", cho)) - had, (usd(100) * info.outPrice) / ONE);
    // What went into the vault is earning on Venus now.
    assert.ok((await vault.read.totalAssets()) > usd(61_000));
  });
  it("never mixes the two dollars up", async () => {
    const f = await usdcSide(), { ann, desk, money, buy, at } = f;
    await f.stock(ann, "500", "0"); await f.join(ann, "500");
    const sealedUsdt = await f.viem.getContractAt("SealedUSDT", (await buy.read.fromToken()) as `0x${string}`);
    const [h, proof] = await f.seal(usd(10), sealedUsdt.address, ann); await refused(sealedUsdt.write.confidentialTransferAndCall([desk.address, h, proof, "0x"], { account: ann.account }), "NotOurCoin");
    const [k, other] = await f.seal(usd(10), money.address, ann); await refused(money.write.confidentialTransferAndCall([buy.address, k, other, "0x"], { account: ann.account }), "Unauthorized");
    // A desk for the USDC vault can't be made with sealed USDT either.
    await refused(f.viem.deployContract("PrivateVaultLaunch", [f.vault.address, sealedUsdt.address, "a", "b", 300, 86_400, 3, usd(1)]), "BadSettings");
    assert.equal(await f.has("money", ann), usd(500)); assert.equal((await f.info(1n)).wallets, 0); assert.ok(at(ann));
  });
  it("proves you hold enough, to one reader, without the figure", async () => {
    const f = await usdcSide(), { ann, ben, money, shares, at, fhevm } = f;
    await f.stock(ann, "750", "750");
    // The shares are worth a little more than 750 dollars, because of the interest.
    for (const [coin, ask, yes] of [[money, "750", true], [money, "750.000001", false], [shares, "760", true], [shares, "800", false]] as const) {
      const [h, proof] = await f.seal(usd(ask), coin.address, ann); await coin.write.issueCertificate([at(ben), h, proof], { account: ann.account });
      const ids = await coin.read.certificatesFor([at(ben)]), c = await coin.read.certificate([ids[0] > ids[ids.length - 1] ? ids[0] : ids[ids.length - 1]]);
      assert.equal(await fhevm.helpers.decryptBool({ ebool: c.answer, contractAddress: coin.address, userAddress: at(ben) }), yes, `${ask} ${yes}`);
    }
  });
  it("gives everyone their own money back when Venus takes no more", async () => {
    const f = await usdcSide(), { ann, ben, cho, desk, venus } = f, three = [ann, ben, cho];
    for (const p of three) { await f.stock(p, "500", "0"); await f.order("in", p, "100"); }
    await f.cutoff(); await desk.write.close(); await venus.write.pause([0, true]);
    const o = await f.opened(1n);
    await assert.rejects(desk.write.finish([...o.args])); assert.equal((await f.info(1n)).state, State.Closing);
    await f.time.time.increase(86_401); await desk.write.finish([...o.args]); assert.equal((await f.info(1n)).state, State.Off);
    for (const p of three) { await desk.write.claim([1n, f.at(p)]); assert.equal(await f.has("money", p), usd(500)); }
  });
  for (const seed of [3, 4]) it(`pays everyone to the last millionth, batch after batch (${seed})`, async () => {
    const f = await usdcSide(), people = [f.ann, f.ben, f.cho, f.dan];
    let s = seed; const next = () => { s = (s * 48_271) % 2_147_483_647; return s / 2_147_483_647; };
    for (const p of people) await f.stock(p, "100000", "19000");
    let went = "";
    for (let n = 0; n < 6; n++) {
      const id = await f.desk.read.current(), sent = new Map<(typeof people)[number], { in: bigint; out: bigint }>();
      for (const p of people) { const way = next() < 0.5 ? "in" : "out", amount = usd(1) + BigInt(Math.floor(Math.exp(next() * Math.log(3e9)))); await f.order(way, p, amount); sent.set(p, { in: 0n, out: 0n, [way]: amount }); }
      const { info } = await f.settle(async () => { if (next() < 0.6) await f.venus.write.grow([BigInt(Math.floor(next() * 40))]); });
      assert.equal(info.state, State.Done); went += info.movedIn > 0n ? "in " : "out ";
      for (const p of people) {
        const before = [await f.has("money", p), await f.has("shares", p)], x = sent.get(p)!;
        await f.desk.write.claim([id, f.at(p)]);
        assert.deepEqual([(await f.has("money", p)) - before[0], (await f.has("shares", p)) - before[1]], [(x.out * info.outPrice) / ONE, (x.in * ONE) / info.inPrice], `batch ${n}: ${went}`);
      }
    }
    assert.match(went, /in/); assert.match(went, /out/);
    assert.ok((await f.usdc.read.balanceOf([f.desk.address])) < 10n && (await f.vault.read.balanceOf([f.desk.address])) < 10n ** 6n);
  });
});
