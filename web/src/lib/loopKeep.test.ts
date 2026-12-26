import { decodeFunctionData, encodeFunctionData, type Address } from "viem";
import { describe, expect, it } from "vitest";
import { laid } from "./flow";
import { fmtAmount } from "./format";
import { inOther, leastFrom, ONE_CLICK, oneClickAbi, roomToSale, salePrice, SWAP_FEE } from "./leverage";
import { LATE } from "./ranges";
import { actPrice, back, changeLoop, fallToAct, keeperAbi, letHelper, limitsAt, limitsFor, LOOP_AUTO, LOOP_DAYS, loopRule, ruleFirst, setRule, timesWith, toTimes, untilThen } from "./loopKeep";
import { dropToSale, maxTimes } from "./multiply";
import { knowLoopHelper, plainCall } from "./plainly";
import { dollarsOut } from "./spend";
import type { Call, Step } from "./useTx";
import { COMPTROLLER, comptrollerAbi, LOOP_COINS, ONE, VENUS } from "./venus";

const HELPER: Address = "0x00000000000000000000000000000000000000A1", ME: Address = "0x00000000000000000000000000000000000000b2", SALE = 0.8;
const usd = (n: number) => BigInt(Math.round(n * 1e6)) * 10n ** 12n, made = async (s: Step) => (typeof s.call === "function" ? await s.call(null) : s.call) as Extract<Call, { functionName: string }>;
const says = async (s: Step) => { const c = (await made(s)) as unknown as { address: Address; abi: typeof keeperAbi; functionName: "stop" }; return plainCall({ from: ME, to: c.address, data: encodeFunctionData(c) }); };

describe("the helper's limits", () => {
  it("steps in when half the distance is gone, and stops where they started", () => {
    expect(limitsAt(2, SALE)).toEqual({ act: 1875, goal: 3750 });
    expect(limitsAt(3.5, SALE)).toEqual({ act: 535, goal: 1071 });
    expect(limitsAt(1.1, SALE)).toEqual({ act: 4431, goal: 8863 });
    for (const sale of [0.8, 0.72]) for (let t = 1.1; t <= maxTimes(sale) + 0.01; t += 0.1) {
      const l = limitsAt(t, sale)!;
      // The contract's own rules.
      expect(l.act).toBeGreaterThanOrEqual(200); expect(l.goal).toBeGreaterThanOrEqual(l.act + 100); expect(l.goal).toBeLessThanOrEqual(9500); expect(Number.isInteger(l.act) && Number.isInteger(l.goal)).toBe(true);
      expect(timesWith(l.goal, sale)).toBeCloseTo(t, 1);
    }
  });
  it("offers nothing when a price fall can't lead to a sale, or there's hardly any room left", () => {
    expect([limitsFor(null), limitsAt(1, SALE), limitsFor(2.5), limitsFor(0)]).toEqual([null, null, null, null]);
    expect(limitsFor(3)).toEqual({ act: 200, goal: 300 });
  });
  it("says how far the coin has to fall first, and at what price that is", () => {
    // Two times, at $100: Venus sells at $62.50, and Bulan steps in at $76.92.
    const sold = salePrice(usd(50), 0n, ONE, usd(SALE))!, room = roomToSale(usd(100), sold)!;
    expect(room).toBe(37.5);
    expect(Number(actPrice(sold, 1875)) / 1e18).toBeCloseTo(76.923, 2);
    expect(fallToAct(room, 1875)).toBeCloseTo(23.08, 1);
    expect(fallToAct(18, 1875)).toBe(0);
    expect(LOOP_AUTO.means("BTC", 23.08, back(2), 100)).toBe(`If BTC falls about 23%, Bulan sells some of it and pays back part of the loan, so you’re near 2.0× again. It never borrows more, and no sale may lose over 1%. For ${LOOP_DAYS} days.${LATE}`);
    expect(LOOP_AUTO.means("SOL", 10, back(null), 50)).toContain("so a sale is as far away as before. It never");
  });
  it("puts the rule before the loop only when the new one can't act on the old size", () => {
    expect(ruleFirst(true, 37.5, limitsAt(3, SALE)!), "bigger: the rule first").toBe(true);
    expect(ruleFirst(true, 16.6, limitsAt(1.2, SALE)!), "much smaller: the loop first").toBe(false);
    expect(ruleFirst(true, null, limitsAt(2, SALE)!), "no loan yet").toBe(true);
    expect(ruleFirst(false, 37.5, limitsAt(3, SALE)!), "no old rule to worry about").toBe(false);
  });
  it("reads a rule only while it lasts", () => {
    const r = [LOOP_COINS.SOL.vToken, untilThen(), 0, VENUS.USDC.vToken, 500, 1000, 100] as const;
    expect(loopRule(r)).toMatchObject({ coin: "SOL", act: 500, goal: 1000, maxLoss: 100 });
    expect(loopRule([r[0], 1_700_000_000, ...r.slice(2)] as never)).toBeNull();
    expect(loopRule(["0x0000000000000000000000000000000000000000", ...r.slice(1)] as never)).toBeNull();
    expect((untilThen(0) * 1000) / 86_400_000).toBeLessThan(LOOP_DAYS);
  });
});

