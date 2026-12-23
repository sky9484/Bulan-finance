import { describe, expect, it } from "vitest";
import { ContractFunctionRevertedError, encodeErrorResult, parseAbi, UserRejectedRequestError } from "viem";
import { explain } from "./useTx";

const abi = parseAbi(["error Error(string)", "error StaleNav()", "error Odd()"]);
const revert = (errorName: "Error" | "StaleNav" | "Odd", args?: [string]) =>
  new ContractFunctionRevertedError({ abi, functionName: "mint", data: encodeErrorResult({ abi, errorName, args } as Parameters<typeof encodeErrorResult>[0]) });

describe("what we say when a transaction is refused", () => {
  it("gives the contract's own reason, not the word Error", () => {
    expect(explain(revert("Error", ["Pausable: paused"]))).toBe("BNB Chain refused this: Pausable: paused.");
    expect(explain(revert("Error", [""]))).toBe("BNB Chain refused this.");
  });
  it("says to press again when another tab already used the approval", () => {
    expect(explain(revert("Error", ["ERC20: transfer amount exceeds allowance"]))).toMatch(/a moment behind your wallet/);
  });
  it("keeps the plain words we already had", () => {
    expect(explain(revert("StaleNav"))).toMatch(/unit price is out of date/);
    expect(explain(revert("Odd"))).toBe("BNB Chain refused this: Odd.");
    expect(explain(new UserRejectedRequestError(new Error("no")))).toMatch(/You declined/);
  });
});
