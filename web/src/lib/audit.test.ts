import { type Abi, type Address, BaseError, ContractFunctionRevertedError, encodeErrorResult, encodeFunctionData, getAddress, toFunctionSelector } from "viem";
import { afterEach, describe, expect, it } from "vitest";
import built from "@/config/private-contracts.json";
import { prepare } from "./actions";
import { auditAbi, type Auditor, countryName, COUNTRIES, daysOf, fromCode, goodLink, mayAccept, readApplied, REMARKS, toCode, readPage, shareCall, STANDS, STANDS_FOR_THEM, stopCall, WHY } from "./audit";
import { deployment } from "./deployment";
import { know } from "./know";
import { knowAuditors, knowSide, plainCall } from "./plainly";
import { type SecondDraft, withSecond } from "./private";
import { complete, hear } from "./quick";
import { ACL, aclAbi, auditsOn, cleanSide, noteSide, privateLink, privateVaults, sealedAbi, usdcSealed, vaultDeskAbi, vaultSealed } from "./sealed";
import { dollarsOut } from "./spend";
import { booksOf, readable as contracts } from "./useSealed";
import { explain } from "./useTx";
import { auditNews, cleanSeen, NOTHING_SEEN, type OrderNow, orderNews, type Seen } from "./watch";
import { covering } from "./zama";

const a = (n: number) => getAddress(`0x${n.toString(16).padStart(2, "0").repeat(20)}`), me = a(9), auditor = a(0xa1), stranger = a(0xb2);
const FUNDS = Object.fromEntries(deployment.funds.map((f, i) => [f.key, { units: a(0x41 + i * 3), buy: a(0x42 + i * 3), exit: a(0x43 + i * 3) }]));
const first = { chainId: deployment.chainId, block: 5, money: a(0x11), funds: FUNDS, vault: { shares: a(0x12), desk: a(0x13) } };
const FIRST = first;
const side = cleanSide({ ...first, usdc: { money: a(0x21), shares: a(0x22), desk: a(0x23) }, book: a(0x31), papers: a(0x32), moon: a(0x33), family: a(0x34) })!, one = (accepted = true): Auditor => ({ who: auditor, name: "Demo auditor", accepted, country: "MY", licence: "", since: 1 }), coins = [side.money, side.usdc!.money];
knowSide(side);
afterEach(() => { knowSide(side); knowAuditors([one()]); });
const say = (address: Address, abi: Abi, functionName: string, args: readonly unknown[] = [], value = 0n) => plainCall({ from: me, to: address, value, data: encodeFunctionData({ abi, functionName, args }) });
const sent = (call: unknown, value = 0n) => { const c = call as { address: Address; abi: Abi; functionName: string; args: readonly unknown[] }; return { plain: say(c.address, c.abi, c.functionName, c.args, value), takes: dollarsOut(me, value ? { ...c, value } : c, () => 1) }; };

