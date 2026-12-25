import { describe, expect, it } from "vitest";
import { type Address, concat, decodeFunctionData, encodeAbiParameters, hashTypedData, type Hex, keccak256, recoverTypedDataAddress, toBytes } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { oracleAbi } from "./abi";
import { deployment } from "./deployment";
import { BUNDLER, bundlerAbi, bundles, PRICE_NAME, PRICE_NAMES, priceMessage, readPrice, showChange, showPrice, type Signed, submitCall, together } from "./prices";

const at = (x: string) => BigInt(Math.round(Number(x) * 1e4)) * 10n ** 14n, FIVE = 500;
const why = (r: ReturnType<typeof readPrice>) => ("why" in r ? r.why : "");

describe("a price someone typed", () => {
  it("reads it to the last figure and says how far it moved", () => {
    expect(readPrice("1.0254", at("1.0254"), FIVE)).toEqual({ value: 1_025_400_000_000_000_000n, change: 0 });
    expect(readPrice("1.0305", at("1.0254"), FIVE)).toMatchObject({ change: 0.4973 });
    expect(readPrice(" 0.98 ", at("0.9853"), FIVE)).toMatchObject({ value: at("0.98") });
    expect([0, 0.4973, -0.5].map(showChange)).toEqual(["Same as before", "+0.50%", "−0.50%"]);
  });
  it("stops at the same place the contract does: 5% is fine, a hair more isn’t", () => {
    expect(readPrice("1.05", at("1"), FIVE)).toMatchObject({ change: 5 }); expect(readPrice("0.95", at("1"), FIVE)).toMatchObject({ change: -5 });
    expect(why(readPrice("1.0501", at("1"), FIVE))).toMatch(/5% at most. The last one was 1.0000/); expect(why(readPrice("0.9499", at("1"), FIVE))).toMatch(/5% at most/);
  });
  it("refuses nothing, zero, words, a minus and too many figures", () => {
    for (const x of ["", "0", "0.0000", "abc", "-1", "1.2.3"]) expect(why(readPrice(x, at("1"), FIVE)), x).not.toBe("");
    expect(why(readPrice("1.00001", at("1"), FIVE))).toMatch(/4 figures/);
    expect(why(readPrice("1,0254", at("1.0254"), FIVE)), "a comma for the dot reads as ten thousand").toMatch(/5% at most/);
  });
  it("offers the price that’s there now without changing it", () => {
    for (const v of ["1.0254", "1.0004", "0.9853", "1234.5"]) expect(readPrice(showPrice(at(v)), at(v), FIVE)).toEqual({ value: at(v), change: 0 });
  });
  it("takes any first price, because there’s nothing to compare it with", () => expect(readPrice("2.5", undefined, FIVE)).toEqual({ value: at("2.5"), change: 0 }));
});

describe("signing a price", () => {
  const fund = deployment.funds[1], update = { nav: at("1.0004"), asOf: 1_798_000_000n, nonce: 6n }, me = privateKeyToAccount(generatePrivateKey());
  /** The same sum, the long way, from the words in NavOracle.sol. */
  const byHand = (oracle: Address, chainId: bigint, name = PRICE_NAME): Hex => {
    const word = (t: string) => keccak256(toBytes(t));
    const domain = keccak256(encodeAbiParameters([{ type: "bytes32" }, { type: "bytes32" }, { type: "bytes32" }, { type: "uint256" }, { type: "address" }], [word("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"), word(name), word("1"), chainId, oracle]));
    const body = keccak256(encodeAbiParameters([{ type: "bytes32" }, { type: "uint256" }, { type: "uint64" }, { type: "uint64" }], [word("NavUpdate(uint256 nav,uint64 asOf,uint64 nonce)"), update.nav, update.asOf, update.nonce]));
    return keccak256(concat(["0x1901", domain, body]));
  };
  it("makes the fingerprint the contract checks, under the name that contract was published with", () => {
    expect(PRICE_NAMES[0]).toBe("Bulan fund price");
    expect(hashTypedData(priceMessage(97, fund.oracle, update))).toBe(byHand(fund.oracle, 97n));
    for (const name of PRICE_NAMES) expect(hashTypedData(priceMessage(97, fund.oracle, update, name))).toBe(byHand(fund.oracle, 97n, name));
  });
  it("counts for one fund on one network only", async () => {
    const signature = await me.signTypedData(priceMessage(97, fund.oracle, update)), who = (chain: number, oracle: Address) => recoverTypedDataAddress({ ...priceMessage(chain, oracle, update), signature });
    expect(await who(97, fund.oracle)).toBe(me.address); expect(await who(56, fund.oracle)).not.toBe(me.address); expect(await who(97, deployment.funds[0].oracle)).not.toBe(me.address);
  });
  it("carries every price in one transaction, all or none", () => {
    const signed = deployment.funds.map((f, i): Signed => ({ oracle: f.oracle, update: { ...update, nonce: BigInt(i) }, signature: `0x${"11".repeat(65)}` })), call = together(signed);
    expect(call.address).toBe(BUNDLER); expect(call.abi).toBe(bundlerAbi);
    const [calls] = call.args; expect(calls.map((c) => [c.target, c.allowFailure])).toEqual(deployment.funds.map((f) => [f.oracle, false]));
    calls.forEach((c, i) => expect(decodeFunctionData({ abi: oracleAbi, data: c.callData })).toEqual({ functionName: "submit", args: [signed[i].update, signed[i].signature] }));
    expect(submitCall(signed[0]).address).toBe(deployment.funds[0].oracle);
  });
  it("goes one by one where there’s no carrier", () => expect([97, 56, 31337].map(bundles)).toEqual([true, true, false]));
});
