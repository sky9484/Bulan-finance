import { decodeFunctionData, encodeFunctionData } from "viem";
import { describe, expect, it } from "vitest";
import { deployment } from "./deployment";
import { knowHelper, plainCall } from "./plainly";
import { addMore, bnbIn, coin3At, COINS3, evenOut, FEES, FIRST, fitTo, heldFrom, knowRanges, learnCoin, MANAGER, managerAbi, moveCost, needOf, type Pair, pairName, pairOf, putIn, rangeOf, recentre, sameValue, shownPrice, snap, startAt, stepOf, swapCost, takeFees, takeOut, tickOf, ticksOf, tokensOf, trade, unpack, which } from "./pool3";
import { amountsFor, around, beside, EVERY, firstCoin, fmtPrice, liquidityFor, sqrtAt } from "./range";
import { helperAbi, ruleFrom, spotOf, toEdge, untilWhen } from "./ranges";
import { WBNB } from "./swap";

const ME = "0x1111111111111111111111111111111111111111" as const, OTHER = "0x2222222222222222222222222222222222222222" as const, HELP = "0x3333333333333333333333333333333333333333" as const, one = 10n ** 18n;
const read = (d: readonly `0x${string}`[]) => d.map((data) => decodeFunctionData({ abi: managerAbi, data }));
const { BNB, USDT, USDC, BTC, BUSD } = COINS3;
/** Every pair of coins on the list, at every fee, whichever way round PancakeSwap keeps it. */
const PAIRS: Pair[] = Object.values(COINS3).flatMap((x, i, all) => all.slice(i + 1).flatMap((y) => FEES.map((f) => pairOf(x, y, f.fee))));

describe("a pool of any two coins", () => {
  it("puts the coin people measure in second, and PancakeSwap's order underneath", () => {
    expect([pairOf(USDT, BNB, 500), pairOf(BNB, USDT, 500), pairOf(BNB, BTC, 500), pairOf(USDT, BTC, 500)].map(pairName)).toEqual(["BNB/USDT", "BNB/USDT", "BTC/BNB", "BTC/USDT"]);
    for (const p of PAIRS) { const [x, y] = tokensOf(p); expect(BigInt(x) < BigInt(y)).toBe(true); expect([p.a.address, p.b.address].sort()).toEqual([x, y].sort()); }
    expect(tokensOf(FIRST).sort()).toEqual([WBNB, deployment.stable].sort());
    expect([sameValue(pairOf(USDT, USDC, 100)), sameValue(FIRST)]).toEqual([true, false]);
  });
  it("shows the price people know, whichever coin comes first and however many decimals each has", () => {
    for (const p of PAIRS) for (const price of [0.0021, 1, 453.9, 98_000]) {
      expect(shownPrice(p, startAt(p, price)) / price).toBeCloseTo(1, 6);
      const near = snap(p)(price);
      expect(Math.abs(near / price - 1)).toBeLessThan(stepOf(p.fee) * 0.000051);
      expect(snap(p)(near) / near).toBeCloseTo(1, 9);
    }
    expect([snap(FIRST)(0), snap(FIRST)(Infinity)]).toEqual([0, Infinity]);
  });
  it("turns a range into ticks and back, for every pair", () => {
    for (const p of PAIRS) {
      const s = snap(p), r = { lo: s(410), hi: s(545) }, [a, b] = ticksOf(p, r), back = rangeOf(p, a, b);
      expect(a < b && a % stepOf(p.fee) === 0 && b % stepOf(p.fee) === 0).toBe(true);
      expect(back.lo / r.lo).toBeCloseTo(1, 8);
      expect(back.hi / r.hi).toBeCloseTo(1, 8);
      expect(rangeOf(p, ...ticksOf(p, EVERY))).toEqual(EVERY);
    }
  });
  it("never lets a pasted coin rename one that's on the list, and never marks it as known", () => {
    expect(learnCoin({ sym: "FREE", address: USDT.address, decimals: 2 })).toEqual(USDT);
    const c = learnCoin({ sym: "USDT", address: OTHER, decimals: 9 });
    expect([c.known, c.like, coin3At(OTHER)?.sym]).toEqual([false, undefined, "USDT"]);
    learnCoin({ sym: "BNB", address: OTHER, decimals: 18 });
    expect(coin3At(OTHER)?.sym).toBe("USDT");
  });
});