describe("sharing with an auditor", () => {
  const until = 1_800_000_000;
  it("is one signature for everything they asked for, and the window names them, the coins and the end", () => {
    knowAuditors([one()]);
    const { plain, takes } = sent(shareCall(auditor, coins, until));
    expect(plain).toMatchObject({ action: "Share with an auditor", place: "Zama’s access list", warn: undefined, lines: [["Who may read", `Demo auditor, ${auditor}`], ["What", "Sealed USDT, Sealed USDC"], ["Until", "15 Jan 2027"], ["They can move", "Nothing"]] });
    expect(takes).toBe(0);
  });
  it("warns about anybody we didn't accept, or don't accept any more", () => {
    for (const list of [[], [one(false)]]) { knowAuditors(list); expect(sent(shareCall(auditor, coins, until)).plain.warn).toMatch(/isn’t an auditor Bulan accepted/); }
    knowAuditors([one()]);
    expect(sent(shareCall(stranger, coins, until)).plain.warn).toMatch(/isn’t an auditor Bulan accepted/);
    // The same goes for one coin at a time, which is how another site might ask.
    expect(say(ACL, aclAbi as Abi, "delegateForUserDecryption", [stranger, side.money, BigInt(until)]).warn).toMatch(/isn’t an auditor/);
    expect(say(ACL, aclAbi as Abi, "delegateForUserDecryption", [auditor, side.money, BigInt(until)]).warn).toBeUndefined();
  });
  it("warns when it isn't one of our contracts, and that covers the address that stands for all of them", () => {
    for (const odd of [stranger, "0xffffffffffffffffffffffffffffffffffffffff" as const]) expect(sent(shareCall(auditor, [side.money, odd], until)).plain.warn).toMatch(/isn’t on Bulan’s list/);
  });
  it("puts nothing into words that mixes people, dates or kinds of answer", () => {
    const one = (who: Address, end: number) => encodeFunctionData({ abi: aclAbi, functionName: "delegateForUserDecryption", args: [who, side.money, BigInt(end)] }), stop = encodeFunctionData({ abi: aclAbi, functionName: "revokeDelegationForUserDecryption", args: [auditor, side.money] });
    for (const datas of [[one(auditor, until), one(stranger, until)], [one(auditor, until), one(auditor, until + 5)], [one(auditor, until), stop], ["0x12345678"], []] as const) expect(say(ACL, aclAbi as Abi, "multicall", [datas])).toMatchObject({ action: "Several things at once", warn: expect.stringMatching(/Decline/) });
    expect(sent(shareCall(auditor, coins, until), 5n)).toMatchObject({ plain: { action: "Several things at once", warn: expect.stringMatching(/Decline/) }, takes: null });
  });
  it("can be stopped for everything at once", () => {
    const { plain, takes } = sent(stopCall(auditor, coins));
    expect(plain).toMatchObject({ action: "Stop someone reading amounts", warn: undefined, lines: [["Who stops reading", "Demo auditor"], ["What", "Sealed USDT, Sealed USDC"]] }); expect(takes).toBe(0);
  });
});

