import { type Abi, type Address, BaseError, ContractFunctionRevertedError, encodeErrorResult, encodeFunctionData, getAddress, getContractAddress, toFunctionSelector, zeroAddress } from "viem";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import built from "@/config/private-contracts.json";
import { auditAbi, type Auditor, shareCall } from "./audit";
import { deployment } from "./deployment";
import { familyAbi } from "./family";
import { choiceData, GOES, moonAbi, settleAndPay } from "./moon";
import { DRAWERS, drawerAbi, papersAbi } from "./papers";
import { knowAuditors, knowCheckers, knowDrawers, knowSide, plainCall } from "./plainly";
import { bookArgs, madeVaults, MOON_FUNDS, moonArgs, secondArgs } from "./publishing";
import { cleanSide, noteSide, PUBLISHED, sealedAbi } from "./sealed";
import { dollarsOut } from "./spend";
import { explain } from "./useTx";
import { launchPlans, VAULTS } from "./vaults";

const a = (n: number) => getAddress(`0x${n.toString(16).padStart(2, "0").repeat(20)}`), me = a(9), friend = a(0xb2), zero = `0x${"00".repeat(32)}` as const;
const side = cleanSide({ chainId: deployment.chainId, block: 5, money: a(0x11), funds: Object.fromEntries(deployment.funds.map((f, i) => [f.key, { units: a(0x41 + i * 3), buy: a(0x42 + i * 3), exit: a(0x43 + i * 3) }])), vault: { shares: a(0x12), desk: a(0x13) }, book: a(0x31), papers: a(0x32), moon: a(0x33), family: a(0x34) })!, drawers = DRAWERS.map((_, i) => a(0xd1 + i));
beforeAll(() => { knowSide(side); noteSide(side); knowDrawers(drawers); knowAuditors([]); });
afterAll(() => { knowSide(PUBLISHED); noteSide(PUBLISHED); knowCheckers([]); });
const say = (address: Address, abi: Abi, functionName: string, args: readonly unknown[] = []) => plainCall({ from: me, to: address, value: 0n, data: encodeFunctionData({ abi, functionName, args }) });
const moon = (f: string, args: readonly unknown[] = []) => say(side.moon!, moonAbi as Abi, f, args), family = (f: string, args: readonly unknown[] = []) => say(side.family!, familyAbi as Abi, f, args), papers = (f: string, args: readonly unknown[] = []) => say(side.papers!, papersAbi as Abi, f, args);

describe("full-moon savings in the window you check", () => {
  it("says how much goes in, and where the interest goes", () => {
    expect(moon("putIn", [250n * 10n ** 18n, GOES.stay, zeroAddress])).toMatchObject({ action: "Put money in your full-moon savings", place: "Full-moon savings", lines: [["You put in", "250 USDT"], ["The interest", "Stays in, and earns too"]], warn: undefined });
    expect(moon("choose", [GOES.wallet, me])).toMatchObject({ warn: undefined, lines: [["The interest", "Goes to your own wallet, as sealed USDT"]] });
    expect(moon("choose", [GOES.fund, me]).lines[0][1]).toBe("Buys units of a fund");
  });
  it("warns when interest goes to somebody else, whichever way it's asked", () => {
    for (const x of [moon("choose", [GOES.wallet, friend]), moon("putIn", [1n, GOES.wallet, friend]), say(side.vault!.shares, sealedAbi as Abi, "confidentialTransferAndCall", [side.moon!, zero, "0x", choiceData(GOES.wallet, friend)])]) { expect(x.lines.flat()).toContain(friend); expect(x.warn).toMatch(/another wallet/); expect(x.lines.flat()).toContain("Goes to another wallet, as sealed USDT"); }
    expect(say(side.vault!.shares, sealedAbi as Abi, "confidentialTransferAndCall", [side.moon!, zero, "0x", choiceData(GOES.stay, zeroAddress)])).toMatchObject({ action: "Move sealed shares into your full-moon savings", warn: undefined });
    // Something behind the order that isn't a choice at all.
    expect(say(side.vault!.shares, sealedAbi as Abi, "confidentialTransferAndCall", [side.moon!, zero, "0x", "0x1234"]).warn).toMatch(/Decline/);
  });
  it("puts a payday in one sentence, and takes nothing out of the wallet for it", () => {
    const c = settleAndPay(side.moon!, 3, 2, 55_000_000n, "0xabcd", [me, friend]) as unknown as { address: Address; abi: Abi; functionName: string; args: readonly unknown[] };
    const said = say(c.address, c.abi, c.functionName, c.args); expect(said).toMatchObject({ action: "Open one total and pay it out", warn: undefined }); expect(said.lines[1]).toEqual(["What opened", "55 vault shares in all"]); expect(said.lines[2][0]).toBe("Who gets paid (2)"); expect(dollarsOut(me, c, () => 1)).toBe(0);
    // Slip anything else in, and it's a warning instead.
    const odd = { ...c, args: [[...(c.args[0] as object[]), { target: side.family!, allowFailure: false, callData: "0x12345678" }]] }; expect(say(odd.address, odd.abi, odd.functionName, odd.args).warn).toMatch(/Decline/);
  });
  it("counts only plain USDT against a daily limit", () => {
    const out = (address: Address, abi: Abi, functionName: string, args: readonly unknown[]) => dollarsOut(me, { address, abi, functionName, args }, () => 1);
    expect(out(side.moon!, moonAbi as Abi, "putIn", [250n * 10n ** 18n, 0, zeroAddress])).toBe(250); for (const [f, args] of [["choose", [0, zeroAddress]], ["leave", []], ["count", [[me]]], ["close", []], ["pay", [1, [me]]], ["sendFees", [0]]] as const) expect(out(side.moon!, moonAbi as Abi, f, args), f).toBe(0);
    expect(out(side.family!, familyAbi as Abi, "here", [])).toBe(0); expect(out(side.papers!, papersAbi as Abi, "empty", [])).toBe(0);
  });
});