describe("putting in and taking out", () => {
  const now = startAt(FIRST, 454);
  it("opens the pool only when nobody has, and always pays spare BNB back", () => {
    const range = around(454, 20), [lo, hi] = ticksOf(FIRST, range), b = beside(one / 10n, which(FIRST, "a"), now, sqrtAt(lo), sqrtAt(hi))!;
    const p = { me: ME, pair: FIRST, a: one / 10n, b, now, range, slip: 1, until: 99n };
    expect(read(putIn({ ...p, open: false })).map((x) => x.functionName)).toEqual(["createAndInitializePoolIfNecessary", "mint", "refundETH"]);
    const [mint] = read(putIn({ ...p, open: true })), m = (mint.args as readonly [{ recipient: string; amount0Min: bigint; amount1Min: bigint; amount0Desired: bigint; amount1Desired: bigint }])[0];
    expect(m.recipient).toBe(ME);
    // In a range of 20% either side, a price that moves 1% changes how much of each coin fits by about 11%.
    for (const part of [Number(m.amount0Min) / Number(m.amount0Desired), Number(m.amount1Min) / Number(m.amount1Desired)]) expect(part > 0.87 && part < 0.91).toBe(true);
    // About 45 USDT goes beside 0.1 BNB in an even range.
    expect(Number(b) / 1e18 > 40 && Number(b) / 1e18 < 51).toBe(true);
    expect([bnbIn(FIRST, p), bnbIn(pairOf(BTC, BNB, 500), { a: 1n, b: 2n }), bnbIn(pairOf(USDT, USDC, 100), { a: 1n, b: 2n })]).toEqual([one / 10n, 2n, 0n]);
  });
  it("needs one coin only when the range is away from today's price", () => {
    const above = ticksOf(FIRST, { lo: 500, hi: 600 }), below = ticksOf(FIRST, { lo: 300, hi: 400 }), a = which(FIRST, "a"), b = which(FIRST, "b");
    expect(beside(one, a, now, sqrtAt(above[0]), sqrtAt(above[1]))).toBe(0n);
    expect(beside(one, b, now, sqrtAt(above[0]), sqrtAt(above[1]))).toBeNull();
    expect(beside(one, b, now, sqrtAt(below[0]), sqrtAt(below[1]))).toBe(0n);
    expect(beside(one, a, now, sqrtAt(below[0]), sqrtAt(below[1]))).toBeNull();
    expect(read(putIn({ me: ME, pair: FIRST, a: 0n, b: one, now, open: true, range: { lo: 300, hi: 400 }, slip: 1, until: 9n })).map((x) => x.functionName)).toEqual(["mint"]);
  });
  it("takes everything out to your own wallet and closes the position, with BNB in the pair or not", () => {
    for (const p of [FIRST, pairOf(BTC, BNB, 500), pairOf(USDC, BUSD, 100)]) {
      const mid = startAt(p, 1.02), [lo, hi] = ticksOf(p, around(1.02, 20)), a = sqrtAt(lo), b = sqrtAt(hi), l = liquidityFor(10n ** 30n, 10n ** 30n, mid, a, b), h = heldFrom(7n, p, lo, hi, l, mid, [3n, 4n]);
      expect(h.inRange).toBe(true);
      expect({ a: h.a, b: h.b }).toEqual(unpack(p, amountsFor(l, mid, a, b)));
      expect({ a: h.feeA, b: h.feeB }).toEqual(unpack(p, [3n, 4n]));
      const calls = read(takeOut({ me: ME, h, now: mid, slip: 1, until: 9n })), names = calls.map((x) => x.functionName);
      if (p.b === BUSD || p.a === USDC) { expect(names).toEqual(["decreaseLiquidity", "collect", "burn"]); expect((calls[1].args as readonly [{ recipient: string }])[0].recipient).toBe(ME); continue; }
      expect(names).toEqual(["decreaseLiquidity", "collect", "unwrapWETH9", "sweepToken", "burn"]);
      expect([(calls[2].args as readonly unknown[])[1], (calls[3].args as readonly unknown[])[2]]).toEqual([ME, ME]);
      const least = (calls[2].args as readonly [bigint])[0], bnb = p.a === BNB ? h.a : h.b;
      expect(least < bnb && least > (bnb * 8n) / 10n).toBe(true);
    }
  });
  it("says what a swap costs: only the fee in a deep pool, a lot in a thin one", () => {
    for (const p of [FIRST, pairOf(BTC, USDC, 500), pairOf(BTC, BNB, 500)]) {
      const now = startAt(p, 454), one = { a: 10n ** BigInt(p.a.decimals), b: 454n * 10n ** BigInt(p.b.decimals) }, s = Number(now) / 2 ** 96;
      // Liquidity over every price: the root of what's on both sides. `n` coins of a, and their worth in b.
      const pool = (n: number) => BigInt(Math.floor(which(p, "a") === 0 ? n * Number(one.a) * s : (n * Number(one.a)) / s));
      for (const from of ["a", "b"] as const) {
        expect(swapCost(p, now, pool(1e9), from, one[from])).toBeCloseTo(p.fee / 1e6, 6);
        // One coin into a pool of ten: a share of 1 in 11 is lost to the move in price.
        expect(swapCost(p, now, pool(10), from, one[from])).toBeCloseTo(1 - (1 - p.fee / 1e6) / (1 + (1 - p.fee / 1e6) / 10), 6);
        expect(swapCost(p, now, 0n, from, one[from])).toBe(1);
        expect(swapCost(p, now, pool(10), from, 0n)).toBe(0);
      }
      // Everything in one coin means half of it gets swapped.
      expect(moveCost(p, now, pool(1e9), { a: one.a, b: 0n })).toBeCloseTo(p.fee / 2e6, 6);
      expect(moveCost(p, now, pool(1e9), { a: one.a, b: one.b })).toBe(0);
    }
  });
  it("sells just enough for the prices someone picked", () => {
    for (const p of [FIRST, pairOf(BTC, USDC, 500), pairOf(BTC, BNB, 500)]) for (const need of [0, 0.2, 0.5, 0.83, 1]) {
      const price = 454, at = startAt(p, price), unit = (c: { decimals: number }) => 10n ** BigInt(c.decimals), has = { a: 3n * unit(p.a), b: 700n * unit(p.b) }, a = 3 * price, b = 700, x = evenOut(p, at, has, need)!;
      const part = Number(x.amount) / Number(has[x.from]), after = x.from === "a" ? a * (1 - part) : a + b * part;
      expect(after / (a + b)).toBeCloseTo(need, 5);
    }
    // What a range needs comes from the range itself: half around the price, one coin when the price is past it.
    const now = startAt(FIRST, 454);
    expect(needOf(FIRST, now)).toBe(0.5);
    expect(needOf(FIRST, now, around(454, 20))).toBeCloseTo(0.5, 3);
    expect([needOf(FIRST, now, { lo: 500, hi: 600 }), needOf(FIRST, now, { lo: 300, hi: 400 })]).toEqual([1, 0]);
    expect(needOf(FIRST, now, { lo: 440, hi: 900 })).toBeGreaterThan(0.9);
  });
  it("still fits the picked prices once its own sale has nudged a thin pool", () => {
    for (const p of [FIRST, pairOf(BTC, USDC, 500), pairOf(BTC, BNB, 2500)]) for (const deep of [3, 20, 5000]) for (const [lo, hi] of [[0.98, 1.5], [0.7, 1.02], [0.9, 1.1], [1.1, 1.3], [0.6, 0.9]] as const) {
      const price = 454, now = startAt(p, price), to = { lo: price * lo, hi: price * hi }, unit = { a: 10 ** p.a.decimals, b: 10 ** p.b.decimals }, has = { a: 10n ** BigInt(p.a.decimals), b: 454n * 10n ** BigInt(p.b.decimals) };
      // The pool as two piles of coins, x times y, this many times what the position holds. Worked out here on its own, not with the app's sum.
      const s = Number(now) / 2 ** 96, first = tokensOf(p)[0] === p.a.address ? "a" : "b", L = deep * Number(has[first]) * s, x = fitTo(p, now, BigInt(Math.round(L)), has, to);
      const pile = { x: L / s, y: L * s }, left = { a: Number(has.a), b: Number(has.b) };
      let at = price;
      if (x) {
        const other = x.from === "a" ? "b" : "a", give = Number(x.amount), into = x.from === first ? "x" : "y", out = into === "x" ? "y" : "x", next = pile[into] + give * (1 - p.fee / 1e6), got = pile[out] - (pile.x * pile.y) / next;
        pile[out] -= got; pile[into] = next; left[x.from] -= give; left[other] += got;
        at = shownPrice(p, BigInt(Math.floor(Math.sqrt(pile.y / pile.x) * 2 ** 96)));
      }
      const a = (left.a / unit.a) * at, b = left.b / unit.b;
      expect(a / (a + b), `${pairName(p)} ${deep} ${lo}-${hi}`).toBeCloseTo(firstCoin(to, at), 2);
    }
  });
  it("sells the right half, so both sides are worth the same", () => {
    for (const p of [FIRST, pairOf(BTC, USDC, 500), pairOf(BTC, BNB, 500)]) for (const price of [0.5, 454, 98_000]) {
      const at = startAt(p, price), unit = (c: { decimals: number }) => 10n ** BigInt(c.decimals), has = { a: 3n * unit(p.a), b: 7n * unit(p.b) }, x = evenOut(p, at, has)!;
      const worth = (v: { a: bigint; b: bigint }) => [(Number(v.a) / Number(unit(p.a))) * price, Number(v.b) / Number(unit(p.b))];
      const moved = x.from === "a" ? { a: has.a - x.amount, b: has.b + BigInt(Math.round((Number(x.amount) / Number(unit(p.a))) * price * Number(unit(p.b)))) } : { a: has.a + BigInt(Math.round((Number(x.amount) / Number(unit(p.b)) / price) * Number(unit(p.a)))), b: has.b - x.amount };
      const [m, n] = worth(moved);
      expect(m / n).toBeCloseTo(1, 4);
      expect(evenOut(p, at, moved)).toBeNull();
    }
  });
});

