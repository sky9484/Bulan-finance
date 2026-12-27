import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { type Hex } from "viem";
import { Goes, moonSide } from "./moonFixture.js";

/** Zama's own caps on BNB: 20 million units of sealed work in one transaction, 5 million of it in a row, and 16,777,216 gas. */
const WORK = 20_000_000, ROW = 5_000_000, GAS = 16_777_216n;
export const COUNT_AT_ONCE = 4, PAY_AT_ONCE = 6;

describe("What fits in one transaction", () => {
  it("counts four people and pays six at once, with room to spare", async () => {
    const f = await moonSide(), { ann, ben, cho, dan, eve, manager, moon, at, reads, fhevm } = f, all = [ann, ben, cho, dan, eve, manager];
    for (const [i, p] of all.entries()) { await f.stock(p, "10"); await f.move(p, "1000", i % 2 ? Goes.wallet : Goes.fund); }
    await f.pay("50"); await f.fullMoon(); const said: string[] = [];
    const measure = async (name: string, hash: Hex) => { const r = await reads.getTransactionReceipt({ hash }), w = await fhevm.computeTransactionHCU(hash); said.push(`${name}: ${r.gasUsed} gas, ${w.globalHCU} work, ${w.maxHCUDepth} in a row`); assert.ok(r.gasUsed < (GAS * 8n) / 10n && w.globalHCU < WORK * 0.85 && w.maxHCUDepth < ROW * 0.95, said.at(-1)); };
    // The last call also closes the payday and asks for two totals, which makes it the heaviest.
    await measure("count 4", await moon.write.count([all.slice(0, COUNT_AT_ONCE).map(at)])); await measure("count 2 and close", await moon.write.count([all.slice(COUNT_AT_ONCE).map(at)]));
    for (const which of [Goes.wallet, Goes.fund]) await f.settleSide(0, which);
    await measure("pay 6", await moon.write.pay([0, all.slice(0, PAY_AT_ONCE).map(at)])); await measure("send a fee", await moon.write.sendFees([0]));
    if (process.env.SAY) console.log(said.join("\n"));
  });
  it("counts four and closes in the same transaction", async () => {
    const f = await moonSide(), { ann, ben, cho, dan, moon, at, reads } = f, all = [ann, ben, cho, dan];
    for (const p of all) { await f.stock(p, "10"); await f.move(p, "1000", Goes.wallet); } await f.pay("50"); await f.fullMoon();
    const hash = await moon.write.count([all.map(at)]), r = await reads.getTransactionReceipt({ hash }), w = await f.fhevm.computeTransactionHCU(hash);
    if (process.env.SAY) console.log(`count 4 and close: ${r.gasUsed} gas, ${w.globalHCU} work, ${w.maxHCUDepth} in a row`); assert.ok(w.maxHCUDepth < ROW * 0.95 && w.globalHCU < WORK * 0.85); assert.equal((await moon.read.night([0])).state, 2);
  });
});
