import { describe, expect, it } from "vitest";
import type { Address, Hex, PublicClient } from "viem";
import { deployment } from "./deployment";
import { type Due, interestDue, loadDue, payoutOf, stepsToPay } from "./payouts";

const E18 = 10n ** 18n, [sif, mmf, gbf] = deployment.funds, id = (n: number) => `0x${n.toString(16).padStart(64, "0")}` as Hex, who = (n: number) => `0x${n.toString(16).padStart(40, "0")}` as Address;
const due = (fund = sif, n = 1, pay: bigint | null = E18): Due => ({ fund, id: id(n), investor: who(n), units: E18, at: n, pay });
const said = (steps: ReturnType<typeof stepsToPay>) => steps.map((s) => (s.call as unknown as { functionName: string; address: string; args: unknown[] })).map((c) => [c.functionName, c.address, ...c.args]);

describe("paying withdrawals", () => {
  it("does the contract's sum, cut the same way", () => {
    expect(payoutOf(1000n * E18, (10_254n * E18) / 10_000n)).toBe((10_254n * E18) / 10n);
    expect(payoutOf(1n, (10_254n * E18) / 10_000n)).toBe(1n); expect(payoutOf(1n, E18 - 1n)).toBe(0n);
  });
  it("asks once per fund, for the exact sum, then pays person by person", () => {
    expect(said(stepsToPay([due(sif, 1, 3n), due(mmf, 2, 5n), due(sif, 3, 4n)], {}))).toEqual([
      ["approve", deployment.stable, sif.router, 7n], ["settleRedemption", sif.router, id(1)], ["settleRedemption", sif.router, id(3)],
      ["approve", deployment.stable, mmf.router, 5n], ["settleRedemption", mmf.router, id(2)],
    ]);
  });
  it("doesn't ask again for what's already allowed, and never pays by an old price", () => {
    expect(said(stepsToPay([due(sif, 1, 3n)], { [sif.key]: 3n }))).toEqual([["settleRedemption", sif.router, id(1)]]);
    expect(stepsToPay([due(sif, 1, null)], {})).toEqual([]);
  });
});

/** Answers each read the way the contracts would. `orders` waits in each fund, and `nav` is undefined when the price is too old. */
const chain = (orders: Record<string, { id: Hex; at: number; units: bigint }[]>, nav: Record<string, bigint | undefined>, old: string[] = []) => ({
  multicall: async ({ contracts, allowFailure = true }: { contracts: { address: string; functionName: string; args?: unknown[] }[]; allowFailure?: boolean }) => contracts.map((c) => {
    const f = deployment.funds.find((x) => [x.router, x.oracle].includes(c.address as Address)), list = orders[f?.key ?? ""] ?? [];
    const answer = c.functionName === "pendingRedemptions" ? (old.includes(f!.key) ? undefined : [list.slice(0, Number(c.args![1])).map((o) => o.id), BigInt(list.length)])
      : c.functionName === "trustee" ? who(9) : c.functionName === "latestNav" ? nav[f!.key] : c.functionName === "allowance" ? 2n : (() => { const o = list.find((x) => x.id === c.args![0])!; return [who(1), o.units, BigInt(o.at), 1]; })();
    if (!allowFailure) { if (answer === undefined) throw new Error("no answer"); return answer; }
    return answer === undefined ? { status: "failure", error: new Error("refused") } : { status: "success", result: answer };
  }),
}) as unknown as PublicClient;

describe("reading what waits", () => {
  const price = { [sif.key]: 2n * E18, [mmf.key]: E18, [gbf.key]: E18 };
  it("lists the oldest first, with what each one costs today", async () => {
    const d = (await loadDue(chain({ [sif.key]: [{ id: id(1), at: 50, units: 3n * E18 }], [gbf.key]: [{ id: id(2), at: 20, units: E18 }] }, price)))!;
    expect(d.due.map((x) => [x.fund.key, x.id, x.pay])).toEqual([[gbf.key, id(2), E18], [sif.key, id(1), 6n * E18]]);
    expect(d.trustees[mmf.key]).toBe(who(9)); expect(d.allowed[gbf.key]).toBe(2n); expect(d.more).toBe(0);
  });
  it("still lists a request when the price is too old, without a figure", async () => {
    const d = (await loadDue(chain({ [sif.key]: [{ id: id(1), at: 1, units: E18 }] }, { ...price, [sif.key]: undefined })))!;
    expect(d.due[0].pay).toBeNull();
  });
  it("says how many more there are when the list is long", async () => {
    const d = (await loadDue(chain({ [mmf.key]: Array.from({ length: 30 }, (_, i) => ({ id: id(i + 1), at: i, units: 1n })) }, price)))!;
    expect(d.due).toHaveLength(25); expect(d.more).toBe(5);
  });
  it("has nothing to show for a set that can't list them", async () => {
    expect(await loadDue(chain({}, price, deployment.funds.map((f) => f.key)))).toBeNull();
    expect((await loadDue(chain({ [mmf.key]: [{ id: id(1), at: 1, units: 1n }] }, price, [sif.key])))!.due).toHaveLength(1);
  });
});

describe("the vault's interest", () => {
  it("counts from the last note, at the rate noted then", () => {
    expect(interestDue(1000n * E18, 365n, 86_400)).toBe(E18 / 10n);
    expect(interestDue(0n, 365n, 86_400)).toBe(0n); expect(interestDue(1000n * E18, 0n, 86_400)).toBe(0n);
  });
  it("never pays for more than a month, or for time that hasn't passed", () => {
    expect(interestDue(1000n * E18, 365n, 400 * 86_400)).toBe(interestDue(1000n * E18, 365n, 31 * 86_400));
    expect(interestDue(1000n * E18, 365n, -5)).toBe(0n);
  });
});
