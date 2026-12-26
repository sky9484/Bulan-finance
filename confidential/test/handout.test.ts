import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { type Abi, type Address, encodeFunctionData, parseAbi, parseEther } from "viem";
import { multicall3Bytecode } from "../node_modules/viem/_esm/constants/contracts.js";
import { setup, usd } from "./fixture.js";
import { State, vaultSide } from "./vaultFixture.js";

/**
 * A desk only ever pays the wallet that sent the order, whoever presses the button. So one person can open a batch and hand everybody
 * their part in a single transaction, through the same Multicall3 contract that's on every chain. Zama allows 20 million units of
 * work in one transaction and 5 million in one chain of steps, and these tests hold the app's "six at once" to that.
 */
const many = parseAbi(["struct Call3 { address target; bool allowFailure; bytes callData; }", "struct Result { bool success; bytes returnData; }", "function aggregate3(Call3[] calls) payable returns (Result[])"]);
type World = Pick<Awaited<ReturnType<typeof setup>>, "eve" | "reads" | "fhevm">;
/** Eve has no order anywhere. She's the one who presses. */
async function presser(f: World) {
  const hash = await f.eve.deployContract({ abi: many, bytecode: multicall3Bytecode as `0x${string}` }), carrier = (await f.reads.waitForTransactionReceipt({ hash })).contractAddress as Address;
  return async (calls: { target: Address; must?: boolean; abi: Abi; fn: string; args: readonly unknown[] }[]) => {
    const sent = await f.eve.writeContract({ address: carrier, abi: many, functionName: "aggregate3", args: [calls.map((c) => ({ target: c.target, allowFailure: !c.must, callData: encodeFunctionData({ abi: c.abi, functionName: c.fn, args: c.args }) }))], gas: 16_000_000n });
    const r = await f.reads.waitForTransactionReceipt({ hash: sent }), { globalHCU, maxHCUDepth } = await f.fhevm.computeTransactionHCU(sent);
    assert.equal(r.status, "success");
    return { all: globalHCU / 20_000_000, deep: maxHCUDepth / 5_000_000 };
  };
}

