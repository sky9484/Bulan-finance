import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { usd } from "./fixture.js";
import { ONE, State, vaultSide } from "./vaultFixture.js";

/** Random, but the same every time, so a failure can be looked at again. */
function dice(seed: number) {
  let s = seed;
  const next = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { next, /** Any size from one millionth up to `most`, small ones as likely as big ones. */ size: (most: number) => BigInt(Math.max(1, Math.floor(Math.exp(next() * Math.log(most))))) };
}
const min = (a: bigint, b: bigint) => (a < b ? a : b), max = (a: bigint, b: bigint) => (a > b ? a : b), sum = (x: bigint[]) => x.reduce((a, b) => a + b, 0n);

describe("The sums behind a private vault", () => {
  it("never promise more than the desk holds, in 100,000 made-up batches", () => {
    const d = dice(20261226), OFF = 10n ** 6n, UNIT = 10n ** 12n, SHARE = 10n ** 18n;
    let both = 0, tight = 0;
    for (let n = 0; n < 100_000; n++) {
      // A vault of any size, at any price, that moves a little between closing and finishing.
      const assets = d.size(1e13) * UNIT + d.size(1e12), supply = (assets * OFF * BigInt(Math.floor(2e5 + d.next() * 3e6))) / 1_000_000n;
      const later = d.next() < 0.3 ? assets : (assets * BigInt(Math.floor(991_000 + d.next() * 18_000))) / 1_000_000n;
      const toAssets = (s: bigint, a: bigint) => (s * (a + 1n)) / (supply + OFF), toShares = (x: bigint, a: bigint) => (x * (supply + OFF)) / (a + 1n);
      const price = toAssets(ONE * SHARE, assets) / UNIT;
      if (price === 0n) continue;
      const some = () => Array.from({ length: Math.floor(d.next() * 5) }, () => d.size(1e12)), ins = some(), outs = some(), M = sum(ins), S = sum(outs);
      if (!M && !S) continue;
      const owed = (S * price) / ONE;
      let inPrice = price, outPrice = price, sharesHere = S, moneyHere = M;
      if (M >= owed) {
        const net = M - owed;
        if (net === 0n) continue;
        const bought = toShares(net * UNIT, later) / SHARE;
        [sharesHere, moneyHere] = [S + bought, M - net];
        inPrice = max(price, (net * ONE) / (bought + 1n) + 1n);
        assert.ok(inPrice <= max(price, toAssets(ONE * SHARE, later) / UNIT + 2n), "people going in never pay more than the vault's price now");
      } else {
        const net = S - (M * ONE) / price, got = toAssets(net * SHARE, later) / UNIT;
        assert.ok(net > 0n);
        [sharesHere, moneyHere] = [S - net, M + got];
        outPrice = min(price, ((got + 1n) * ONE + net - 1n) / net - 1n);
        assert.ok(outPrice >= min(price, toAssets(ONE * SHARE, later) / UNIT), "people going out never get less than the vault pays now");
      }
      const giveShares = sum(ins.map((x) => (x * ONE) / inPrice)), giveMoney = sum(outs.map((x) => (x * outPrice) / ONE));
      assert.ok(giveShares <= sharesHere, `shares: ${giveShares} of ${sharesHere}, batch ${n}`);
      assert.ok(giveMoney <= moneyHere, `money: ${giveMoney} of ${moneyHere}, batch ${n}`);
      if (M && S) both++;
      if (giveShares === sharesHere || giveMoney === moneyHere) tight++;
    }
    assert.ok(both > 40_000 && tight > 1_000, `${both} went both ways, ${tight} paid out to the last millionth`);
  });

  for (const seed of [1, 2]) it(`pay everyone to the last millionth in real batches, one after another (${seed})`, async () => {
    const f = await vaultSide(), d = dice(seed), people = [f.ann, f.ben, f.cho, f.dan];
    for (const p of people) await f.stock(p, "100000", "19000");
    let went = "";
    for (let n = 0; n < 7; n++) {
      const id = await f.desk.read.current(), sent = new Map<(typeof people)[number], { in: bigint; out: bigint }>();
      for (const p of people) {
        const way = d.next() < 0.5 ? "in" : "out", amount = usd(1) + d.size(3e9);
        await f.order(way, p, amount);
        sent.set(p, { in: 0n, out: 0n, [way]: amount });
      }
      if (d.next() < 0.4) { await f.order("out", f.ann, 1_234_567n); sent.get(f.ann)!.out += 1_234_567n; } // someone who goes both ways
      const { info } = await f.settle(() => (d.next() < 0.5 ? f.pay((d.next() * 40).toFixed(9)) : Promise.resolve()));
      assert.equal(info.state, State.Done);
      went += info.movedIn > 0n ? "in " : "out ";
      for (const p of people) {
        const before = [await f.has("money", p), await f.has("shares", p)], s = sent.get(p)!;
        await f.desk.write.claim([id, f.at(p)]);
        // A sealed coin moves nothing when there isn't enough, and doesn't say so. So check what arrived, to the last digit.
        assert.deepEqual([(await f.has("money", p)) - before[0], (await f.has("shares", p)) - before[1]], [(s.out * info.outPrice) / ONE, (s.in * ONE) / info.inPrice], `batch ${n}: ${went}`);
      }
    }
    assert.match(went, /in/); assert.match(went, /out/);
    // Nothing plain stays behind but dust.
    assert.ok((await f.usdt.read.balanceOf([f.desk.address])) < 10n ** 12n && (await f.vault.read.balanceOf([f.desk.address])) < 10n ** 18n);
  });
});
