import { describe, expect, it } from "vitest";
import { type Act, isCard, prepare } from "./actions";
import { stillToOpen } from "./fill";

const to = `0x${"a".repeat(40)}`, ctx = { said: `to ${to}`, sealedOn: true };
/** One of every kind of card that fills in a form. */
const ACTS: Act[] = [
  { name: "buy_fund", args: { fund: "money-market", amount: "250" } }, { name: "withdraw_fund", args: { fund: "money-market", units: "5" } },
  { name: "vault", args: { move: "in", amount: "75" } }, { name: "vault", args: { move: "out", amount: "30" } }, 
  { name: "lend_or_borrow", args: { move: "borrow", coin: "USDC", amount: "10" } }, { name: "swap", args: { from: "USDC", to: "tBNB", amount: "5" } }, { name: "multiply", args: { coin: "BNB", amount: "20", times: 2 } },
  { name: "send_out", args: { coin: "tUSDT", amount: "5", person: to } }, { name: "sealed_money", args: { move: "seal", kind: "usdt", amount: "5" } }, { name: "make_certificate", args: { kind: "usdt", at_least: "5", person: to } }, { name: "give_access", args: { kind: "usdt", person: to, days: "7" } },
];

describe("filling in a form", () => {
  it("doesn't open a page that's open already, so what was picked there stays", () => {
    for (const here of ["/app/vault", "/app/vault/"]) expect(stillToOpen("/app/vault", here)).toBe(false);
    expect(stillToOpen("/app/funds/money-market", "/app/funds/money-market/")).toBe(false);
  });
  it("does open another page, and one that needs something in its address", () => {
    for (const [href, here] of [["/app/vault", "/app"], ["/app", "/app/vault/"], ["/app/funds/money-market", "/app/funds/govt-bond/"], ["/app/loop?side=conv", "/app/loop/"]]) expect(stillToOpen(href, here), `${href} from ${here}`).toBe(true);
    expect(stillToOpen("/", "/")).toBe(false);
  });
  it("leaves a card's choices alone wherever a page keeps them in its address", () => {
    const seen = ACTS.map((a) => { const p = prepare(a, ctx); if (!isCard(p) || !p.fill) throw new Error(`${a.name}: ${JSON.stringify(p)}`); return p.href!; });
    expect(seen).toEqual(["/app/funds/money-market", "/app/funds/money-market", "/app/vault", "/app/vault", "/app/lend", "/app/swap", "/app/loop?side=conv", "/app/money/send", "/app/sealed", "/app/certificates", "/app/access"]);
    // Multiply is the one page that wants a word in its address. It keeps what was filled in somewhere else.
    expect(seen.filter((h) => stillToOpen(h, h.split("?")[0]))).toEqual(["/app/loop?side=conv"]);
  });
});