describe("the auditors' book", () => {
  const book = side.book!, b = (fn: string, args: readonly unknown[]) => { const { action, place, lines, warn } = say(book, auditAbi as Abi, fn, args); expect([place, warn]).toEqual(["Auditors’ book", undefined]); return [action, ...lines.flat()]; };
  it("asks the published contract only for things it has", () => {
    const code = built.SecondLaunch.bytecode, missing = (abi: Abi) => abi.filter((x) => x.type === "function").filter((f) => !code.includes(toFunctionSelector(f).slice(2))).map((f) => f.name);
    expect(missing(auditAbi as Abi)).toEqual([]); expect(missing(sealedAbi as Abi)).toEqual([]);
    expect(built.SecondLaunch.abi.filter((x) => x.type === "function").map((x) => (x as { name: string }).name).sort()).toEqual(["book", "coin", "papers"]);
  });
  it("puts each step in plain words, and none of them takes money", () => {
    expect(b("ask", [me, coins, 1, 604_800, 259_200])).toEqual(["Ask somebody to share", "Who you ask", me, "What", "Sealed USDT, Sealed USDC", "Why", "After an exploit", "You could read for", "1 week", "They have", "3 days to answer"]);
    expect(b("refuse", [4n])).toEqual(["Say no to an auditor", "Request", "Number 4", "What they can read", "Nothing"]);
    // The vault's desk has a "close" too, and it means something else there.
    expect(b("open", [4n])).toEqual(["Note that you’re looking", "Request", "Number 4", "What they see", "That you opened it, and when"]); expect(b("close", [4n])).toEqual(["Finish an audit", "Request", "Number 4"]); expect(say(side.vault!.desk, vaultDeskAbi as Abi, "close").action).toBe("Close the batch");
    expect(b("applyFor", [fromCode("UG"), "Some firm", "https://regulator.example/1"])).toEqual(["Apply to be an auditor", "Country", "Uganda", "Name", "Some firm", "Licence", "https://regulator.example/1", "Everyone can see", "All of this, and how it ends"]);
    expect(b("decide", [2n, true]).slice(0, 3)).toEqual(["Accept an auditor", "Application", "Number 2"]); expect(b("decide", [2n, false])[0]).toBe("Turn an application down"); expect(b("remark", [2n, 3])).toContain(REMARKS[3]); expect(b("takeBack", [2n])[0]).toBe("Take your application back");
    knowAuditors([one()]);
    expect(b("drop", [auditor])).toEqual(["Stop accepting an auditor", "Who", `Demo auditor, ${auditor}`, "What changes", "They can’t ask anybody any more"]);
    for (const [functionName, args] of [["ask", [me, coins, 1, 604_800, 259_200]], ["refuse", [4n]], ["open", [4n]], ["close", [4n]], ["applyFor", [fromCode("MY"), "x", "https://a.example"]], ["decide", [1n, true]], ["remark", [1n, 0]], ["takeBack", [1n]], ["drop", [auditor]]] as const) expect(dollarsOut(me, { address: book, abi: auditAbi as Abi, functionName, args }, () => 1), functionName).toBe(0);
  });
  it("has plain words for every way it, or Zama's list, can refuse", () => {
    const names = (abi: Abi) => abi.filter((x) => x.type === "error").map((x) => (x as { name: string }).name), ours = names(built.SecondLaunch.abi as Abi).concat(names(auditAbi as Abi), names(aclAbi as Abi));
    expect(names(auditAbi as Abi).length).toBe(8); expect(names(aclAbi as Abi).length).toBe(4);
    const refusal = (abi: Abi, errorName: string) => new ContractFunctionRevertedError({ abi, functionName: "x", data: encodeErrorResult({ abi, errorName, args: (abi.find((x) => x.type === "error" && x.name === errorName) as unknown as { inputs: { type: string }[] }).inputs.map((i) => (i.type === "address" ? me : 1n)) } as never) });
    for (const abi of [auditAbi, aclAbi] as Abi[]) for (const n of names(abi)) { const says = explain(new BaseError("no", { cause: refusal(abi, n) })); expect(says, n).not.toMatch(/BNB Chain refused|something went wrong/i); expect(says, n).not.toContain(n); }
    expect(ours).not.toContain("StillOpen");
  });
  it("reads a request the way the contract stores it", () => {
    const raw = { id: 7n, state: 1, until: 1_800_000_000n, request: { auditor, person: me, askedAt: 100, answerBy: 200, openedAt: 150, lasts: 86_400, why: 3, refused: false, closed: false, coins } };
    expect(readPage(raw)).toEqual({ id: 7n, state: "sharing", until: 1_800_000_000, auditor, person: me, askedAt: 100, answerBy: 200, openedAt: 150, lasts: 86_400, why: "Tax", coins });
    expect([0, 1, 2, 3, 4, 5].map((state) => readPage({ ...raw, state }).state)).toEqual(["waiting", "sharing", "ended", "refused", "silent", "closed"]);
    // A reason or a state we don't know never turns into one we do.
    expect(readPage({ ...raw, state: 9, request: { ...raw.request, why: 40 } })).toMatchObject({ state: "closed", why: "Another reason" });
    expect(WHY).toHaveLength(4); expect(Object.keys(STANDS)).toEqual(Object.keys(STANDS_FOR_THEM));
    expect([3_600, 86_400, 259_200, 604_800, 2_592_000].map(daysOf)).toEqual(["1 hour", "1 day", "3 days", "1 week", "1 month"]);
  });
});

describe("becoming an auditor", () => {
  const raw = { who: stranger, country: fromCode("UG"), stage: 0, at: 100, decideFrom: 700, name: "Some firm", licence: "https://regulator.example/1", remarks: [{ by: auditor, says: 2 }, { by: auditor, says: 77 }] };
  it("reads an application, and never invents an answer it doesn't know", () => {
    expect(readApplied(3n, raw)).toEqual({ id: 3, who: stranger, country: "UG", stage: "open", at: 100, decideFrom: 700, name: "Some firm", licence: raw.licence, remarks: [{ by: auditor, says: REMARKS[2] }, { by: auditor, says: "Something we don’t know" }] });
    expect([1, 2, 3, 9].map((stage) => readApplied(1n, { ...raw, stage }).stage)).toEqual(["accepted", "turned down", "taken back", "taken back"]);
  });
  it("waits for the country's own auditor, and not for anybody when there isn't one", () => {
    expect([mayAccept({ decideFrom: 700, remarks: [] }, 1, 699), mayAccept({ decideFrom: 700, remarks: [] }, 1, 700), mayAccept({ decideFrom: 700, remarks: [{ by: auditor, says: "" }] }, 1, 5), mayAccept({ decideFrom: 700, remarks: [] }, 0, 5)]).toEqual([false, true, true, true]);
  });
  it("knows every country by name, ours first, each once", () => {
    const all = COUNTRIES(); expect(all.slice(0, 5).map((c) => c[1])).toEqual(["Malaysia", "Indonesia", "Philippines", "Thailand", "Singapore"]); expect(new Set(all.map((c) => c[0])).size).toBe(all.length); expect(all.length).toBeGreaterThan(180); expect(all.every(([c, n]) => /^[A-Z]{2}$/.test(c) && n !== c)).toBe(true); expect(countryName("UG")).toBe("Uganda"); expect(toCode(fromCode("MY"))).toBe("MY");
  });
  it("only takes a licence link people can press safely", () => { expect(["https://www.sc.com.my/x", " https://a.example "].map(goodLink)).toEqual([true, true]); expect(["http://a.example", "javascript:alert(1)", "https://localhost", "sc.com.my", "", `https://a.example/${"x".repeat(160)}`].map(goodLink)).toEqual(Array(6).fill(false)); });
});

