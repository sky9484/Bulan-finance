import { encodeFunctionData, zeroAddress } from "viem";
import { describe, expect, it } from "vitest";
import { scaleFor } from "@/components/RateChart";
import { coinsOf, neat, wholeOf } from "@/components/vaults/parts";
import { isCard, prepare } from "./actions";
import { lendTour } from "./explain";
import { doesWhat, isKnown, knowVaults, plainCall } from "./plainly";
import { dollarsOut } from "./spend";
import { WBNB } from "./swap";
import { bookFrom, cleanVaults, couldEarn, freeAbi, launchPlans, lendVaultAbi, PUBLISHED_VAULTS, sharesFor, VAULTS, vaultBy, vaultOpen, venusDays, venusNow, weekFrom, worthOf, wrapAbi } from "./vaults";

const at = (n: number) => `0x${String(n).repeat(40)}` as `0x${string}`, me = at(9);
const book = { USDC: at(1), BTC: at(2), BNB: at(3), SOL: at(4) };

describe("the list of vaults", () => {
  it("has five, one for each coin, and four of them lend on Venus", () => {
    expect(VAULTS.map((v) => v.id)).toEqual(["USDT", "USDC", "BTC", "BNB", "SOL"]);
    expect(launchPlans()).toHaveLength(4);
    expect(new Set(VAULTS.map((v) => v.coin.toLowerCase())).size).toBe(5);
    expect(new Set(VAULTS.map((v) => v.real.toLowerCase())).size).toBe(5);
    for (const v of VAULTS) expect(v.name.length).toBeLessThan(20);
  });
  it("finds a vault by its coin, however it's typed", () => { expect(vaultBy("usdc")?.name).toBe("USDC Vault"); expect(vaultBy("DOGE")).toBeUndefined(); expect(vaultBy(null)).toBeUndefined(); });
  it("keeps only real addresses for vaults it knows", () => {
    expect(cleanVaults({ USDC: at(1), BTC: "nope", DOGE: at(2), USDT: at(5) })).toEqual({ USDC: at(1) });
    for (const x of [null, 5, "a", undefined]) expect(cleanVaults(x)).toEqual({});
  });
  it("matches what the launcher made by market, whatever the order", () => {
    const made = [...VAULTS].reverse().filter((v) => v.market).map((v, i) => ({ vault: at(i + 1), market: v.market! }));
    expect(bookFrom(made)).toEqual({ SOL: at(1), BNB: at(2), BTC: at(3), USDC: at(4) });
    expect(bookFrom([{ vault: at(1), market: at(7) }])).toEqual({});
  });
});

describe("shares and what they're worth", () => {
  it("does the same sum as the contract", () => {
    expect(sharesFor(250n, 0n, 0n)).toBe(250_000_000n);
    expect(worthOf(250_000_000n, 250n, 250_000_000n)).toBe(250n);
    // Ten percent of interest later.
    expect(worthOf(250_000_000n, 275n, 250_000_000n)).toBe(274n);
  });
  it("shows a hair less as the round figure, and nothing else", () => {
    const usdc = vaultBy("USDC")!, bnb = vaultBy("BNB")!;
    expect(coinsOf(249_999_999n, usdc)).toBe("250.00"); expect(coinsOf(249_990_000n, usdc)).toBe("249.99"); expect(coinsOf(249_995_000n, usdc)).toBe("249.99"); expect(coinsOf(undefined, usdc)).toBe("—"); expect(coinsOf(0n, usdc)).toBe("0.00");
    expect(coinsOf(499_999_999_900_000_000n, bnb)).toBe("0.5000"); expect(neat(999_999_999_999_000_000n, 18, 4)).toBe("1.0000");
    expect(wholeOf(1_500_000n, 6)).toBe("1.5"); expect(wholeOf(100_000_000n, 6)).toBe("100"); expect(wholeOf(5n, 0)).toBe("5");
  });
});

describe("rates from Venus", () => {
  const row = (day: number, apy: unknown) => ({ blockTimestamp: String(1_766_707_200 + day * 86_400), supplyApy: apy });
  it("reads one figure a day, and drops a broken one", () => {
    const days = venusDays({ result: { data: [row(1, "3.1"), row(0, "3"), row(2, null), row(3, "x"), row(4, "-1"), row(5, "2.5")] } });
    expect(days.map((d) => d.apy)).toEqual([3, 3.1, 2.5]); expect(days[0].day).toBe("2025-12-26");
    for (const x of [null, {}, { result: {} }, { result: { data: "no" } }]) expect(venusDays(x)).toEqual([]);
  });
  it("needs at least four days for a week's average", () => {
    expect(weekFrom([1, 2, 3])).toBeNull();
    expect(weekFrom([9, 9, 1, 2, 3, 4, 5, 6, 7])).toMatchObject({ avg: 4, lo: 1, hi: 7 });
    expect(weekFrom([1, NaN, 2, 3, 4])?.days).toEqual([1, 2, 3, 4]);
  });
  it("finds today's rate for one market", () => {
    const list = { result: [{ address: VAULTS[1].real.toUpperCase().replace("0X", "0x"), supplyApy: "2.85" }, { address: at(3), supplyApy: null }] };
    expect(venusNow(list, VAULTS[1].real)).toBe(2.85); expect(venusNow(list, at(3))).toBeNull(); expect(venusNow(list, at(4))).toBeNull(); expect(venusNow(null, at(4))).toBeNull();
  });
  it("draws a scale that fits a big rate and a tiny one", () => {
    expect(scaleFor(3.4)).toEqual([4, 1]); expect(scaleFor(0.06)).toEqual([0.06, 0.02]); expect(scaleFor(0.04)).toEqual([0.04, 0.01]); expect(scaleFor(0)).toEqual([0.01, 0.01]); expect(scaleFor(35)[0]).toBeGreaterThanOrEqual(35);
  });
  it("estimates simply", () => { expect(couldEarn(1000, 3, 12)).toBe(30); expect(couldEarn(1000, 3, 1)).toBe(2.5); });
});