describe("the family book in the window you check", () => {
  it("shows the parts, the wait and the last place, and never a name", () => {
    const x = family("name", [[zero, zero], [6_000, 4_000], 12, true, friend, 6]); expect(x).toMatchObject({ action: "Name your family", place: "Family book", warn: undefined }); expect(x.lines).toEqual([["People", "2"], ["Their parts", "60%, 40%"], ["After", "12 quiet moons, and then some notice"], ["Interest for the bills", "Yes, after 3 quiet moons"], ["If nobody comes", `${friend}, after 6 quiet moons more`]]);
    expect(family("name", [[], [], 6, false, zeroAddress, 0])).toMatchObject({ action: "Take your family plan away" });
  });
  it("has words for every step", () => { for (const [f, args] of [["here", []], ["takeRest", []], ["accept", [friend, 0n]], ["lookAfter", [friend, 0n]], ["ask", [friend, 0n]], ["collect", [friend, 0n]], ["sendToLast", [friend]]] as const) { const x = family(f, args); expect(x.action, f).toMatch(/^[A-Z][a-z]/); expect(x.action).not.toBe(f); expect(x.lines.length, f).toBeGreaterThan(0); expect(x.warn).toBeUndefined(); } });
});

describe("sealed papers in the window you check", () => {
  it("lets the checker see papers, and never an amount", () => {
    knowCheckers([friend]); const c = (coins: Address[]) => { const x = shareCall(friend, coins, 1_800_000_000) as unknown as { address: Address; abi: Abi; functionName: string; args: readonly unknown[] }; return say(x.address, x.abi, x.functionName, x.args); };
    expect(c(drawers)).toMatchObject({ action: "Show your papers to the checker", warn: undefined }); expect(c(drawers).lines[1][1]).toBe(DRAWERS.map((d) => d.what).join(", "));
    expect(c([...drawers, side.money]).warn).toMatch(/isn’t an auditor Bulan accepted/); expect(c([side.money]).warn).toMatch(/isn’t an auditor/); knowCheckers([]); expect(c(drawers).warn).toMatch(/isn’t an auditor/);
  });
  it("has words for every step", () => { for (const [f, args] of [["put", [zero, zero, zero, zero, "0x", friend]], ["empty", []], ["look", [friend]], ["confirm", [friend, zero, 1_800_000_000]], ["turnDown", [friend]]] as const) { const x = papers(f, args); expect(x.place).toBe("Your sealed papers"); expect(x.action, f).not.toBe(f); expect(x.warn).toBeUndefined(); } });
});

