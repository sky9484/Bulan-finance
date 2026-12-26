import { type Abi, type Address, encodeFunctionData, toFunctionSelector } from "viem";
import { describe, expect, it } from "vitest";
import built from "@/config/private-contracts.json";
import { whatOpened, whatOpens } from "@/components/private/PrivateVault";
import { prepare } from "./actions";
import { deployment } from "./deployment";
import { know } from "./know";
import { knowSide, plainCall } from "./plainly";
import { withVault } from "./private";
import { readers } from "./products";
import { hear } from "./quick";
import { cleanSide, noteSide, PRICE_ONE, type PrivateSide, sealedAbi, sharesAt, toPlain, toSealed, usdtAt, vaultDeskAbi, vaultSealed } from "./sealed";
import { dollarsOut } from "./spend";
import { booksOf } from "./useSealed";
import type { VaultBatch } from "./useVaultDesk";
import { orderNews, NOTHING_SEEN, type OrderNow } from "./watch";

const a = (n: number) => `0x${String(n).repeat(40)}` as Address, me = a(9);
const side = cleanSide({ chainId: deployment.chainId, block: 5, money: a(1), funds: {}, vault: { shares: a(2), desk: a(3) } })!;

describe("the vault's private side", () => {
  it("needs both of its contracts, and everything else works without them", () => {
    expect(side.vault).toEqual({ shares: a(2), desk: a(3) });
    for (const vault of [{ shares: a(2) }, { shares: a(2), desk: `0x${"0".repeat(40)}` }, null, "x"]) { const s = cleanSide({ ...side, vault }); expect(s).not.toBeNull(); expect(s!.vault).toBeUndefined(); }
  });
  it("only takes a draft that was made for this vault and this sealed USDT", () => {
    const { vault: _, ...bare } = side, draft = { shares: a(2), desk: a(3), vault: deployment.vault, money: a(1) };
    expect(withVault(bare, draft)?.vault).toEqual({ shares: a(2), desk: a(3) });
    expect(withVault(bare, { ...draft, vault: a(7) })).toBe(bare);
    expect(withVault(bare, { ...draft, money: a(7) })).toBe(bare);
    expect(withVault(bare, { ...draft, desk: "nope" })?.vault).toBeUndefined();
    expect(withVault(bare, null)).toBe(bare); expect(withVault(null, draft)).toBeNull();
    // Addresses in the code win over anything saved in this browser.
    expect(withVault(side, { ...draft, desk: a(8) })).toBe(side);
  });
  it("asks the published contract only for things it has", () => {
    const code = built.PrivateVaultLaunch.bytecode, has = (abi: Abi) => abi.filter((x) => x.type === "function").filter((f) => !code.includes(toFunctionSelector(f).slice(2))).map((f) => f.name);
    expect(has(vaultDeskAbi as Abi)).toEqual([]);
    expect(has(sealedAbi as Abi)).toEqual([]);
    expect(built.PrivateVaultLaunch.abi.filter((x) => x.type === "function").map((x) => (x as { name: string }).name).sort()).toEqual(["desk", "shares"]);
  });
  it("counts shares the way the contract does, rounded down", () => {
    const price = 1_023_456_700_000n;
    expect(sharesAt(100_000_000n, price)).toBe(97_708_090n); expect(usdtAt(97_708_090n, price)).toBe(99_999_999n);
    expect(sharesAt(5n, PRICE_ONE)).toBe(5n); expect(sharesAt(5n, 0n)).toBe(0n);
    // A plain share has twenty-four decimals, and USDT and units eighteen. All of them seal to six.
    expect(toPlain(1_000_000n, 24)).toBe(10n ** 24n); expect(toSealed(10n ** 24n, 24)).toBe(1_000_000n);
  });
  it("sits between USDT and the funds, and only its holder can read it", () => {
    const books = booksOf({ ...side, funds: { "money-market": { units: a(4), buy: a(5), exit: a(6) } } } as PrivateSide);
    expect(books.map((b) => [b.id, b.unit, b.places])).toEqual([["usdt", "USDT", 18], ["vault", "shares", 24], ["money-market", "units", 18]]);
    expect(books[1]).toMatchObject({ token: a(2), plain: deployment.vault });
    expect([readers("usdt"), readers("vault")]).toEqual(["Only you can read this", "Only you can read this"]); expect(readers("money-market")).toMatch(/manager/);
  });
  it("says what a batch gave away, and nothing more", () => {
    const b = { goingIn: 2, goingOut: 1, wallets: 3, movedIn: 484_000_000n, movedOut: 0n } as VaultBatch;
    expect(whatOpens(b)).toBe("difference"); expect(whatOpened(b)).toBe("Only the difference opened: 484.00 USDT went in, from 3 wallets.");
    expect(whatOpened({ ...b, movedIn: 0n, movedOut: 12_500_000n })).toBe("Only the difference opened: 12.50 shares came out, from 3 wallets.");
    expect(whatOpened({ ...b, goingOut: 0 })).toBe("Only the total opened: 484.00 USDT went in, from 3 wallets."); expect(whatOpened(b, "USDC")).toBe("Only the difference opened: 484.00 USDC went in, from 3 wallets.");
  });
});