describe("the ping", () => {
  const T = 1_800_000_000_000, H = 3_600_000, ask = (waiting = true, answerBy = T + 72 * H, opened = false) => [{ id: "4", who: "Demo auditor", waiting, opened, answerBy }];
  const said = (looks: [ReturnType<typeof ask>, number][]) => { let seen: Seen = NOTHING_SEEN; return looks.flatMap(([now, at]) => { const x = auditNews(seen, now, T + at * H); seen = cleanSeen(JSON.parse(JSON.stringify(x.seen))); return x.news.map((n) => n.text); }); };
  it("comes once, and once more on the last day", () => {
    expect(said([[ask(), 0], [ask(), 1], [ask(), 47], [ask(), 50], [ask(), 60]])).toEqual(["Demo auditor asks to see some of your sealed amounts. You decide.", "Demo auditor is still waiting for your answer. Today is the last day."]);
    expect(auditNews(NOTHING_SEEN, ask(), T).news[0]).toMatchObject({ go: "Answer", href: "/app/access" });
  });
  it("says when they looked, once, because then you can stop it", () => {
    const looked = ask(false, T + 72 * H, true);
    expect(said([[ask(), 0], [ask(false), 1], [looked, 2], [looked, 3], [looked, 90]])).toEqual(["Demo auditor asks to see some of your sealed amounts. You decide.", "Demo auditor opened what you shared. If that was all, you can stop it now."]);
    expect(auditNews(NOTHING_SEEN, looked, T).news[0]).toMatchObject({ go: "Stop it", kind: "good", href: "/app/access" });
    // Stopping before they looked brings the question back on the page, but nobody is told the same thing twice.
    expect(said([[ask(), 0], [ask(false), 1], [ask(), 2], [ask(false), 3]])).toHaveLength(1); expect(said([[ask(), 0], [looked, 1], [ask(false), 2]])).toHaveLength(2);
    expect(auditNews({ ...NOTHING_SEEN, audits: { "3": "opened" } }, ask(), T).seen.audits).toEqual({ "4": "asked" });
  });
  it("says it once when the first look is already on the last day, and nothing after an answer or after the end", () => {
    expect(said([[ask(), 60], [ask(), 61]])).toEqual(["Demo auditor asks to see some of your sealed amounts. You decide."]);
    expect(said([[ask(), 0], [ask(false), 1], [ask(false), 60]])).toHaveLength(1); expect(said([[ask(false), 0], [ask(), 73]])).toEqual([]);
  });
});