describe("what gets published last", () => {
  it("has every function the app calls", () => {
    const missing = (code: string, abi: Abi) => abi.filter((x) => x.type === "function").filter((f) => !code.includes(toFunctionSelector(f).slice(2))).map((f) => f.name);
    expect(missing(built.MoonLaunch.bytecode, moonAbi as Abi)).toEqual([]); expect(missing(built.MoonLaunch.bytecode, familyAbi as Abi)).toEqual([]); expect(missing(built.AuditBook.bytecode, auditAbi as Abi)).toEqual([]); expect(missing(built.SecondLaunch.bytecode, papersAbi as Abi)).toEqual([]); expect(missing(built.SecondLaunch.bytecode, drawerAbi as Abi)).toEqual([]);
  });
  it("fits the contracts it's meant for", () => {
    const code = (x: { abi: unknown; bytecode: string }, args: readonly unknown[]) => { const need = (x.abi as { type: string; inputs: unknown[] }[]).find((i) => i.type === "constructor")!.inputs.length; expect(args).toHaveLength(need); };
    code(built.SecondLaunch, secondArgs(a(0x51), friend)); code(built.SecondLaunch, secondArgs(a(0x51))); const args = moonArgs(side, me, Date.parse("2026-12-27T04:00:00Z") / 1000); code(built.MoonLaunch, args);
    // No government bond yet: its licence isn't here.
    expect(args.at(-1)).toHaveLength(2); expect(MOON_FUNDS).not.toContain("govt-bond"); expect((args[2] as Address)).toBe(me);
  });
  it("gives a payday a day to go through, and carries over only the auditors who are accepted now", () => {
    expect(moonArgs(side, me, Date.parse("2026-12-27T04:00:00Z") / 1000)[4]).toEqual([3_600, 86_400, 2_551_443]);
    const one = (who: Address, accepted: boolean): Auditor => ({ who, accepted, name: "Demo auditor", country: "MY", licence: "", since: 1 }), args = bookArgs([one(friend, true), one(a(0xb3), false)]);
    expect(args.slice(2)).toEqual([[friend], ["0x4d59"], ["Demo auditor"]]); expect((built.AuditBook.abi as { type: string; inputs: unknown[] }[]).find((i) => i.type === "constructor")!.inputs).toHaveLength(args.length);
  });
  it("says every refusal in plain words", () => {
    for (const abi of [moonAbi, familyAbi, papersAbi] as Abi[]) for (const e of abi.filter((x) => x.type === "error") as unknown as { name: string; inputs: { type: string }[] }[]) {
      const data = encodeErrorResult({ abi, errorName: e.name, args: e.inputs.map((i) => (i.type === "address" ? me : i.type === "uint256" ? 1n : 1)) } as never), says = explain(new BaseError("no", { cause: new ContractFunctionRevertedError({ abi, functionName: "x", data }) }));
      expect(says, e.name).not.toMatch(/BNB Chain refused|something went wrong/i); expect(says).not.toContain(e.name);
    }
  });
});

describe("contracts that take the place of earlier ones", () => {
  const next = cleanSide({ ...side, moon: a(0x73), family: a(0x74), book: a(0x71), earlier: side.moon })!;
  it("remembers where people may still have savings, and has words for taking them out", () => {
    expect(next.earlier).toBe(side.moon); expect(cleanSide({ ...next, earlier: "0x12" })!.earlier).toBeUndefined(); knowSide(next); noteSide(next);
    expect(say(side.moon!, moonAbi as Abi, "leave")).toMatchObject({ action: "Take all your savings out", place: "Full-moon savings", warn: undefined }); knowSide(side); noteSide(side);
  });
  it("finds each new vault where the launch puts it", () => {
    const at = a(0x55), all = madeVaults(at); expect(Object.keys(all)).toEqual(launchPlans().map((p) => VAULTS.find((v) => v.market === p.market)!.id)); expect(new Set(Object.values(all)).size).toBe(4); expect(all[Object.keys(all)[0]]).toBe(getContractAddress({ from: at, nonce: 1n }));
  });
  it("warns before a part of a payday goes to another wallet", () => expect(moon("redirect", [3, friend])).toMatchObject({ action: "Send your part of a payday to another wallet", warn: expect.stringMatching(/can’t be taken back/) }));
});