describe("the vault's private orders, before you sign", () => {
  knowSide(side);
  const desk = side.vault!.desk, shares = side.vault!.shares, zero = `0x${"00".repeat(32)}` as const;
  const say = (to: Address, abi: Abi, functionName: string, args: readonly unknown[] = []) => plainCall({ from: me, to, data: encodeFunctionData({ abi, functionName, args }) });
  const order = (from: Address, to: Address) => say(from, sealedAbi as Abi, "confidentialTransferAndCall", [to, zero, "0x", "0x"]);
  it("names both contracts, and never shows an amount it can't read", () => {
    expect(order(side.money, desk)).toMatchObject({ action: "Send a sealed order", place: "Sealed USDT", lines: [["To", "Stablecoin Vault private orders"], ["Amount", expect.stringMatching(/Nobody can read it/)]], warn: undefined });
    expect(order(shares, desk).place).toBe("Sealed Stablecoin Vault shares");
    expect(order(shares, a(7)).warn).toMatch(/isn’t on Bulan’s list/);
  });
  it("puts each step in plain words", () => {
    const d = (fn: string, args?: readonly unknown[]) => { const { action, place, warn, lines } = say(desk, vaultDeskAbi as Abi, fn, args); expect([place, warn]).toEqual(["Stablecoin Vault private orders", undefined]); return [action, ...lines.flat()]; };
    expect(d("close")).toEqual(["Close the batch"]); expect(d("takeBack")).toEqual(["Take an order back"]);
    expect(d("claim", [4n, me])[0]).toBe("Collect your part");
    expect(d("finish", [4n, 484_000_000n, "0x", 0n, "0x"])).toEqual(["Open one figure for the batch", "Batch", "4", "What opened", "484 USDT more going in"]);
    expect(d("finish", [4n, 0n, "0x", 12_500_000n, "0x"]).at(-1)).toBe("12.5 vault shares more coming out");
    expect(d("finish", [4n, 0n, "0x", 0n, "0x"]).at(-1)).toMatch(/Everyone takes their own back/);
  });
  it("reads a plain share at its full twenty-four decimals when it's sealed", () => {
    expect(say(shares, sealedAbi as Abi, "wrap", [me, 250n * 10n ** 24n]).lines[0]).toEqual(["You seal", "250 vault shares"]);
    expect(say(side.money, sealedAbi as Abi, "wrap", [me, 250n * 10n ** 18n]).lines[0]).toEqual(["You seal", "250 USDT"]);
  });
  it("knows these steps take nothing out of a wallet, and that a sealed amount can't be weighed", () => {
    const out = (address: Address, abi: Abi, functionName: string, args: readonly unknown[] = []) => dollarsOut(me, { address, abi, functionName, args }, () => 1);
    for (const [fn, args] of [["close", []], ["takeBack", []], ["claim", [1n, me]], ["finish", [1n, 5n, "0x", 0n, "0x"]]] as const) expect(out(desk, vaultDeskAbi as Abi, fn, args)).toBe(0);
    expect(out(side.money, sealedAbi as Abi, "confidentialTransferAndCall", [desk, zero, "0x", "0x"])).toBeNull();
  });
});

describe("hearing about a private vault order", () => {
  const o = (state: OrderNow["state"], more: Partial<OrderNow> = {}): OrderNow => ({ id: "vault-3", fund: "vault", name: "Stablecoin Vault", way: "buy", state, ...more }), one = (x: OrderNow) => orderNews(NOTHING_SEEN, [x]).news[0];
  it("leads to the vault, whichever way it went", () => {
    expect(one(o("close"))).toMatchObject({ text: "Enough wallets are in. Your private Stablecoin Vault order can be closed now.", href: "/app/vault?private" });
    expect(one(o("collect"))).toMatchObject({ text: "Your batch is finished. Your Stablecoin Vault shares are ready to collect.", go: "Collect" });
    expect(one(o("collect", { way: "out" }))).toMatchObject({ text: "Your batch is finished. Your USDT is ready to collect.", href: "/app/vault?private&do=out" });
    expect(one(o("collect", { both: true })).text).toBe("Your batch is finished. Your shares and USDT are ready to collect.");
    expect(one(o("back"))).toMatchObject({ kind: "warn", go: "Take it back" });
  });
});

