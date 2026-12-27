import { describe, expect, it } from "vitest";
import { isCard, pin, prepare } from "./actions";
import { cleanMemory, MAX_LINES, saidIn, type Line } from "./memory";

const A = "0x1111111111111111111111111111111111111111", B = "0x2222222222222222222222222222222222222222";
const say = (i: number, text: string, extra: Partial<Line> = {}): Line => ({ id: `line${String(i).padStart(5, "0")}`, at: i, role: "user", text, ...extra });
const asked = { name: "send_out", args: { coin: "tUSDT", amount: "50", person: "[wallet 1]" } };
const who = (lines: Line[]) => { const l = lines.find((x) => x.act)!, c = prepare(l.act!, { said: lines.filter((x) => x.role === "user").map((x) => x.text).join("\n"), sealedOn: true }); return isCard(c) ? c.fill?.who : null; };

describe("a card never changes who it pays", () => {
  const typed = [say(1, `my landlord is ${A}`), say(2, `my sister is ${B}`)];
  it("keeps the address it was made for, and stops working once that address has left the chat", () => {
    const act = pin(asked, { said: typed.map((l) => l.text).join("\n"), sealedOn: true });
    expect(act.args.person).toBe(A);
    const start = cleanMemory({ lines: [...typed, say(3, "", { role: "assistant", act, state: "asked" })], facts: [], gone: [], base: 0 });
    expect(who(start.lines)).toBe(A);
    const later = cleanMemory({ ...start, lines: [...start.lines, ...Array.from({ length: MAX_LINES - 2 }, (_, i) => say(10 + i, "ok"))] });
    expect(saidIn(later)).not.toContain(A);
    expect(saidIn(later)).toContain(B);
    expect(who(later.lines)).toBeNull();
  });
  it("asks again for a card kept from before, which only knew a place in the list", () => {
    const old = cleanMemory({ lines: [...typed, say(3, "", { role: "assistant", act: asked, state: "asked" })], facts: [], gone: [], base: 0 });
    expect(who(old.lines)).toBeNull();
  });
  it("can't point at an address nobody typed", () => {
    expect(pin({ ...asked, args: { ...asked.args, person: "wallet 3" } }, { said: A, sealedOn: true }).args.person).toBe("");
  });
});
