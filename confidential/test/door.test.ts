import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { type Address, parseAbiItem, parseEther, zeroHash } from "viem";
import { usd } from "./fixture.js";
import { vaultSide } from "./vaultFixture.js";

/**
 * Open at the door, sealed inside. Money only becomes sealed at Bulan by going into our own sealed coin, and that move shows its
 * amount to everybody. Sealed money from any other app is refused, so nobody can bring in an amount that was never seen here. To use
 * it, they unseal it there, bring it in the open, and seal it here.
 */
describe("open at the door, sealed inside", () => {
  it("refuses another app's sealed coin at every desk, even one that looks exactly like ours", async () => {
    const f = await vaultSide(), { ann, viem, usdt, money, fhevm, at } = f;
    await f.stock(ann, "500", "500");
    // The same code, the same name, over the same USDT. Only the address is different.
    const twin = await viem.deployContract("SealedUSDT", [usdt.address]), twinShares = await viem.deployContract("SealedShares", [f.vault.address, "Sealed Stablecoin Vault", "sVault"]);
    assert.equal(await twin.read.name(), await money.read.name());
    await usdt.write.approve([twin.address, 2n ** 256n - 1n], { account: ann.account }); await twin.write.wrap([at(ann), parseEther("300")], { account: ann.account });
    await f.vault.write.approve([twinShares.address, 2n ** 256n - 1n], { account: ann.account }); await twinShares.write.wrap([at(ann), parseEther("300") * 10n ** 6n], { account: ann.account });

    for (const [coin, desks] of [[twin, [f.desk.address, f.buy.address, f.exit.address]], [twinShares, [f.desk.address, f.buy.address, f.exit.address]]] as const) {
      for (const desk of desks as readonly Address[]) {
        const { externalEuint64, inputProof } = await fhevm.helpers.encryptUint64({ value: usd(100), contractAddress: coin.address, userAddress: at(ann) });
        await assert.rejects(coin.write.confidentialTransferAndCall([desk, externalEuint64, inputProof, "0x"], { account: ann.account }), /NotOurCoin|Unauthorized/);
        assert.equal(await coin.read.confidentialBalanceOf([desk]), zeroHash);
      }
      // It never left their wallet.
      assert.equal(await fhevm.helpers.decryptUint64({ euint64: await coin.read.confidentialBalanceOf([at(ann)]), contractAddress: coin.address, userAddress: at(ann) }), usd(300));
    }
    assert.equal((await f.info(1n)).wallets, 0); assert.equal(await f.buy.read.isIn([1n, at(ann)]), false);
  });
  it("shows every amount that comes in or goes out, to everybody", async () => {
    const f = await vaultSide({ yielded: "0" }), { ben, usdt, money, reads, at } = f, moved = parseAbiItem("event Transfer(address indexed from, address indexed to, uint256 value)");
    const seen = async (from: Address, to: Address) => (await reads.getContractEvents({ address: usdt.address, abi: [moved], eventName: "Transfer", args: { from, to }, fromBlock: 0n })).map((l) => l.args.value);
    await f.join(ben, "250.5");
    assert.deepEqual(await seen(at(ben), money.address), [parseEther("250.5")]);
    // Going out, the amount is opened by Zama before the money moves.
    const [h, proof] = await f.seal(usd("70.25"), money.address, ben);
    await money.write.unwrap([at(ben), at(ben), h, proof], { account: ben.account });
    const [asked] = await reads.getContractEvents({ address: money.address, abi: money.abi, eventName: "UnwrapRequested", fromBlock: 0n }), id = (asked.args as unknown as { unwrapRequestId: `0x${string}` }).unwrapRequestId;
    const { clearValue, checkSignaturesArgs } = await f.fhevm.helpers.decryptPublicUint64WithSignatures({ euint64: await money.read.unwrapAmount([id]) });
    await money.write.finalizeUnwrap([id, clearValue, checkSignaturesArgs.decryptionProof]);
    assert.deepEqual(await seen(money.address, at(ben)), [parseEther("70.25")]);
  });
});
