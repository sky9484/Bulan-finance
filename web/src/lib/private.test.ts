import { describe, expect, it } from "vitest";
import { cleanSide, toPlain, toSealed } from "./sealed";
import { deployment } from "./deployment";
import { zamaMessage } from "./zama";

const a = (n: number) => `0x${String(n).repeat(40)}`;
describe("private side", () => {
  const good = { chainId: deployment.chainId, block: 5, money: a(1), funds: { "shariah-income": { units: a(2), buy: a(3), exit: a(4) } } };
  it("only counts contracts that are really filled in, on this network", () => {
    expect(cleanSide(good)?.funds["shariah-income"].buy).toBe(a(3));
    expect(cleanSide({ ...good, money: "0x" + "0".repeat(40) })).toBeNull();
    expect(cleanSide({ ...good, chainId: 56 })).toBeNull();
    expect(cleanSide(null)).toBeNull();
    expect(cleanSide({ ...good, funds: { "shariah-income": { units: a(2), buy: "", exit: a(4) }, nope: { units: a(2), buy: a(3), exit: a(4) } } })?.funds).toEqual({});
  });
  it("keeps the two sizes of coin straight", () => {
    expect(toPlain(1_000_000n)).toBe(10n ** 18n);
    expect(toSealed(1_234_567_890_123_456_789n)).toBe(1_234_567n);
  });
  it("explains Zama's errors in plain words", () => {
    expect(zamaMessage({ code: "SIGNING_REJECTED" })).toMatch(/declined/);
    expect(zamaMessage({ code: "NOT_ENTITLED" })).toMatch(/isn’t allowed/);
    expect(zamaMessage({ cause: { code: "RELAYER_REQUEST_FAILED" } })).toMatch(/isn’t answering/);
    expect(zamaMessage(new Error("x"))).toBeNull();
  });
});