describe("handing out a whole batch at once", () => {
  it("opens a vault batch and pays six wallets in one transaction, within Zama's limits", async () => {
    const f = await vaultSide(), press = await presser(f), wallets = (await f.viem.getWalletClients()).slice(10, 16) as (typeof f.ann)[];
    for (const [i, p] of wallets.entries()) { await f.stock(p, "100", i < 2 ? "100" : "0"); await f.order(i < 2 ? "out" : "in", p, i < 2 ? "10" : "20"); }
    await f.cutoff(); await f.desk.write.close();
    const abi = f.desk.abi as Abi, target = f.desk.address, { args } = await f.opened(1n);
    const used = await press([{ target, must: true, abi, fn: "finish", args }, ...wallets.map((p) => ({ target, abi, fn: "claim", args: [1n, f.at(p)] }))]);
    assert.ok(used.all < 0.85 && used.deep < 0.75, `it used ${used.all} and ${used.deep} of what's allowed`);
    assert.equal((await f.info(1n)).state, State.Done);
    for (const [i, p] of wallets.entries()) {
      assert.equal((await f.desk.read.orderOf([1n, f.at(p)]))[0], false);
      // Those who took out had 100 USDT and got more. Those who put in had no shares and got some.
      if (i < 2) assert.ok((await f.has("money", p)) > usd(100)); else assert.ok((await f.has("shares", p)) > 0n);
    }
    // The one who pressed got nothing out of it.
    for (const coin of ["money", "shares"] as const) assert.equal(await f.has(coin, f.eve), 0n);
  });
  it("skips somebody who was quicker, and pays nobody who isn't in the batch", async () => {
    const f = await vaultSide(), press = await presser(f), three = [f.ann, f.ben, f.cho];
    for (const p of three) { await f.stock(p, "100", "0"); await f.order("in", p, "20"); }
    await f.settle();
    await f.desk.write.claim([1n, f.at(f.ann)]);
    const had = await f.has("shares", f.ann), abi = f.desk.abi as Abi, target = f.desk.address;
    await press([f.ann, f.ben, f.eve, f.cho].map((p) => ({ target, abi, fn: "claim", args: [1n, f.at(p)] })));
    assert.equal(await f.has("shares", f.ann), had);
    for (const p of [f.ben, f.cho]) assert.equal(await f.has("shares", p), had);
    assert.equal(await f.has("shares", f.eve), 0n);
  });
  it("gives everyone their own money back from a vault batch that was called off", async () => {
    const f = await vaultSide(), press = await presser(f), three = [f.ann, f.ben, f.cho];
    // Two of them send dust, so too few orders are real and nothing opens.
    for (const p of three) { await f.stock(p, "100", "0"); await f.order("in", p, p === f.ann ? "20" : "0.5"); }
    await f.cutoff(); await f.desk.write.close();
    const { args } = await f.opened(1n), abi = f.desk.abi as Abi, target = f.desk.address;
    await press([{ target, must: true, abi, fn: "finish", args }, ...three.map((p) => ({ target, abi, fn: "claim", args: [1n, f.at(p)] }))]);
    assert.equal((await f.info(1n)).state, State.Off);
    for (const p of three) assert.equal(await f.has("money", p), usd(100));
  });
  it("does the same for a fund, going in and coming out", async () => {
    const f = await setup(), press = await presser(f), three = [f.ann, f.ben, f.cho];
    for (const p of three) { await f.join(p, "500"); await f.order("money", f.buy.address, p, "100"); }
    await f.time.time.increase(601); await f.buy.write.dispatchBatch();
    const buy = f.buy.abi as Abi, first = await f.open("buy", 1n);
    const used = await press([{ target: f.buy.address, must: true, abi: buy, fn: "dispatchBatchCallback", args: first.args }, ...three.map((p) => ({ target: f.buy.address, abi: buy, fn: "claim", args: [1n, f.at(p)] }))]);
    // Three take under half of it, so six fit here too.
    assert.ok(used.all < 0.46 && used.deep < 0.75, `it used ${used.all} and ${used.deep} of what's allowed`);
    const units = await f.mine("units", f.ann);
    assert.ok(units > usd(95));
    for (const p of three) { assert.equal(await f.mine("units", p), units); await f.order("units", f.exit.address, p, "50"); }

    await f.time.time.increase(601); await f.exit.write.dispatchBatch();
    const { args } = await f.open("exit", 1n), exit = f.exit.abi as Abi;
    await f.exit.write.dispatchBatchCallback(args);
    await f.usdt.write.mint([f.at(f.trustee), parseEther("1000")]);
    await f.router.write.settleRedemption([await f.exit.read.redemptionOf([1n])], { account: f.trustee.account });
    const before = await f.mine("money", f.ann);
    await press([{ target: f.exit.address, must: true, abi: exit, fn: "dispatchBatchCallback", args }, ...three.map((p) => ({ target: f.exit.address, abi: exit, fn: "claim", args: [1n, f.at(p)] }))]);
    for (const p of three) { assert.ok((await f.mine("money", p)) > before + usd(50)); assert.equal(await f.exit.read.isIn([1n, f.at(p)]), false); }
  });
  it("hands a fund's orders back when the batch was called off", async () => {
    const f = await setup(), press = await presser(f), three = [f.ann, f.ben, f.cho];
    for (const p of three) { await f.join(p, "500"); await f.order("money", f.buy.address, p, p === f.ann ? "100" : "0.5"); }
    await f.time.time.increase(601); await f.buy.write.dispatchBatch();
    const { total, args } = await f.open("buy", 1n), abi = f.buy.abi as Abi, target = f.buy.address;
    assert.equal(total, 0n);
    await press([{ target, must: true, abi, fn: "dispatchBatchCallback", args }, ...three.map((p) => ({ target, abi, fn: "giveBack", args: [1n, f.at(p)] }))]);
    for (const p of three) assert.equal(await f.mine("money", p), usd(500));
  });
  it("undoes everything when the figure that opens it is wrong", async () => {
    const f = await vaultSide(), press = await presser(f), three = [f.ann, f.ben, f.cho];
    for (const p of three) { await f.stock(p, "100", "0"); await f.order("in", p, "20"); }
    await f.cutoff(); await f.desk.write.close();
    const { args } = await f.opened(1n), wrong = [args[0], args[1] + 1n, args[2], args[3], args[4]], abi = f.desk.abi as Abi, target = f.desk.address;
    await assert.rejects(press([{ target, must: true, abi, fn: "finish", args: wrong }, ...three.map((p) => ({ target, abi, fn: "claim", args: [1n, f.at(p)] }))]));
    assert.equal((await f.info(1n)).state, State.Closing);
  });
});