describe("sealed USDC", () => {
  it("can come before its vault's private side, and never on its own without sealed USDT", () => {
    expect(cleanSide({ ...first, usdc: { money: a(0x21) } })?.usdc).toEqual({ money: a(0x21) });
    expect(cleanSide({ ...first, usdc: { money: a(0x21), shares: a(0x22) } })?.usdc).toEqual({ money: a(0x21) });
    for (const usdc of [{ shares: a(0x22), desk: a(0x23) }, null, "x"]) expect(cleanSide({ ...first, usdc })?.usdc).toBeUndefined();
    expect(cleanSide({ ...first, book: "nope" })?.book).toBeUndefined();
    noteSide(cleanSide({ ...first, usdc: { money: a(0x21) } })); expect([usdcSealed(), vaultSealed("USDC"), vaultSealed(), auditsOn()]).toEqual([true, false, true, false]);
  });
  it("takes a draft only when it was made beside this sealed USDT, and the code always wins", () => {
    const bare = cleanSide(first)!, draft: SecondDraft = { chainId: deployment.chainId, beside: first.money, usdc: a(0x21), book: a(0x31), shares: a(0x22), desk: a(0x23), papers: a(0x32), moon: a(0x33), family: a(0x34) };
    expect(withSecond(bare, draft)).toEqual(side); expect(withSecond(bare, { ...draft, shares: undefined, desk: undefined })).toMatchObject({ usdc: { money: a(0x21) }, book: a(0x31) });
    for (const bad of [{ ...draft, beside: a(7) }, { ...draft, chainId: 56 }, null, "x"]) expect(withSecond(bare, bad)).toBe(bare);
    expect(withSecond(null, draft)).toBeNull();
    expect(withSecond(side, { ...draft, usdc: a(0x77), book: a(0x78), shares: a(0x79), desk: a(0x7a), papers: a(0x7b), moon: a(0x7c), family: a(0x7d) })).toEqual(side);
    // Half of it in the code already: a draft may add the desk, but only to that same coin.
    const half = cleanSide({ ...first, usdc: { money: a(0x21) }, book: a(0x31) })!;
    expect(withSecond(half, draft)).toEqual(side); expect(withSecond(half, { ...draft, usdc: a(0x77) })).toEqual({ ...half, papers: a(0x32), moon: a(0x33), family: a(0x34) });
    // Full-moon savings and their family book only ever come as a pair.
    expect(cleanSide({ ...first, moon: a(0x33) })?.moon).toBeUndefined();
  });
  it("sits beside sealed USDT, each with its own vault", () => {
    expect(booksOf(side).map((x) => [x.id, x.unit, x.dollar, x.places]).slice(0, 5)).toEqual([["usdt", "USDT", "USDT", 18], ["usdc", "USDC", "USDC", 6], ["vault", "shares", "USDT", 24], ["usdc-vault", "shares", "USDC", 12], ["shariah-income", "units", "USDT", 18]]);
    expect(privateVaults(side).map((v) => [v.id, v.from, v.to])).toEqual([["USDT", "usdt", "vault"], ["USDC", "usdc", "usdc-vault"]]);
    expect([privateLink("USDT"), privateLink("USDT", true), privateLink("USDC"), privateLink("USDC", true)]).toEqual(["/app/vault?private", "/app/vault?private&do=out", "/app/vault?v=USDC&private", "/app/vault?v=USDC&private&do=out"]);
  });
  it("needs one signature for all its balances, and the desk on screen comes along", () => {
    const all = contracts(side), desk = side.usdc!.desk!;
    // Sixteen contracts in all, and one signature covers ten: the seven balances first, then full-moon savings, then the vaults' desks.
    expect(all).toHaveLength(16); expect(new Set(all).size).toBe(16); expect(all[7]).toBe(side.moon); expect(all.slice(0, 7)).toEqual(booksOf(side).map((x) => x.token));
    const got = covering(booksOf(side).map((x) => x.token), all); expect(got).toHaveLength(10); expect(got).toEqual(expect.arrayContaining([side.vault!.desk, desk]));
    const fund = FUNDS["govt-bond"].buy; expect(covering([fund], contracts(side, [fund]))).toHaveLength(10); expect(covering([fund], all)[0]).toBe(fund);
    // Asked for more than ten at once, it leaves nothing out: Zama's kit then asks twice.
    expect(covering(all, all)).toHaveLength(16); expect(covering([side.money, side.money.toUpperCase().replace("0X", "0x") as Address], [])).toEqual([side.money]);
  });
  it("is read in plain words, with six places and its own name", () => {
    const zero = `0x${"00".repeat(32)}` as const, desk = side.usdc!.desk!;
    expect(say(side.usdc!.money, sealedAbi as Abi, "wrap", [me, 250_000_000n])).toMatchObject({ place: "Sealed USDC", lines: [["You seal", "250 USDC"]] });
    expect(say(side.usdc!.shares!, sealedAbi as Abi, "wrap", [me, 250n * 10n ** 12n]).lines[0]).toEqual(["You seal", "250 vault shares"]);
    expect(say(side.usdc!.money, sealedAbi as Abi, "confidentialTransferAndCall", [desk, zero, "0x", "0x"])).toMatchObject({ lines: [["To", "USDC Vault private orders"], ["Amount", expect.stringMatching(/Nobody can read it/)]], warn: undefined });
    expect(say(desk, vaultDeskAbi as Abi, "finish", [4n, 484_000_000n, "0x", 0n, "0x"]).lines.at(-1)).toEqual(["What opened", "484 USDC more going in"]);
  });
  it("tells you about a USDC order in its own words", () => {
    const o = (more: Partial<OrderNow>): OrderNow => ({ id: "usdc-vault-1", fund: "vault", name: "USDC Vault", coin: "USDC", way: "out", state: "collect", ...more }), one = (x: OrderNow) => orderNews(NOTHING_SEEN, [x]).news[0];
    expect(one(o({}))).toMatchObject({ text: "Your batch is finished. Your USDC is ready to collect.", href: "/app/vault?v=USDC&private&do=out" });
    expect(one(o({ way: "buy", both: true }))).toMatchObject({ text: "Your batch is finished. Your shares and USDC are ready to collect.", href: "/app/vault?v=USDC&private" });
  });
});