describe("what the window says before you sign", () => {
  const say = (to: `0x${string}`, functionName: string, args: unknown[], value?: bigint) => plainCall({ from: me, to, value, data: encodeFunctionData({ abi: functionName === "deposit" && !args.length || (functionName === "withdraw" && args.length === 1) ? wrapAbi : functionName === "faucet" ? freeAbi : lendVaultAbi, functionName, args } as never) });
  it("knows nothing about a vault until it's told", () => { expect(isKnown(at(1))).toBe(false); expect(vaultOpen("USDC")).toBe(!!PUBLISHED_VAULTS.USDC); expect(say(at(1), "deposit", [1n, me]).warn).toMatch(/isn’t on Bulan’s list/); });
  it("then reads each one in its own coin", () => {
    knowVaults(book);
    expect(say(at(1), "deposit", [250_000_000n, me])).toMatchObject({ action: "Put money in", place: "USDC Vault", lines: [["You put in", "250 USDC"]], warn: undefined });
    expect(say(at(2), "withdraw", [10n ** 15n, me, me])).toMatchObject({ place: "Bitcoin Vault", lines: [["You take out", "0.001 BTC"]], warn: undefined });
    expect(say(at(4), "redeem", [10n ** 24n, me, me]).lines).toEqual([["You give back", "1 vault shares"]]);
    expect(say(at(1), "deposit", [1n, at(8)]).warn).toMatch(/another wallet/);
  });
  it("explains wrapping BNB, and says it stays with you", () => {
    expect(say(WBNB, "deposit", [], 10n ** 18n)).toMatchObject({ action: "Wrap BNB", lines: [["You wrap", "1 test BNB"], ["You get", "As much wrapped BNB, in your wallet"]], warn: undefined });
    expect(say(WBNB, "withdraw", [10n ** 18n])).toMatchObject({ action: "Unwrap BNB", lines: [["You unwrap", "1 test BNB"], ["You get", "As much plain BNB, in your wallet"]] });
  });
  it("explains the free button of Solana's test coin", () => { const sol = VAULTS[4]; expect(say(sol.coin, "faucet", [10n * 10n ** 18n])).toMatchObject({ action: "Get free test coins", lines: [["Amount", "10 SOL"]], warn: undefined }); });
  it("still warns when the wrapped coin is asked to do something else", () => expect(plainCall({ from: me, to: WBNB, data: "0x12345678" }).warn).toBeTruthy());
  it("reads the raw step before any wallet opens", () => expect(doesWhat(me, { address: at(1), abi: lendVaultAbi, functionName: "deposit", args: [1_000_000n, me] })).toMatchObject({ known: true, lines: [["You put in", "1 USDC"]] }));
});

describe("the spending limit", () => {
  const price = (s: string) => ({ BTC: 50_000, BNB: 500, SOL: 200 })[s];
  const out = (address: `0x${string}`, functionName: string, args: unknown[], value?: bigint) => dollarsOut(me, { address, abi: functionName === "deposit" && !args.length ? wrapAbi : lendVaultAbi, functionName, args, value }, price);
  it("counts what goes into a vault at the price of its own coin", () => {
    expect(out(at(1), "deposit", [250_000_000n, me])).toBe(250); expect(out(at(2), "deposit", [10n ** 16n, me])).toBe(500); expect(out(at(3), "deposit", [10n ** 18n, me])).toBe(500);
    expect(out(at(1), "withdraw", [250_000_000n, me, me])).toBe(0);
  });
  it("doesn't count wrapping, because the BNB never leaves the wallet", () => expect(out(WBNB, "deposit", [], 10n ** 18n)).toBe(0));
  it("can't weigh a vault nobody told it about", () => expect(out(at(7), "deposit", [1n, me])).toBeNull());
});

describe("the assistant and the tour", () => {
  const go = (args: Record<string, unknown>) => prepare({ name: "vault", args } as never, { said: "", sealedOn: false });
  it("prepares any vault that's open, and keeps the coin's own decimals", () => {
    const c = go({ move: "in", coin: "usdc", amount: "12.3456789" });
    expect(isCard(c) && [c.title, c.fill, c.rows[0][1]]).toEqual(["Put money in the USDC Vault", { act: "in", coin: "USDC", amount: "12.345678" }, "12.345678 test USDC"]);
    const b = go({ move: "out", coin: "BTC", amount: "0.01" }); expect(isCard(b) && b.note).toMatch(/price of BTC/);
    const u = go({ move: "in", amount: "5" }); expect(isCard(u) && u.title).toBe("Put money in the Stablecoin Vault");
  });
  it("tells the same four stops for every coin", () => { const t = lendTour("SOL"); expect(t.map((s) => s.art)).toEqual(["put", "vault", "save", "out"]); expect(JSON.stringify(t)).not.toMatch(/—|undefined|USDT/); });
});
