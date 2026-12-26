import { describe, expect, it } from "vitest";
import { hideWallets, isCard, looksSecret, prepare, readAmount, readFact, walletsIn, type Ctx } from "./actions";
import { BOTH, learnBoth } from "./both";
import { aboutMine, complete, hear, hearAll, smallTalk, splitIn } from "./quick";
import { SCREENS } from "./nav";
import { TOOL_NAMES, TOOLS } from "./server/tools";

const A = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8", ctx = (said = ""): Ctx => ({ said, sealedOn: true });
const got = (q: string) => { const h = hear(q); return h && "act" in h ? [h.act.name, h.act.args] : h; };

describe("small talk", () => {
  it("says hi back", () => {
    for (const q of ["hi", "Hi!", "hello bulan", "HEY", "good morning", "hiii"]) expect(smallTalk(q)).toMatch(/^Hi!/);
    expect(smallTalk("Assalamualaikum")).toMatch(/^Waalaikumsalam/);
    expect(smallTalk("selamat pagi")).toMatch(/^Hai!/);
    expect(smallTalk("apa khabar?")).toMatch(/^Khabar baik/);
    expect(smallTalk("kopivosian")).toMatch(/^Kopivosian/);
    expect(smallTalk("how are you?")).toContain("thanks for asking");
    expect(smallTalk("terima kasih")).toBe("Sama-sama.");
  });
  it("says what it can do, and that you approve", () => expect(smallTalk("what can you do?")).toContain("You approve every step"));
  it("leaves real questions alone", () => { for (const q of ["hi, what is a fixed rate?", "how do I borrow?", "is it good to save?", "thanks, now what is the vault?"]) expect(smallTalk(q)).toBeNull(); });
});