describe("the coin somebody named", () => {
  const card = (q: string, h = hear(q)) => (h && "act" in h ? prepare(h.act, { said: q, sealedOn: true }) : h) as { problem?: string; title?: string; rows?: [string, string][] };
  it("is never quietly taken for another one", () => {
    const to = "0x1111111111111111111111111111111111111111";
    for (const [q, coin] of [["put 100 fdusd in the vault", "FDUSD"], ["put 1 eth in the vault", "ETH"], ["put 100 usdt in the usdc vault", "USDT"], ["put 100 usdg in the vault in private", "USDG"], ["seal 1 btc", "BTC"], ["seal 100 usd1", "USD1"], ["unseal 5 dai", "DAI"], ["lend 100 dai", "DAI"], ["save 100 busd", "BUSD"], ["swap 100 fdusd to usdt", "FDUSD"], ["swap usdt to eth", "ETH"], ["buy 100 usdc of the money market fund", "USDC"], ["buy RM 500 of the money market fund", "ringgit"], [`send 5 busd to ${to}`, "BUSD"], [`send 5 fdusd to ${to}`, "FDUSD"], ["prove i have 100 fdusd", "FDUSD"], ["loop 100 eth", "ETH"], ["loop 0.1 btc", "BTC"], ["put 200 usdc on both sides", "USDC"], ["deposit 100 myrc in the vault", "MYRC"], ["invest 100 gold", "gold"]]) expect(card(q).problem, q).toMatch(new RegExp(`^I can’t do that with ${coin}\\. .{12,}`));
    expect(card("seal 1 btc").problem).toMatch(/a small crowd hides nobody/); expect(card("put 100 usdt in the usdc vault").problem).toMatch(/The USDC Vault takes USDC\. \[Swap\]/);
  });
  it("still understands everything it did before", () => {
    for (const [q, title, first] of [["put 1 btc in the vault", "Put money in the Bitcoin Vault", "1 test BTC"], ["put 100 in the usdc vault", "Put money in the USDC Vault", "100 test USDC"], ["put 100 in the vault", "Put money in the Stablecoin Vault", "100 test USDT"], ["borrow 10 usdt against my btc", "Borrow against your savings", "10 USDT"], ["swap 0.1 bnb to busd", "Swap tBNB for BUSD", "0.1 tBNB"], ["loop 100 on btc", "Buy BTC with a loan", "100 USDC"], ["take 50 out of the bitcoin vault", "Take money out of the Bitcoin Vault", "50 test BTC"], ["buy 100 of the money market fund", "Buy Money Market Fund", "100 test USDT"], ["put 200 on both sides", "Put money on both sides", "200 test USDT"]]) { const c = card(q); expect([c.title, c.rows?.[0][1]], q).toEqual([title, first]); }
  });
  it("remembers it when we have to ask where the money goes", () => {
    const need = (q: string) => { const h = hear(q); if (!h || !("need" in h)) throw new Error(q); return h.need; };
    expect(card("the vault", complete(need("invest 100 usdc"), "where", "the vault")).title).toBe("Put money in the USDC Vault"); expect(card("savings", complete(need("invest 100 usdc"), "where", "savings")).rows?.[0][1]).toBe("100 USDC");
    expect(card("a fund", complete(need("invest 100 usdc"), "where", "a fund")).problem).toMatch(/with USDC\. The funds take test USDT/); expect(card("savings", complete(need("invest 2 btc"), "where", "savings")).problem).toMatch(/with BTC/); expect(card("the vault", complete(need("invest 100"), "where", "the vault")).title).toBe("Put money in the Stablecoin Vault");
    expect(card("50 fdusd", complete({ name: "vault", args: { move: "in" } }, "amount", "50 fdusd")).problem).toMatch(/FDUSD/);
  });
  it("gets a straight answer to the safety questions, before and after the book is there", () => {
    const first = (q: string) => know(q)?.text ?? "";
    for (const on of [false, true]) {
      if (!on) noteSide(cleanSide({ ...FIRST })); else knowSide(side);
      expect(first("is bulan a mixer")).toMatch(/^Bulan isn’t a mixer/); expect(first("can criminals use bulan")).toMatch(/^Bulan isn’t a mixer/); expect(first("what if there is an exploit")).toMatch(/Nobody outside has audited/); expect(first("can i bring sealed money from another app")).toMatch(/^Not while it’s sealed/);
      expect(/sealed USDC, a private side for the USDC Vault/.test(first("what is next for bulan"))).toBe(!on); expect(first("can my accountant see my wallet")).toMatch(/anyone can look up your wallet/); expect(first("can my accountant see my sealed wallet balance")).not.toMatch(/anyone can look up/);
      expect(first("can i seal usdg")).toMatch(on ? /^You can seal USDT, USDC/ : /^Today you can seal USDT.*USDC opens next/); expect(first("which stablecoins can i seal")).toMatch(/small crowd hides nobody/);
      expect(first("an auditor asked me, what do i do")).toMatch(on ? /press \*\*Share\*\*|Press \*\*Share\*\*/ : /^Nobody can ask you in Bulan yet/); expect(first("what happens if i say no to the auditor")).toMatch(/Nothing opens/); expect(first("stop my auditor reading my balance")).toMatch(/\*\*Stop\*\*/); expect(first("let my wife see my balance")).toMatch(/certificate/); expect(first("who can ask to see my amounts")).toMatch(on ? /^Only an auditor on our list/ : /^Nobody can yet/);
    }
  });
});

