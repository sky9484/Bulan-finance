import { decodeFunctionData, encodeErrorResult, erc20Abi, getAddress, toHex, type Address, type Hex } from "viem";
import { describe, expect, it } from "vitest";
import { mockUsdtAbi, registryAbi } from "./abi";
import { deployment } from "./deployment";
import { GUEST } from "./look";
import { deskAbi, PUBLISHED, sealedAbi } from "./sealed";
import { amountOf, BATCH_ONE, FREE, moves, plain, reasonOf } from "./tryout";
import { BSC_TESTNET_RPCS } from "./wagmi";

const money = PUBLISHED!.money, desk = PUBLISHED!.funds["money-market"].buy, handle = `0x${"ab".repeat(32)}` as Hex, proof = "0x0102" as Hex;

describe("trying a private order without a wallet", () => {
  it.each([["250", 250_000_000n], ["1,000.50", 1_000_500_000n], ["1", 1_000_000n], ["10000", 10_000_000_000n], ["2.123456", 2_123_456n]])("takes %s", (t, v) => expect(amountOf(t)).toBe(v));
  it.each(["", "0", "0.99", "10000.01", "-5", "1e3", "abc", "1.1234567", "1.2.3", "99999999"])("refuses %s", (t) => expect(amountOf(t)).toBeNull());

  const all = moves(desk, money, 2n, handle, proof);
  it("does the moves of a real order, in order, on our own contracts", () => {
    expect(all.map((c) => c.target)).toEqual([deployment.stable, deployment.stable, money, deployment.registry, money, desk, desk, desk]);
    expect(decodeFunctionData({ abi: mockUsdtAbi, data: all[0].callData }).functionName).toBe("faucet");
    expect(decodeFunctionData({ abi: erc20Abi, data: all[1].callData }).args).toEqual([money, FREE]);
    expect(decodeFunctionData({ abi: sealedAbi, data: all[2].callData })).toMatchObject({ functionName: "wrap", args: [getAddress(GUEST), FREE] });
    expect(decodeFunctionData({ abi: registryAbi, data: all[3].callData }).functionName).toBe("selfCertify");
    expect(decodeFunctionData({ abi: sealedAbi, data: all[4].callData })).toMatchObject({ functionName: "confidentialTransferAndCall", args: [desk, handle, proof, "0x"] });
  });
  it("only lets the last move fail, so a broken step can never look like a success", () => expect(all.map((c) => c.allowFailure)).toEqual([false, false, false, false, false, false, false, true]));
  it("never puts the amount someone typed into a call", () => {
    // Nothing in this file is given the amount: the calls only ever carry the sealed one. Check the bytes too.
    const typed = amountOf("7431.5")!, said = all.map((c) => c.callData.slice(2)).join("");
    for (const v of [typed, typed * 10n ** 12n]) expect(said).not.toContain(toHex(v).slice(2));
  });
  it("says why the desk wouldn’t close", () => {
    expect(reasonOf(encodeErrorResult({ abi: deskAbi, errorName: "TooFewOrders", args: [2n, 2, 3] }))).toBe("few");
    expect(reasonOf(encodeErrorResult({ abi: deskAbi, errorName: "StillOpen", args: [2n, 5] }))).toBe("time");
    expect(reasonOf("0x")).toBe("other");
  });
  it("lists four different orders and one total, and no wallet", () => {
    const every = [...BATCH_ONE.orders, BATCH_ONE.total];
    expect(new Set(every.flatMap((x) => [x.handle, x.tx])).size).toBe(10);
    // A sealed value ends with its chain (97 is 0x61), its kind (5 is a 64-bit number) and its version.
    for (const x of every) expect(x.handle).toMatch(/^0x[0-9a-f]{44}0{14}610500$/);
  });
  it("speaks plainly when a service fails", () => {
    expect(plain({ code: "RELAYER_REQUEST_FAILED" })).toMatch(/Zama’s test service/);
    expect(plain(new Error("HTTP request failed. Status: 500 URL: https://x"))).toBe("BNB testnet isn’t answering right now. Try again in a minute.");
  });
});
it("asks more than one server for the chain", () => expect(new Set(BSC_TESTNET_RPCS.map((u) => new URL(u).host.split(".").slice(-2).join("."))).size).toBeGreaterThan(2));
