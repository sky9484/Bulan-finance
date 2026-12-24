import { describe, expect, it } from "vitest";
import { privateKeyToAccount, generatePrivateKey } from "viem/accounts";
import { deployment } from "./deployment";
import { checkTo, isContract, mostOf, SENDABLE, SENDABLES } from "./sendOut";
import { FEE_ROOM } from "./swap";

const friend = privateKeyToAccount(generatePrivateKey()).address, me = privateKeyToAccount(generatePrivateKey()).address;
const why = (t: string, own?: string) => { const r = checkTo(t, own); return r && "problem" in r ? r.problem : null; };

describe("sending money out", () => {
  it("takes a whole address, with spaces around it or in small letters", () => {
    expect(checkTo(friend, me)).toEqual({ to: friend });
    expect(checkTo(`  ${friend} `, me)).toEqual({ to: friend });
    expect(checkTo(friend.toLowerCase(), me)).toEqual({ to: friend.toLowerCase() });
    expect(checkTo("", me)).toBeNull();
  });
  it("refuses anything that isn't an address", () => {
    for (const bad of ["0x123", friend.slice(0, 41), `${friend}0`, "alice.eth", friend.replace("0x", "")]) expect(why(bad, me)).toMatch(/42 characters/);
  });
  it("notices one mistyped character", () => {
    const at = [...friend].findIndex((c, i) => i > 1 && /[a-f]/.test(c)), wrong = friend.slice(0, at) + (friend[at] === "a" ? "b" : "a") + friend.slice(at + 1);
    expect(why(wrong, me)).toMatch(/One character/);
  });
  it("refuses places the money couldn't come back from", () => {
    expect(why(`0x${"0".repeat(40)}`, me)).toMatch(/lost/);
    expect(why(`0x${"0".repeat(37)}001`, me)).toMatch(/lost/);
    expect(why(me, me)).toMatch(/your own/);
    expect(why(deployment.stable, me)).toMatch(/Test USDT.*stuck/);
    expect(why(deployment.vault, me)).toMatch(/Stablecoin Vault/);
  });
  it("tells a contract from a wallet that uses some code", () => {
    expect(isContract(undefined)).toBe(false);
    expect(isContract("0x")).toBe(false);
    expect(isContract(`0xef0100${"11".repeat(20)}`)).toBe(false);
    expect(isContract("0x6080604052")).toBe(true);
  });
  it("keeps a little test BNB for the fee, and only test BNB", () => {
    expect(mostOf("tBNB", FEE_ROOM)).toBe(0n);
    expect(mostOf("tBNB", FEE_ROOM + 5n)).toBe(5n);
    expect(mostOf("USDC", 5n)).toBe(5n);
    expect(SENDABLES).toEqual(["tBNB", "tUSDT", "USDC", "USDT"]);
    expect(new Set(SENDABLES.map((c) => SENDABLE[c].at)).size).toBe(4);
  });
});