describe("asking the assistant to do it", () => {
  const card = (q: string, sealedOn = true) => { const h = hear(q); return h && "act" in h ? prepare(h.act, { said: q, sealedOn }) : h; };
  it("fills the private form in, both ways, and says the amount is sealed", () => {
    knowSide(side); expect(vaultSealed()).toBe(true);
    expect(card("put 100 in the vault in private")).toMatchObject({ title: "Put money in the vault in private", href: "/app/vault", fill: { act: "in", coin: "USDT", amount: "100", hidden: true }, rows: expect.arrayContaining([["You send", "100 sealed USDT"], ["Who can read it", "Only you"]]) });
    expect(card("take 50 out of the vault in private")).toMatchObject({ fill: { act: "out", amount: "50", hidden: true }, rows: expect.arrayContaining([["You give back", "50 sealed vault shares"]]) });
    for (const q of ["privately put 40 in the vault", "deposit 40 in the private vault", "masukkan 40 dalam peti secara sulit"]) expect(card(q)).toMatchObject({ fill: { act: "in", amount: "40", hidden: true } });
    expect(card("put money in the vault in private")).toMatchObject({ missing: "amount", ask: "How much sealed USDT should go in?" });
    expect(card("put 100 in the vault")).toMatchObject({ title: "Put money in the Stablecoin Vault", fill: { act: "in", amount: "100" } });
    expect(card("put 100 in the vault")).not.toMatchObject({ fill: { hidden: true } });
  });
  it("doesn't pretend another vault can, or that it's open before it is", () => {
    expect(card("put 1 btc in the bitcoin vault in private")).toMatchObject({ problem: expect.stringMatching(/Only the Stablecoin Vault/) });
    noteSide(null); expect(vaultSealed()).toBe(false);
    for (const q of ["put 100 in the vault in private", "put money in the vault in private"]) expect(card(q)).toMatchObject({ problem: expect.stringMatching(/opens next/) });
    expect(know("what is the private vault")).toMatchObject({ id: "private-vault", text: expect.stringMatching(/^Not yet/) }); expect(know("who can see my money")!.text).toMatch(/a vault, savings/);
    knowSide(side);
    expect(know("what is the private vault")!.text).toMatch(/while nobody else reads your amount/); expect(know("who can see my money")!.text).toMatch(/Nobody but you can read your sealed vault shares/);
    expect(know("what are the risks of the private vault")!.text).toMatch(/somebody who controls the other two can work out yours/);
  });
  it("seals, sends, proves and shows vault shares, and never takes USDT in their place", () => {
    knowSide(side); const who = `0x${"a".repeat(40)}`, shares = "Stablecoin Vault shares";
    expect(card("unseal 30 vault shares")).toMatchObject({ title: `Unseal ${shares}`, href: "/app/sealed", fill: { act: "unseal", coin: "vault", amount: "30" } });
    expect(card("seal 20 of my vault shares")).toMatchObject({ title: `Seal ${shares}`, fill: { act: "seal", coin: "vault", amount: "20" } });
    for (const q of [`send 5 sealed vault shares to ${who}`, `send 5 vault shares to ${who}`]) expect(card(q), q).toMatchObject({ title: `Send sealed ${shares}`, fill: { act: "send", coin: "vault", amount: "5", who } });
    expect(card(`prove i hold 100 in the vault to ${who}`)).toMatchObject({ fill: { coin: "vault", amount: "100", who }, rows: expect.arrayContaining([["Counted from", `Your sealed ${shares}`]]) });
    // Nobody gets access from a chat. It only leads to the page where an auditor's question is answered.
    expect(card(`let ${who} read my vault shares for a week`)).toMatchObject({ href: "/app/access", yes: "Open it" }); expect(card(`let ${who} read my vault shares for a week`)).not.toHaveProperty("fill");
    expect(card("seal 100 in the vault")).toMatchObject({ title: "Put money in the vault in private", fill: { act: "in", amount: "100", hidden: true } });
    for (const q of ["seal 100 usdt", "unseal 30", "unseal 30 usdt"]) expect(card(q), q).toMatchObject({ fill: { coin: "usdt" } });
    noteSide(null);
    expect(card("unseal 30 vault shares")).toMatchObject({ problem: expect.stringMatching(/opens next/) }); expect(card("seal 100 in the vault")).toMatchObject({ problem: expect.stringMatching(/opens next/) });
    expect(card(`send 5 vault shares to ${who}`)).toMatchObject({ problem: expect.stringMatching(/Take the money out of the vault first/) });
    knowSide(side);
  });
  it("never promises that a closed batch comes back while Zama is down", () => expect(know("what if zama goes down")!.text).toMatch(/A batch that has already closed would wait/));
});
