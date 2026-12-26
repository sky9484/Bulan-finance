import { describe, expect, it } from "vitest";
import { quickAnswer } from "./ask";
import { FAQ } from "./faq";
import { HOW_IT_WORKS, know } from "./know";
import { aboutMine, complete, hear, hearAll, smallTalk, tidy } from "./quick";

const id = (q: string) => know(q)?.id ?? null;
describe("what the app knows by itself", () => {
  it.each([
    ["connect my wallet", "connect"], ["how do i sign in", "connect"], ["log out", "signout"], ["can i sign in with google", "social"], ["what's my address", "address"],
    ["what are the two sides?", "sides"], ["whats the difference between defi and tradfi", "sides"], ["apa beza defi dengan tradfi", "sides"], ["how do i get test bnb", "get-coins"], ["where can I get free tokens?", "tokens"], ["what are the fees", "fees"], ["is there a commission?", "fees"], ["is my money safe", "safe"], ["is this a scam?", "scam"],
    ["who can see my balance", "who-sees"], ["can other people see what I buy?", "privacy"], ["where is my chat saved", "chat"], ["can you delete my notes?", "chat"], ["what ai are you using", "which-ai"], ["who made you", "makers"],
    ["can you trade for me", "for-me"], ["give me financial advice", "advice"], ["should i buy the shariah fund", "advice"], ["should I use the vault or save?", "vault-or-save"], ["what's the difference between funds and vault", "fund-or-vault"],
    ["buy apple stock", "stocks"], ["can I buy stocks here?", "stocks"], ["price of bitcoin", "price"], ["how much is tesla", "price"], ["how do i withdraw", "withdraw"], ["how can i take my money out?", "withdraw"], ["how do I add money", "add"],
    ["how do I borrow?", "how-borrow"], ["how does borrowing work", "borrow"], ["how do i make a private order", "private-how"], ["when is mainnet?", "when"], ["is it real money", "real"], ["are you a muslim app", "everyone"], ["is this only for muslims?", "everyone"], ["why is it called bulan", "name"], ["what does bulan mean", "name"],
    ["what is this app", "app"], ["what is bulan?", "app"], ["tell me about this app", "app"], ["why bulan?", "why"], ["why should I use bulan?", "why"], ["kenapa guna bulan?", "why"], ["is bulan audited?", "audit"], ["is it insured?", "insured"], ["is this safe?", "safe"], ["can i use my phone", "phone"], ["is there an APK?", "app-store"], ["i want to earn money", "earn"], ["delete my account", "no-account"], ["is this shariah", "shariah"], ["which coins are halal", "coin-halal"],
    ["apa itu zama", "word:zama"], ["what is zama", "word:zama"], ["what's walrus?", "word:walrus"], ["what is bnb greenfield", "word:bnb greenfield"], ["what does APY mean", "word:apy"], ["what is an lp", "word:lp"], ["explain liquidation please", "word:liquidation"], ["stablecoin?", "word:stablecoin"], ["what is a certificate", "word:certificate"], ["how does the vault work", "word:vault"], ["what is a sukuk", "word:sukuk"],
    ["can I use Phantom?", "phantom"], ["does phantom work here", "phantom"], ["phantom", "word:phantom"], ["boleh guna phantom", "phantom"], ["can I sign in with trust wallet", "other-wallets"], ["do you support walletconnect?", "other-wallets"], ["I have a ledger", "other-wallets"],
    ["can I fund with bitcoin?", "any-coin"], ["can I deposit SOL from Phantom", "any-coin"], ["can I pay with any token", "any-coin"], ["which coins can I send in?", "any-coin"], ["can I bring usdc from base", "any-coin"], ["boleh saya masukkan bitcoin", "any-coin"],
    ["how do i link my phantom wallet", "link-solana"], ["connect solana", "link-solana"], ["why do you ask me twice", "twice"], ["set a daily limit", "limits"], ["how do i change my spending limit", "limits"], ["what is a safety word", "safety-word"], ["is there a fake website", "safety-word"],
    ["what is address poisoning", "look-alike"], ["how do I save an address", "look-alike"], ["how do i revoke approvals", "approvals"], ["who has permission to take my coins", "approvals"], ["lock the app", "lock"], ["what happens when my range is out of range", "range"], ["my price left the range", "range"], ["can you rebalance for me", "range"], ["does it rebalance", "range"],
    ["pools or multiply?", "pool-or-multiply"], ["difference between multiply and pools", "pool-or-multiply"], ["how do I create a pool", "make-pool"], ["can i list my own token", "make-pool"], ["show my profile", "profile"], ["I'm new here", "profile"], ["what are the terms", "terms"], ["slippage", "word:slippage"], ["what is multiply", "word:multiply"],
    ["macam mana nak keluarkan duit", "withdraw"], ["apa app ni", "app"], ["selamat ke guna app ni", "safe"], ["siapa buat app ni", "makers"], ["yuran berapa", "fees"], ["siapa boleh nampak baki saya", "who-sees"],
  ])("%s", (q, want) => expect(id(q)).toBe(want));
  it("answers its own questions with their own answers", () => { for (const f of FAQ) expect([f.q, know(f.q)?.text]).toEqual([f.q, f.a]); });
  it("says where the money goes, and how to send it out", () => {
    for (const q of ["where does my money go when I withdraw?", "where do my funds go", "is there a middle account", "duit saya pergi mana"]) expect(know(q)?.text, q).toMatch(/no Bulan account in the middle|Tiada akaun Bulan/);
    for (const q of ["how do I send money to an exchange?", "how can I send usdt to a friend", "how do I withdraw to my wallet on Binance"]) expect(know(q), q).toMatchObject({ text: expect.stringContaining("can’t be undone"), links: [{ href: "/app/money/send" }] });
  });
  it("says it doesn't know, instead of answering something else", () => {
    for (const q of ["asdfgh", "what's the weather in Tawau", "who won the match last night", "write me a poem", "how tall is mount kinabalu", "what should I cook tonight with chicken"]) { expect([q, id(q)]).toEqual([q, null]); expect(quickAnswer(q, {}).text).toContain("don’t have an answer"); }
    expect(quickAnswer("siapa menang bola semalam", {}).text).toMatch(/^Saya belum ada jawapan/);
  });
  it("answers in Malay when asked in Malay", () => {
    expect(know("apa itu zama")!.text).toMatch(/^Zama buat/);
    expect(know("macam mana nak keluarkan duit")!.text).toMatch(/^Bergantung/);
    expect(know("what is zama")!.text).toMatch(/^Zama makes/);
  });
  it("shows an address only to the person it belongs to, and never puts one in the AI's notes", () => {
    const a = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";
    expect(quickAnswer("what's my address", { address: a }).text).toContain(a);
    expect(quickAnswer("what's my address", {}).text).toContain("Sign in first");
    expect(HOW_IT_WORKS.every((x) => typeof x === "string" && !/0x/.test(x))).toBe(true);
  });
  it("never stops a real request, a greeting or a balance question from being heard", () => {
    for (const q of ["put 200 in the vault", "swap 0.1 bnb to busd", "borrow 50 usdt"]) expect(hear(q)).toBeTruthy();
    expect(smallTalk("selamat pagi")).toBeTruthy();
    for (const q of ["how much do i have", "berapa baki saya", "show my balance"]) expect(aboutMine(q)).toBe(true);
    for (const q of ["who can see my balance", "siapa boleh nampak baki saya", "why is my balance zero"]) expect(aboutMine(q)).toBe(false);
  });
});