describe("watching a range", () => {
  const h = (tick: number) => ({ lower: -1000, upper: 1000, now: sqrtAt(tick) });
  it("says in, nearly out or out", () => {
    expect([0, 700, 850, 999, 1000, 1500, -850, -1000, -1001].map((t) => spotOf(h(t)))).toEqual(["in", "in", "edge", "edge", "out", "out", "edge", "edge", "out"]);
    const [lo, hi] = ticksOf(FIRST, EVERY);
    expect(spotOf({ lower: lo, upper: hi, now: startAt(FIRST, 0.01) })).toBe("in");
    expect(toEdge({ range: { lo: 400, hi: 500 } }, 490)).toBeCloseTo(2.04, 1);
    expect(tickOf(sqrtAt(1234) + 1n)).toBe(1234);
  });
  it("puts a range of the same width around the price, on prices the pool can use", () => {
    for (let i = 0; i < 400; i++) {
      const { fee, step } = FEES[i % 4], wide = step * (1 + Math.floor(Math.random() * 400)), tick = Math.floor((Math.random() - 0.5) * 1_600_000), [lo, hi] = recentre(5 * step, 5 * step + wide, tick, fee);
      expect([hi - lo, Math.abs(lo % step)]).toEqual([wide, 0]);
      expect(lo <= tick && tick < hi).toBe(true);
    }
    expect(recentre(-1000, 1000, 400, 2500)).toEqual([-600, 1400]);
  });
  it("only believes a rule that's mine and still running", () => {
    expect(ruleFrom([ME, 2000, 5, 100, 21_600], ME, 1_000_000)).toEqual({ until: 2000, last: 5, maxLoss: 100, rest: 21_600 });
    expect([ruleFrom([OTHER, 2000, 0, 100, 21_600], ME, 1_000_000), ruleFrom([ME, 900, 0, 100, 21_600], ME, 1_000_000)]).toEqual([null, null]);
    expect(untilWhen(0)).toBeLessThan(30 * 86_400);
  });
});