describe("asking the assistant about it", () => {
  const card = (q: string) => { const h = hear(q); return h && "act" in h ? prepare(h.act, { said: q, sealedOn: true }) : h; };
  it("seals the coin you named, never the other one", () => {
    knowSide(side);
    expect(card("seal 100 usdc")).toMatchObject({ title: "Seal USDC", fill: { act: "seal", coin: "usdc", amount: "100" } }); expect(card("seal 100 usdt")).toMatchObject({ fill: { coin: "usdt" } });
    expect(card("put 100 usdc in the vault in private")).toMatchObject({ title: "Put money in the USDC Vault in private", fill: { act: "in", coin: "USDC", amount: "100", hidden: true }, rows: expect.arrayContaining([["You send", "100 sealed USDC"]]) });
    expect(card("take 20 out of the usdc vault in private")).toMatchObject({ fill: { act: "out", coin: "USDC", hidden: true }, rows: expect.arrayContaining([["You get", "Sealed USDC, once your batch closes"]]) });
    expect(card("put 1 btc in the bitcoin vault in private")).toMatchObject({ problem: expect.stringMatching(/Only the Stablecoin Vault and the USDC Vault have/) });
  });
  it("says what's next while it isn't there yet", () => {
    noteSide(cleanSide(first));
    expect(card("seal 100 usdc")).toMatchObject({ problem: expect.stringMatching(/Sealed USDC opens next/) }); expect(card("put 100 usdc in the vault in private")).toMatchObject({ problem: expect.stringMatching(/USDC Vault opens next/) });
    expect(know("which vaults are private?")!.text).toMatch(/^Only the Stablecoin Vault/); expect(know("how do i give my auditor access")!.text).toMatch(/^Nobody can yet/);
  });
  it("explains who may ask once the book is there, and never gives access from a chat", () => {
    knowSide(side);
    expect(know("which vaults are private?")!.text).toMatch(/^Two of them/); expect(know("how do i give my auditor access")!.text).toMatch(/Only an auditor on our list/);
    const c = card(`let ${stranger} read my balance for a year`) as unknown as { href: string; rows: unknown }; expect(c).toMatchObject({ href: "/app/access" }); expect(c).not.toHaveProperty("fill"); expect(JSON.stringify(c)).not.toContain(stranger.slice(0, 6));
  });
});
