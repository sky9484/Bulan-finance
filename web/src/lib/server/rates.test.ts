import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let made = 0;
const row = (underlyingSymbol: string, supplyApy: string, borrowApy: string, o: object = {}) => ({ underlyingSymbol, address: `v${++made}`, underlyingAddress: `0x${String(made).padStart(40, "0")}`, underlyingDecimal: 18, supplyApy, borrowApy, collateralFactorMantissa: String(0.75e18), liquidityCents: "5000000000", tokenPriceCents: "100", isListed: true, isBorrowable: true, canBeCollateral: true, ...o });
const VENUS = { result: [row("BTCB", "0.1", "1", { tokenPriceCents: "9000000" }), row("USDT", "2.2", "4"), row("USDC", "2.8", "4.6")] };
const LISTA = { data: { list: [{ collateral: "slisBNB", loan: "BNB", lltv: "0.965", rate: "0.0012", liquidityUsd: "72100504", termType: 0 }] } };
const YIELDS = { data: [{ pool: "50bb5f69-85ea-4f70-81da-3661a1633fc4", apy: 0.77 }, { pool: "66985a81-9c51-46ca-9977-42b4fe7bc6d0", chain: "BSC", project: "venus-core-pool", symbol: "USDT", stablecoin: true, exposure: "single", tvlUsd: 9e8, apy: 2.2 }] };

/** What each service answers. "slow" never does within the test, "down" fails at once. */
type Say = "ok" | "slow" | "down";
const say = { venus: "ok" as Say, lista: "ok" as Say, llama: "ok" as Say, swaps: "ok" as Say };
const which = (u: string): [keyof typeof say, unknown] => (u.includes("find-swap") ? ["swaps", {}] : u.includes("llama") ? ["llama", YIELDS] : u.includes("lista") ? ["lista", LISTA] : u.includes("/pools") ? ["venus", { result: [] }] : ["venus", VENUS]);
let swapsAsked = 0;

beforeEach(() => {
  vi.resetModules();
  Object.assign(say, { venus: "ok", lista: "ok", llama: "ok", swaps: "ok" });
  swapsAsked = 0;
  vi.stubGlobal("fetch", (url: string) => {
    const [who, body] = which(url);
    if (who === "swaps") swapsAsked++;
    return say[who] === "slow" ? new Promise(() => {}) : say[who] === "down" ? Promise.reject(new Error("down")) : Promise.resolve(Response.json(body));
  });
});
afterEach(() => vi.unstubAllGlobals());
const load = async () => (await import("./rates")).multiplyPairs;

describe("the two answers of the Multiply page", () => {
  it("gives the rates first, without asking what any swap costs", async () => {
    const r = await (await load())(false);
    expect(r).toMatchObject({ status: "live", swaps: "asking", missing: [] });
    expect(new Set(r.pairs.map((p) => p.where))).toEqual(new Set(["Venus", "Lista"]));
    expect(swapsAsked).toBe(0);
  });
  it("then asks each swap once, and later first answers already have the costs", async () => {
    const pairs = await load(), all = await pairs(true), asked = swapsAsked;
    expect(all.swaps).toBe("done");
    expect(asked).toBe(4); // USDT and USDC into each other, and each into BTCB. This Venus list has no slisBNB, so it has no price to ask with.
    expect((await pairs(false)).swaps).toBe("done");
    expect(swapsAsked).toBe(asked);
  });
  it("shows the coins that move after a second when another list is slow, and calls nobody missing yet", async () => {
    say.llama = "slow";
    const r = await (await load())(false);
    expect(r).toMatchObject({ swaps: "asking", missing: [] });
    expect(r.pairs.length).toBeGreaterThan(0);
    expect(r.pairs.every((p) => p.kind === "moves")).toBe(true);
  });
  it("carries on without DefiLlama or Venus, and names the one that’s missing", async () => {
    say.llama = "down";
    const a = await (await load())(true);
    expect(a.missing).toEqual(["DefiLlama"]);
    expect(a.pairs.map((p) => p.save)).not.toContain("slisBNB"); // its own yield is unknown, so it isn't called zero
    vi.resetModules(); Object.assign(say, { llama: "ok", venus: "down" });
    const b = await (await load())(false);
    expect(b.missing).toEqual(["Venus"]);
    expect(b.pairs.map((p) => p.where)).toEqual(["Lista"]);
  });
  it("says so when nobody answers", async () => {
    Object.assign(say, { venus: "down", lista: "down", llama: "down" });
    await expect((await load())(false)).rejects.toThrow("no pairs");
  });
});