describe("changing a loop by hand", () => {
  const at = (has: number, debt: number, coin: "BTC" | "USDC" = "BTC") => ({ coin, has: usd(has), debt: usd(debt), price: coin === "USDC" ? 10n ** 30n : 100_000n * ONE, loanPrice: 10n ** 30n });
  it("lands on the size they asked for, once the swap has taken its half percent", () => {
    const fee = SWAP_FEE / 100;
    for (const [has, debt] of [[100, 50], [250, 150], [110, 10]]) for (const to of [1.1, 1.6, 2, 2.4, 3.2]) {
      const c = toTimes(at(has, debt), to);
      if (!c) { expect(Math.abs(has / (has - debt) - to)).toBeLessThan(0.01); continue; }
      const n = c.way === "more" ? Number(c.amount) / 1e6 : (Number(c.amount) / 1e18) * 100_000, V = c.way === "more" ? has + n * (1 - fee) : has - n, L = c.way === "more" ? debt + n : debt - n * (1 - fee);
      expect(c.way).toBe(to > has / (has - debt) ? "more" : "less");
      expect(V / (V - L)).toBeCloseTo(to, 3);
    }
  });
  it("costs nothing when both sides are the same coin", () => expect(toTimes(at(120, 20, "USDC"), 1.5)).toEqual({ way: "more", amount: 30_000_000n }));
  it("offers nothing when nothing would change, or the loan is worth more than what backs it", () => expect([toTimes(at(100, 50), 2), toTimes(at(50, 60), 2)]).toEqual([null, null]));
  it("never puts in their own money, and refuses a sale that loses over one percent", async () => {
    const p = { price: 100_000n * ONE, loanPrice: 10n ** 30n }, asked: unknown[] = [], ask = async (...a: unknown[]) => { asked.push(a); return { data: "0x1234" as const, out: 1n }; };
    const up = await made(changeLoop("BTC", { way: "more", amount: 50_000_000n }, p, ask)), down = await made(changeLoop("BTC", { way: "less", amount: 5n * 10n ** 14n }, p, ask));
    expect([up.address, up.functionName, up.args]).toEqual([ONE_CLICK, "enterLeverageFromBorrow", [LOOP_COINS.BTC.vToken, VENUS.USDC.vToken, 0n, 50_000_000n, leastFrom(5n * 10n ** 14n), "0x1234"]]);
    expect([down.functionName, down.args]).toEqual(["exitLeverage", [LOOP_COINS.BTC.vToken, 5n * 10n ** 14n, VENUS.USDC.vToken, 49_500_000n, 49_500_000n, "0x1234"]]);
    expect(asked).toEqual([["USDC", "BTC", 50_000_000n, 5n * 10n ** 14n], ["BTC", "USDC", 5n * 10n ** 14n, inOther(5n * 10n ** 14n, p.price, p.loanPrice)]]);
    expect([dollarsOut(ME, up, () => 1), dollarsOut(ME, down, () => 1)], "neither takes anything out of a wallet").toEqual([0, 0]);
    expect((await made(changeLoop("USDC", { way: "less", amount: 7n }, p, ask))).args).toEqual([VENUS.USDC.vToken, 7n]);
  });
});

describe("what it says before you sign", () => {
  knowLoopHelper(HELPER);
  it("names the coin, the loan, both distances, the most it may lose and the end", async () => {
    const s = await says(setRule(HELPER, "BTC", { act: 1875, goal: 3750 }, 100));
    expect(s).toMatchObject({ action: "Turn on auto-rebalance", place: "Loop helper" }); expect(s.warn).toBeUndefined();
    expect(s.lines.slice(0, 5)).toEqual([["It may sell", "BTC"], ["Only to pay back", "Your USDC loan"], ["It starts when a sale is", "A 18.75% fall away"], ["It stops when a sale is", "A 37.5% fall away"], ["One sale may lose up to", "1%"]]);
  });
  it("tells our helper from a stranger when Venus asks who may act", async () => {
    const mine = await says(letHelper(HELPER)), other = plainCall({ from: ME, to: COMPTROLLER, data: encodeFunctionData({ abi: comptrollerAbi, functionName: "updateDelegate", args: [ME, true] }) });
    expect(mine.warn).toBeUndefined(); expect(mine.lines[1]).toEqual(["It may", "Take out what you saved, only to pay back your loan"]);
    expect(other.warn).toMatch(/isn’t on Bulan’s list/);
  });
  it("says bigger when nothing of theirs goes in", async () => {
    const c = await made(changeLoop("BTC", { way: "more", amount: 50_000_000n }, { price: 100_000n * ONE, loanPrice: 10n ** 30n }, async () => ({ data: "0x12", out: 1n })));
    const d = encodeFunctionData(c as never), p = plainCall({ from: ME, to: ONE_CLICK, data: d });
    expect(decodeFunctionData({ abi: oneClickAbi, data: d }).functionName).toBe("enterLeverageFromBorrow");
    expect(p.action).toBe("Make your loop bigger"); expect(p.lines.map((l) => l[0])).toEqual(["Venus lends you", "It buys and saves at least"]);
    expect(p.lines[1][1]).toContain(fmtAmount(leastFrom(5n * 10n ** 14n), 18, 6).slice(0, 6));
  });
});

describe("steps around a choice", () => {
  it("puts them before or after the main one, and always knows which one that is", () => {
    const c = { first: ["f"], without: ["w"], steps: ["x", "y"] };
    expect(laid(["a", "b"], { on: true, ...c })).toEqual({ steps: ["f", "a", "b", "x", "y"], main: 2 });
    expect(laid(["a", "b"], { on: false, ...c })).toEqual({ steps: ["w", "a", "b"], main: 2 });
    expect(laid(["a"], { on: true, steps: ["x"] })).toEqual({ steps: ["a", "x"], main: 0 });
    expect(laid(["a"])).toEqual({ steps: ["a"], main: 0 });
  });
});
