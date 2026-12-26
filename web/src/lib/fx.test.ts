import { describe, expect, it } from "vitest";
import { homeIn, inCur, parseFx, swapIn } from "./fx";
const good = { amount: 1, base: "USD", date: "2026-12-24", rates: { MYR: 4.159, IDR: 18_429, PHP: 64.105, SGD: 1.2991, THB: 33.91 } };
describe("local money", () => {
  it("reads the rate list", () => expect(parseFx(good)).toEqual({ day: "2026-12-24", rates: good.rates }));
  it("refuses a list that can't be right", () => { for (const bad of [null, {}, { ...good, base: "EUR" }, { ...good, date: "today" }, { ...good, rates: { ...good.rates, MYR: 41.59 } }, { ...good, rates: { ...good.rates, IDR: "18429" } }, { ...good, rates: { MYR: 4.1 } }]) expect(() => parseFx(bad)).toThrow(); });
  it("writes each one its own way", () => { expect(inCur(1663.6, "MYR")).toBe("RM1,663.60"); expect(inCur(41_091.2, "MYR")).toBe("RM41,091"); expect(inCur(1_842_900, "IDR")).toBe("Rp1,842,900"); expect(inCur(33.91, "THB")).toBe("฿33.91"); });
  it("hears an amount in it", () => { expect(homeIn("rm500")).toEqual({ amount: 500, cur: "MYR" }); expect(homeIn("100 ribu rupiah")).toEqual({ amount: 100_000, cur: "IDR" }); expect(homeIn("5k ringgit")).toEqual({ amount: 5000, cur: "MYR" }); expect(homeIn("500 usdt")).toBeNull(); });
  it.each([["100 usdt in ringgit", "MYR", true, 100], ["convert 50 usd to rm", "MYR", true, 50], ["rm 500 to usdt", "MYR", false, 500], ["how many pesos is 20 usdc", "PHP", true, 20], ["1 bnb in baht", "THB", true, 1], ["dollar rate today", "MYR", true, 1], ["usd to idr", "IDR", true, 1], ["1.5k usdt in rm", "MYR", true, 1500]] as const)("%s", (q, cur, out, amount) => expect(swapIn(q)).toEqual({ cur, out, amount }));
  it("leaves other questions alone", () => { for (const q of ["how do i cash out to ringgit", "swap 0.1 bnb to busd", "i have rm5000 what should i do", "zakat on rm60000", "should i buy bitcoin", "what is a stablecoin"]) expect(swapIn(q), q).toBeNull(); });
});