describe("requests with something missing", () => {
  it("asks where, then which fund, then how much", () => {
    const a = hear("deposit")!; expect(a).toMatchObject({ ask: expect.stringContaining("Where should it go"), missing: "where" }); if (!("ask" in a)) return;
    expect(complete(a.need, "where", "the vault")).toMatchObject({ missing: "amount", need: { name: "vault", args: { move: "in" } } });
    expect(complete(a.need, "where", "savings, 50 usdt")).toEqual({ act: { name: "lend_or_borrow", args: { move: "save", coin: "USDT", amount: "50" } } });
    const f = complete(a.need, "where", "a fund")!; expect(f).toMatchObject({ missing: "fund" }); if (!("ask" in f)) return;
    const g = complete(f.need, "fund", "government bond")!; expect(g).toMatchObject({ missing: "amount" }); if (!("ask" in g)) return;
    expect(complete(g.need, "amount", "100")).toEqual({ act: { name: "buy_fund", args: { fund: "govt-bond", amount: "100" } } });
  });
  it("does the same on the way out", () => {
    const a = hear("withdraw 20")!; if (!("ask" in a)) throw new Error("should ask");
    expect(complete(a.need, "where", "money market fund")).toEqual({ act: { name: "withdraw_fund", args: { fund: "money-market", units: "20" } } });
    expect(complete(a.need, "where", "vault")).toEqual({ act: { name: "vault", args: { move: "out", amount: "20" } } });
    expect(complete(a.need, "where", "what is a vault anyway")).toMatchObject({ act: { name: "vault" } });
    const b = hear("withdraw")!; if (!("ask" in b)) throw new Error("should ask"); const f = complete(b.need, "where", "a fund")!; if (!("ask" in f)) throw new Error("should ask");
    expect(complete(f.need, "fund", "shariah")).toMatchObject({ missing: "units", ask: "How many units?" });
  });
  it("hears both halves of a request, and says which half it missed", () => {
    expect(hearAll("put 100 in the vault and buy 50 of the money market fund")).toMatchObject({ acts: [{ name: "vault" }, { name: "buy_fund", args: { amount: "50" } }] });
    expect(hearAll("masukkan 100 dalam peti dan tukar 10 usdt ke usdc")).toMatchObject({ acts: [{ name: "vault" }, { name: "swap" }] });
    expect(hearAll("put 100 in the vault then juggle it")).toEqual({ acts: [{ name: "vault", args: { move: "in", amount: "100" } }], missed: "juggle it" });
    expect(hearAll("what is the vault and how does it work")).toBeNull();
  });
  it("keeps the pieces people type simple", () => expect(tidy("  What’s THIS?! ")).toBe("what's this"));
});

describe("knows everyday money words", () => {
  it.each(["What is diversification?", "what is inflation", "What does volatility mean?", "what is DCA?", "explain compound interest", "what is a rug pull", "what is bitcoin?", "what is an emergency fund?", "what is a stop loss?", "apa itu inflasi?", "what is a market cap", "what is RWA?", "what is a basis point?", "what's a dividend"])("%s", (q) => {
    const k = know(q);
    expect(k?.id, q).toMatch(/^word:/); expect(k!.text.length).toBeGreaterThan(40); expect(k!.text).not.toMatch(/—|undefined/);
  });
  it("answers in Malay when asked in Malay", () => { expect(know("apa itu inflasi?")!.text).toMatch(/^Ia kenaikan harga/); expect(know("apa itu skim ponzi")!.text).toMatch(/ahli lama/); });
});