describe("requests in plain words", () => {
  it.each([
    ["put 200 in the vault", ["vault", { move: "in", amount: "200" }]],
    ["please take 50.5 out of the vault", ["vault", { move: "out", amount: "50.5" }]],
    ["Can you buy 1,000 of the money market fund?", ["buy_fund", { fund: "money-market", amount: "1000" }]],
    ["buy 1.5k government bonds privately", ["buy_fund", { fund: "govt-bond", amount: "1500", hidden: true }]],
    ["sell 20 units of the shariah fund", ["withdraw_fund", { fund: "shariah-income", units: "20" }]],
    ["save 500 usdc", ["lend_or_borrow", { move: "save", coin: "USDC", amount: "500" }]],
    ["borrow 50 USDT", ["lend_or_borrow", { move: "borrow", coin: "USDT", amount: "50" }]],
    ["pay back 20", ["lend_or_borrow", { move: "repay", coin: "USDT", amount: "20" }]],
    ["take 100 usdc out of my savings", ["lend_or_borrow", { move: "take_out", coin: "USDC", amount: "100" }]],
    ["swap 0.02 bnb to busd", ["swap", { from: "tBNB", to: "BUSD", amount: "0.02" }]],
    ["tukar 10 usdt ke usdc", ["swap", { from: "tUSDT", to: "USDC", amount: "10" }]],
    ["loop 100 at 2.5x", ["multiply", { amount: "100", times: 2.5 }]],
    ["multiply 50 usdc on bitcoin 2x", ["multiply", { amount: "50", coin: "BTC", times: 2 }]],
    ["loop 20 into sol", ["multiply", { amount: "20", coin: "SOL" }]],
    ["seal 300 usdt", ["sealed_money", { move: "seal", kind: "usdt", amount: "300" }]],
    ["send 25 sealed usdt to " + A, ["sealed_money", { move: "send", kind: "usdt", amount: "25", person: A }]],
    ["send 5 usdc to " + A, ["send_out", { coin: "USDC", amount: "5", person: A }]],
    ["please transfer 0.02 bnb to " + A, ["send_out", { coin: "tBNB", amount: "0.02", person: A }]],
    ["hantar 10 kepada " + A, ["send_out", { coin: "tUSDT", amount: "10", person: A }]],
    ["send 3 private usdt to " + A, ["sealed_money", { move: "send", kind: "usdt", amount: "3", person: A }]],
    ["save 2k usdc", ["lend_or_borrow", { move: "save", coin: "USDC", amount: "2000" }]],
    ["simpan 3 ribu usdc", ["lend_or_borrow", { move: "save", coin: "USDC", amount: "3000" }]],
    ["show me around", ["show_around", {}]],
    ["I'm new here", ["show_around", {}]],
    ["give me a tour", ["show_around", {}]],
    ["show me how pools work", ["show_around", { screen: "Pools" }]],
    ["show me where to swap", ["show_around", { screen: "Swap" }]],
    ["show me pools", ["open_screen", { screen: "Pools" }]],
    ["prove I hold 1000 to " + A, ["make_certificate", { kind: "usdt", at_least: "1000", person: A }]],
    ["let " + A + " read my balance for a week", ["give_access", {}]],
    ["dark mode", ["change_settings", { theme: "dark" }]],
    ["switch to light mode please", ["change_settings", { theme: "light" }]],
    ["hide my balances", ["change_settings", { cover_balances: true }]],
    ["open apple chart", ["open_stock", { ticker: "AAPL" }]],
    ["go to settings", ["open_screen", { screen: "Settings" }]],
    ["buka peti", ["open_screen", { screen: "Vaults" }]],
    ["remember that I prefer low risk", ["remember", { fact: "I prefer low risk" }]],
    ["nak simpan 200 usdt", ["lend_or_borrow", { move: "save", coin: "USDT", amount: "200" }]],
  ])("%s", (q, want) => expect(got(q)).toEqual(want));
  it("reads '10 kepada' and '5 ke' as ten and five, never as thousands", () => {
    expect(hear("tukar 5 ke usdc")).toMatchObject({ need: { args: { amount: "5" } } });
    expect(hear(`hantar 10 kepada ${A}`)).toMatchObject({ act: { args: { amount: "10" } } });
    expect(hear("save 10 k usdc")).toMatchObject({ act: { args: { amount: "10000" } } });
  });
  it("asks for what's missing, then fills it in", () => {
    const h = hear("put money in the vault")!;
    expect(h).toMatchObject({ ask: expect.stringContaining("How much") });
    if ("ask" in h) expect(complete(h.need, h.missing, "200 usdt")).toEqual({ act: { name: "vault", args: { move: "in", amount: "200" } } });
    const f = hear("invest 100 in a fund")!;
    if ("ask" in f) expect(complete(f.need, f.missing, "the money market one")).toEqual({ act: { name: "buy_fund", args: { amount: "100", fund: "money-market" } } });
    expect("ask" in f).toBe(true);
    const w = hear("swap a coin")!;
    if ("ask" in w) {
      expect(complete(w.need, w.missing, "0.1 bnb to busd")).toEqual({ act: { name: "swap", args: { from: "tBNB", to: "BUSD", amount: "0.1" } } });
      const next = complete(w.need, w.missing, "usdt to usdc")!;
      expect(next).toMatchObject({ ask: "How much tUSDT?", missing: "amount" });
      if ("ask" in next) expect(complete(next.need, next.missing, "25")).toMatchObject({ act: { args: { from: "tUSDT", to: "USDC", amount: "25" } } });
      expect(complete(w.need, w.missing, "what is a swap?")).toBeNull();
    }
    expect("ask" in w).toBe(true);
  });
  it("doesn't take a question for a request", () => { for (const q of ["what is borrowing?", "how does the vault work?", "should I buy the money market fund?", "is it safe to save usdc?", "why is the bond fund cheaper", "what does swap mean", "can I lose money?"]) expect(hear(q)).toBeNull(); });
});