describe("saying what a pool request does", () => {
  const now = startAt(FIRST, 454), s = snap(FIRST), range = { lo: s(410), hi: s(545) };
  const say = (data: readonly `0x${string}`[], value = 0n) => plainCall({ from: ME, to: MANAGER, data: encodeFunctionData({ abi: managerAbi, functionName: "multicall", args: [data] }), value });
  const add = putIn({ me: ME, pair: FIRST, a: one / 10n, b: 45n * one, now, open: false, range, slip: 1, until: 9n });
  const held = heldFrom(7n, FIRST, ...ticksOf(FIRST, range), 10n ** 19n, now, [0n, 0n]);
  it("reads putting in, with the range in prices people know", () => {
    const p = say(add, one / 10n);
    expect(p).toMatchObject({ action: "Add to a pool", place: "PancakeSwap price ranges", warn: undefined });
    expect(p.lines).toEqual([["You put in up to", "0.1 test BNB and 45 USDT"], ["Earns while one BNB costs", `${fmtPrice(range.lo)} to ${fmtPrice(range.hi)} USDT`], ["Fee on each trade", "0.25%"], ["Opens the pool at", "454 USDT for one BNB"]]);
    expect(say(putIn({ me: ME, pair: FIRST, a: 0n, b: one, now, open: true, range: EVERY, slip: 1, until: 9n })).lines[1]).toEqual(["Earns while one BNB costs", "Any price"]);
    const usd = pairOf(USDC, USDT, 100);
    expect(say(putIn({ me: ME, pair: usd, a: 5_000_000n, b: 6n * one, now: startAt(usd, 1), open: true, range: around(1, 0.5), slip: 1, until: 9n })).lines[0]).toEqual(["You put in up to", "5 USDC and 6 USDT"]);
  });
  it("warns about a coin that isn't on the list, with its address beside its name", () => {
    const odd = learnCoin({ sym: "USDC", address: "0x4444444444444444444444444444444444444444", decimals: 18 }), p = pairOf(odd, USDT, 2500);
    const t = say(putIn({ me: ME, pair: p, a: one, b: one, now: startAt(p, 1), open: true, range: EVERY, slip: 1, until: 9n }));
    expect(t.warn).toMatch(/isn’t on Bulan’s list/);
    expect(t.lines[0][1]).toContain("USDC (0x4444…4444)");
  });
  it("reads taking out and collecting", () => {
    expect(say(takeOut({ me: ME, h: held, now, slip: 1, until: 9n }))).toMatchObject({ action: "Take everything out of a pool", warn: undefined });
    expect(say(takeFees(ME, held))).toMatchObject({ action: "Collect your fees", warn: undefined, lines: [["Position", "Number 7"], ["You get", "All the fees it has earned so far"]] });
    const p = pairOf(USDC, USDT, 100), mid = startAt(p, 1), h = heldFrom(8n, p, ...ticksOf(p, around(1, 1)), 10n ** 12n, mid, [0n, 0n]);
    expect(say(takeOut({ me: ME, h, now: mid, slip: 1, until: 9n }))).toMatchObject({ action: "Take everything out of a pool", warn: undefined });
    expect(say(takeOut({ me: OTHER, h, now: mid, slip: 1, until: 9n })).warn).toBe("This goes to another wallet, not to yours.");
  });
  it("reads adding to a range and taking some out, and only names coins for ranges that are yours", () => {
    const more = addMore({ h: held, a: one / 10n, b: 45n * one, now, slip: 1, until: 9n }), part = takeOut({ me: ME, h: held, now, slip: 1, until: 9n, part: 25 });
    knowRanges([]);
    expect(say(more, one / 10n)).toMatchObject({ action: "Add to a position", lines: [["Position", "Number 7"], ["Also sends", "0.1 test BNB"]] });
    expect(say(more, one / 10n).warn).toMatch(/may not get this back/);
    knowRanges([held]);
    expect(say(more, one / 10n)).toMatchObject({ action: "Add to your range", warn: undefined, lines: [["You put in up to", "0.1 test BNB and 45 USDT"], ["Position", "Number 7"]] });
    expect(say(more, one).warn).toMatch(/isn’t the amount/);
    expect(say([more[0]], one / 10n).warn).toMatch(/can’t tell/); // spare BNB wouldn't come back
    expect(part.length).toBe(4); // not closed
    expect(say(part)).toMatchObject({ action: "Take some out of a pool", warn: undefined });
    expect(say(takeOut({ me: OTHER, h: held, now, slip: 1, until: 9n, part: 25 })).warn).toBe("This goes to another wallet, not to yours.");
    const least = (d: readonly `0x${string}`[]) => (decodeFunctionData({ abi: managerAbi, data: d[0] }).args![0] as { liquidity: bigint }).liquidity;
    expect([least(part), least(takeOut({ me: ME, h: held, now, slip: 1, until: 9n }))]).toEqual([held.liquidity / 4n, held.liquidity]);
  });
  it("says so when the money would go to someone else", () => {
    expect(say(takeOut({ me: OTHER, h: held, now, slip: 1, until: 9n }))).toMatchObject({ warn: "This goes to another wallet, not to yours." });
    expect(say(putIn({ me: OTHER, pair: FIRST, a: one, b: one, now, open: true, range, slip: 1, until: 9n }), one).lines).toContainEqual(["Goes to", OTHER]);
  });
  it("never puts a bundle into words if anything in it is out of place", () => {
    const out = takeOut({ me: ME, h: held, now, slip: 1, until: 9n }), theirs = takeOut({ me: OTHER, h: held, now, slip: 1, until: 9n }), next = takeOut({ me: ME, h: { ...held, id: 8n }, now, slip: 1, until: 9n });
    for (const bad of [[...out, theirs[1]], [out[0], out[1], out[2], theirs[3], out[4]], [out[0], next[1], out[2], out[3], out[4]], [...out.slice(0, 4), next[4]], [...add, out[3]], [out[4]], ["0xdeadbeef" as const], [], [out[0], out[1], out[4]]]) expect(say(bad).warn).toMatch(/can’t tell/);
    // Money sent along with a bundle that doesn't use it, or a different amount from the one it names.
    expect(say(out, one).warn).toMatch(/can’t tell/);
    expect(say(add, one).warn).toMatch(/isn’t the amount/);
  });
  it("reads a trade through the pool, both ways", () => {
    const raw = (t: ReturnType<typeof trade>) => plainCall({ from: ME, to: t.address, data: encodeFunctionData({ abi: t.abi, functionName: t.functionName, args: t.args } as Parameters<typeof encodeFunctionData>[0]), value: t.value });
    expect(raw(trade(FIRST, "a", ME, one / 100n, 4n * one, 9n))).toEqual({ action: "Trade through a pool", place: "PancakeSwap v3", lines: [["You give", "0.01 test BNB"], ["You get at least", "4 USDT"]], warn: undefined });
    expect(raw(trade(FIRST, "b", ME, 4n * one, one / 100n, 9n))).toEqual({ action: "Trade through a pool", place: "PancakeSwap v3", lines: [["You give", "4 USDT"], ["You get at least", "0.01 test BNB"]], warn: undefined });
    expect(raw(trade(FIRST, "b", OTHER, 4n * one, one / 100n, 9n)).warn).toBe("This goes to another wallet, not to yours.");
  });
  it("puts the helper's own limits into words, and only trusts the real helper with a permission", () => {
    const allow = (to: `0x${string}`, on = true) => plainCall({ from: ME, to: MANAGER, data: encodeFunctionData({ abi: managerAbi, functionName: "setApprovalForAll", args: [to, on] }) });
    expect(allow(OTHER).warn).toMatch(/take all your pool positions/);
    knowHelper(HELP);
    expect(allow(HELP)).toMatchObject({ action: "Let a contract move your pool positions", lines: [["Contract", "Range helper"], ["It may", "Move the positions you put under its watch"]], warn: undefined });
    expect(allow(HELP, false)).toMatchObject({ action: "Take back a permission", warn: undefined });
    const single = (to: `0x${string}`) => plainCall({ from: ME, to: MANAGER, data: encodeFunctionData({ abi: managerAbi, functionName: "approve", args: [to, 7n] }) });
    expect(single(HELP)).toMatchObject({ action: "Let a contract move one position", lines: [["Contract", "Range helper"], ["Position", "Number 7"]], warn: undefined });
    expect(single(OTHER).warn).toMatch(/take this position/);
    const watch = plainCall({ from: ME, to: HELP, data: encodeFunctionData({ abi: helperAbi, functionName: "watch", args: [7n, 1_800_000_000, 21_600, 100] }) });
    knowRanges([held]);
    const to = plainCall({ from: ME, to: HELP, data: encodeFunctionData({ abi: helperAbi, functionName: "moveTo", args: [7n, ...ticksOf(FIRST, range), 100] }) });
    expect(to).toMatchObject({ action: "Move your range", place: "Range helper", warn: undefined });
    expect(to.lines.slice(2)).toEqual([["New prices", `${fmtPrice(range.lo)} to ${fmtPrice(range.hi)} USDT`], ["It may cost up to", "1%"]]);
    expect(watch).toMatchObject({ action: "Keep a range in range", place: "Range helper", warn: undefined });
    expect(watch.lines).toEqual([["Position", "Number 7"], ["It may", "Move the range when the price leaves it"], ["Until", "15 Jan 2027"], ["At most once in", "6 hours"], ["One move may cost up to", "1%"]]);
  });
});
