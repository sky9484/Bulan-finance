import { getAddress } from "viem";
import { describe, expect, it } from "vitest";
import helpers from "@/config/helpers.bscTestnet.json";
import { BOTH } from "./both";
import { deployment } from "./deployment";
import { helperLines } from "./helpers";
import { know } from "./know";
import { back, LOOP_AUTO, LOOP_HELPER } from "./loopKeep";
import { AUTO, HELPER, LATE, RUNS } from "./ranges";
import { PUBLISHED, VAULT_LIVE } from "./sealed";
import { CONTRACTS, NOT_YET, NOTED } from "./security";
import { ALL_OPEN, PUBLISHED_VAULTS } from "./vaults";

/** The app's words follow the address files. These hold before something is published, and after. */
describe("what's on testnet, and what the app says about it", () => {
  const next = () => know("what is next for bulan")!;
  it("never calls something next that's already out, and never leaves out what isn't", () => {
    expect(next().id).toBe("roadmap");
    expect(/more vaults/.test(next().text)).toBe(!ALL_OPEN);
    expect(/private side for the Stablecoin Vault/.test(next().text)).toBe(!VAULT_LIVE);
    expect(/a helper that moves/.test(next().text)).toBe(!(HELPER && LOOP_HELPER));
    expect(/sealed USDC/.test(next().text)).toBe(!PUBLISHED?.usdc);
    expect(/auditors who ask/.test(next().text)).toBe(!PUBLISHED?.book);
    for (const f of deployment.funds) expect(next().text.includes(f.name), f.name).toBe(!PUBLISHED?.funds[f.key]);
    expect(next().text).toMatch(/won’t promise a date/);
  });
  it("says auto-rebalance can be late for as long as nobody starts it day and night", () => {
    expect(LATE === "").toBe(RUNS);
    expect(AUTO.means(100).endsWith(`1% a move.${LATE}`)).toBe(true);
    expect(LOOP_AUTO.means("BTC", 20, back(2), 100).endsWith(`days.${LATE}`)).toBe(true);
    if (HELPER && !RUNS) { expect(know("does the range rebalance by itself")!.text).toContain(LATE.trim()); expect(know("does auto-rebalance look after my loop")!.text).toContain(LATE.trim()); expect(NOT_YET.map((x) => x[1]).join(" ")).toMatch(/auto-rebalance isn’t started day and night yet/); }
  });
  it("copies the helper lines whole, so nothing in the file gets lost", () => expect(JSON.parse(helperLines({ ranges: HELPER, loops: LOOP_HELPER, both: BOTH }))).toEqual(helpers));
  it("watches every contract people can put money through, once each", () => {
    const listed = CONTRACTS.map((c) => c[2]), out = [BOTH, HELPER, LOOP_HELPER, ...Object.values(PUBLISHED_VAULTS), PUBLISHED?.money, PUBLISHED?.vault?.desk, PUBLISHED?.vault?.shares, PUBLISHED?.usdc?.money, PUBLISHED?.usdc?.shares, PUBLISHED?.usdc?.desk, PUBLISHED?.book, PUBLISHED?.papers, PUBLISHED?.moon, PUBLISHED?.family, ...Object.values(PUBLISHED?.funds ?? {}).flatMap((f) => [f.units, f.buy, f.exit]), ...deployment.funds.flatMap((f) => [f.share, f.router, f.oracle])].filter((a): a is `0x${string}` => !!a);
    for (const a of out) { expect(listed.filter((x) => x === a), a).toHaveLength(1); expect(NOTED[a], a).toMatch(/^0x[0-9a-f]{64}$/); expect(getAddress(a.toLowerCase())).toBe(a); }
  });
});