describe("longer requests", () => {
  it("splits a plan into steps, in order", () => {
    const p = hearAll("put 200 in the vault, then swap 0.1 bnb to busd");
    expect(p && "acts" in p && p.acts.map((a) => a.name)).toEqual(["vault", "swap"]);
    expect(hearAll("seal 50 usdt then dark mode and then open activity")).toMatchObject({ acts: [{ name: "sealed_money" }, { name: "change_settings" }, { name: "open_screen" }] });
  });
  it("leaves longer sentences to the AI when there is one", () => {
    expect(hearAll("put 200 in the vault, then swap 0.1 bnb to busd", true)).toBeNull();
    expect(hearAll("put 200 in the vault but only if the rate is better than what saving pays", true)).toBeNull();
    expect(hearAll("dark mode", true)).toMatchObject({ acts: [{ name: "change_settings" }] });
  });
  it("knows when it's about their own money", () => {
    for (const q of ["what's my balance?", "how much do I have", "how much do i owe", "berapa baki saya", "show me my total"]) expect(aboutMine(q)).toBe(true);
    for (const q of ["how much does the vault pay", "what is a balance", "who holds my money?"]) expect(aboutMine(q)).toBe(false);
    for (const q of ["let my accountant read my balance", "share my balance with my wife", "stop my auditor reading my balance", "benarkan akauntan baca baki saya"]) expect(aboutMine(q), q).toBe(false);
  });
});

describe("cards", () => {
  it("prepares only what the checks allow", () => {
    const c = prepare({ name: "vault", args: { move: "in", amount: "0200.50" } }, ctx());
    expect(isCard(c) && c.fill).toEqual({ act: "in", coin: "USDT", amount: "200.5" });
    expect(isCard(c) && c.href).toBe("/app/vault");
    for (const amount of ["-5", "1e9", "0", "abc", "", null, "1.2.3", 1e21, "99999999999999"]) expect(isCard(prepare({ name: "vault", args: { move: "in", amount } }, ctx()))).toBe(false);
    for (const bad of [{ name: "drain", args: {} }, { name: "vault", args: { move: "sideways", amount: 5 } }, { name: "swap", args: { from: "tBNB", to: "tBNB", amount: 1 } }, { name: "open_screen", args: { screen: "https://evil.example" } }]) expect(isCard(prepare(bad, ctx()))).toBe(false);
  });
  it("never takes a wallet address the person didn't type", () => {
    const act = { name: "sealed_money", args: { move: "send", kind: "usdt", amount: "5", person: A } };
    expect(isCard(prepare(act, ctx("send five to my landlord")))).toBe(false);
    const ok = prepare(act, ctx(`send 5 to ${A.toLowerCase()}`));
    expect(isCard(ok) && ok.fill?.who?.toLowerCase()).toBe(A.toLowerCase());
  });
  it("shows the AI a number in place of every address, and reads it back", () => {
    const B = "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC", said = `send 5 to ${A}\nnow 3 to ${B} and 2 to ${A.toLowerCase()}`, typed = walletsIn(said);
    expect(typed).toEqual([A, B]);
    expect(hideWallets(said, typed)).toBe("send 5 to [wallet 1]\nnow 3 to [wallet 2] and 2 to [wallet 1]");
    expect(hideWallets(`to ${B}`)).toBe("to [a wallet address]");
    expect(hideWallets(`${B.slice(0, 30)} and 0x${"ab".repeat(32)}, 0x12`)).toBe("[a long code] and [a long code], 0x12");
    const send = (person: string) => prepare({ name: "sealed_money", args: { move: "send", kind: "usdt", amount: "3", person } }, ctx(said));
    for (const p of ["wallet 2", "[wallet 2]", "Wallet 2"]) { const c = send(p); expect(isCard(c) && c.fill?.who).toBe(B); }
    for (const p of ["wallet 3", "wallet 0", "0x000000000000000000000000000000000000dEaD", "my friend", ""]) expect(isCard(send(p))).toBe(false);
  });
  it("fills in a payment, but only to an address they typed, and says it can't be undone", () => {
    const pay = (args: Record<string, unknown>, said = `pay ${A}`) => prepare({ name: "send_out", args: { coin: "USDC", amount: "5.1234567", person: A, ...args } }, { said, sealedOn: false });
    expect(pay({})).toMatchObject({ href: "/app/money/send", fill: { coin: "USDC", amount: "5.123456", who: A }, note: expect.stringContaining("can’t be undone") });
    expect(pay({}, "pay my landlord")).toMatchObject({ problem: expect.stringContaining("full wallet address") });
    expect(pay({ amount: "" })).toMatchObject({ problem: expect.stringContaining("How much") });
    expect(pay({ coin: "DOGE" })).toMatchObject({ problem: expect.stringContaining("Which coin") });
  });
  it("offers the guide for one screen, or the whole tour", () => {
    const show = (screen?: string) => prepare({ name: "show_around", args: { screen } }, ctx());
    expect(show("Pools")).toMatchObject({ guide: "pools", title: "Show me Pools" });
    for (const s of [undefined, "Manager desk", "Nowhere"]) expect(show(s)).toMatchObject({ guide: "all" });
    for (const s of SCREENS.filter((x) => x.href !== "/app/manager")) expect(isCard(show(s.label)) && (show(s.label) as { guide?: string }).guide, s.label).not.toBe("all");
  });
  it("spots a secret phrase or a private key, and not a normal question", () => {
    for (const q of ["legal winner thank year wave sausage worth useful legal winner thank yellow", "1. legal 2. winner 3. thank 4. year 5. wave 6. sausage 7. worth 8. useful 9. legal 10. winner 11. thank 12. yellow", "my key is " + "ab".repeat(32), "0x" + "1f".repeat(32)]) expect(looksSecret(q)).toBe(true);
    for (const q of ["what does the vault pay and how can you show this money there", "put 200 in the vault", "is it safe to save usdc when the price can fall and nobody can say how much", `send 5 to ${A}`]) expect(looksSecret(q)).toBe(false);
  });
  it("says so when private amounts aren't published", () => expect(prepare({ name: "sealed_money", args: { move: "seal", kind: "usdt", amount: "5" } }, { said: "", sealedOn: false })).toMatchObject({ problem: expect.stringContaining("aren’t published") }));
  it("won't keep secrets", () => {
    for (const f of ["my password is hunter2", "seed phrase: apple river", "0x" + "ab".repeat(32), "my IC is 900101-12-5566", "card 4111 1111 1111 1111", "legal winner thank year wave sausage worth useful legal winner thank yellow", "x".repeat(201), ""]) expect(readFact(f)).toBeNull();
    expect(readFact("  I prefer   Shariah funds ")).toBe("I prefer Shariah funds");
  });
  it("cuts extra decimals and never rounds up", () => { expect(readAmount("1.99999999", 6)).toBe("1.999999"); expect(readAmount("1,234,567.10")).toBe("1234567.1"); expect(readAmount(0.5)).toBe("0.5"); });
  it("describes every tool with a strict shape", () => {
    for (const t of TOOLS) { expect(t.function.parameters).toMatchObject({ type: "object", additionalProperties: false }); for (const r of t.function.parameters.required) expect(Object.keys(t.function.parameters.properties)).toContain(r); }
    expect(TOOL_NAMES.size).toBe(TOOLS.length);
    for (const s of SCREENS) expect(isCard(prepare({ name: "open_screen", args: { screen: s.label } }, ctx()))).toBe(true);
  });
});

describe("one deposit on both sides", () => {
  it.each([
    ["put 1000 in both sides 60/40", { move: "in", defi: 60, amount: "1000" }], ["put 500 usdt on both sides, 70% defi", { move: "in", defi: 70, amount: "500" }], ["put 1000 on both sides", { move: "in", amount: "1000" }],
    ["split 1,000 between the vault and the shariah fund", { move: "in", fund: "shariah-income", amount: "1000" }], ["split 1000, 40/60 between a fund and the vault", { move: "in", defi: 60, amount: "1000" }],
    ["put half of 1000 in the vault and half in the bond fund", { move: "in", defi: 50, fund: "govt-bond", amount: "1000" }], ["put 1000 on both sides with 30% in bonds", { move: "in", defi: 70, fund: "govt-bond", amount: "1000" }],
    ["letak 1000 di kedua-dua sisi 60/40", { move: "in", defi: 60, amount: "1000" }], ["bahagikan 1000 antara peti dan dana syariah", { move: "in", fund: "shariah-income", amount: "1000" }],
    ["change my split to 70/30", { move: "split", defi: 70 }], ["set my split to 30% defi", { move: "split", defi: 30 }], ["take my money out of both sides", { move: "out" }],
  ])("%s", (q, args) => expect(hear(q)).toEqual({ act: { name: "both_sides", args } }));
  it("doesn't mistake a question, or fixed and floating halves, for it", () => { for (const q of ["how should i split 1000", "what is 60/40", "split my money", "half in fixed and half in floating", "split 1000 half fixed half floating", "split the bill"]) expect(hear(q), q).toBeNull(); });
  it("asks how much, and takes a split with the answer", () => {
    const h = hear("split my money 50/50"); expect(h).toMatchObject({ ask: "How much test USDT in all?", missing: "amount" });
    if (h && "ask" in h) { expect(complete(h.need, h.missing, "1000")).toMatchObject({ act: { args: { amount: "1000", defi: 50 } } }); expect(complete(h.need, h.missing, "1000, 70/30")).toMatchObject({ act: { args: { amount: "1000", defi: 70 } } }); }
    const d = hear("deposit 300"); if (d && "ask" in d) expect(complete(d.need, d.missing, "both sides")).toEqual({ act: { name: "both_sides", args: { move: "in", amount: "300" } } });
  });
  it("never takes the split for money", () => { expect(splitIn("split 60/40 1000")!.rest).not.toMatch(/60|40/); expect(hear("split 60/40, 1000 in all")).toMatchObject({ act: { args: { amount: "1000", defi: 60 } } }); });
  it("hears two amounts, or a move from the vault to a fund, as two steps", () => {
    expect(hearAll("put 600 in the vault and 400 in the money market fund")).toEqual({ acts: [{ name: "vault", args: { move: "in", amount: "600" } }, { name: "buy_fund", args: { fund: "money-market", amount: "400" } }] });
    expect(hearAll("move 200 from the vault to the money market fund")).toEqual({ acts: [{ name: "vault", args: { move: "out", amount: "200" } }, { name: "buy_fund", args: { fund: "money-market", amount: "200" } }] });
    expect(hear("move 200 from the money market fund to the vault")).toMatchObject({ missing: "units", need: { name: "withdraw_fund" } });
  });
  it("fills the form in once it's there, and until then says it opens next, with the two steps that work today", () => {
    const put = (args: Record<string, unknown>) => prepare({ name: "both_sides", args }, ctx());
    if (!BOTH) expect(put({ move: "in", amount: "1000", defi: 60 })).toEqual({ problem: "Both Sides opens next. Until then, do it in two steps: put 600 USDT in the Stablecoin Vault, then buy the Money Market Fund with 400 USDT." });
    learnBoth(A);
    expect(put({ move: "in", amount: "1000", defi: 62 })).toMatchObject({ href: "/app/both", fill: { act: "in", amount: "1000", split: 60, into: "money-market" }, rows: [["You put in", "1,000 test USDT"], ["DeFi, 60%", "600 USDT in the Stablecoin Vault"], ["TradFi, 40%", "400 USDT in the Money Market Fund"]] });
    expect(put({ move: "in", amount: "10", defi: 100 })).toMatchObject({ rows: [["You put in", "10 test USDT"], ["DeFi, 100%", "10 USDT in the Stablecoin Vault"]] });
    expect(put({ move: "in", amount: "10" })).toMatchObject({ note: expect.stringContaining("starts at 60/40") });
    expect(put({ move: "split", defi: 30, fund: "govt-bond" })).toMatchObject({ fill: { act: "split", split: 30, into: "govt-bond" } });
    expect(put({ move: "split" })).toMatchObject({ problem: expect.stringContaining("70/30") });
    expect(put({ move: "out" })).toMatchObject({ fill: { act: "out" } });
    expect(put({ move: "in" })).toMatchObject({ problem: expect.stringContaining("How much") });
  });
});

describe("hears which vault", () => {
  it.each([["put 50 usdc in the usdc vault", { move: "in", amount: "50", coin: "USDC" }], ["put 0.1 bnb in the vault", { move: "in", amount: "0.1", coin: "BNB" }], ["take 20 out of the stablecoin vault", { move: "out", amount: "20", coin: "USDT" }], ["put 100 in the vault", { move: "in", amount: "100" }], ["masukkan 0.01 btc dalam peti", { move: "in", amount: "0.01", coin: "BTC" }]])("%s", (q, args) => expect(hear(q)).toEqual({ act: { name: "vault", args } }));
  it("asks for the amount in that coin", () => { const h = hear("put some money in the solana vault"); expect(h).toMatchObject({ ask: "How much test SOL should go in?", need: { args: { coin: "SOL" } } }); });
});
