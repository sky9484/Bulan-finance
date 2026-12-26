import { LIVE, PUBLISHED, VAULT_LIVE } from "./sealed";
import { describe, expect, it } from "vitest";
import { BOTH } from "./both";
import { FAQ, faqData, GROUPS } from "./faq";

describe("the questions page", () => {
  const placed = GROUPS.flatMap(([, ids]) => ids);
  it("gives every question one place", () => {
    for (const f of FAQ) expect([f.id, placed.filter((x) => x === f.id).length]).toEqual([f.id, 1]);
    // Signing in with Google or email only has a question once that door is open.
    expect(placed.filter((id) => !FAQ.some((f) => f.id === id) && !(id === "signin" || (id === "both" && !BOTH) || ((id === "no-wallet" || id === "door") && !LIVE) || (id === "auditor" && !PUBLISHED?.book) || (["payday", "family"].includes(id) && !PUBLISHED?.moon) || (id === "papers" && !PUBLISHED?.papers) || (id === "private-vault" && !VAULT_LIVE)))).toEqual([]);
  });
  it("never shares a name with a part of the page, or a link would jump to the wrong one", () => {
    expect(new Set(FAQ.map((f) => f.id)).size).toBe(FAQ.length);
    for (const part of ["faq", "who", "jobs"]) expect(placed).not.toContain(part);
  });
  it("tells search engines the same answers", () => expect(faqData().mainEntity.map((q) => q.acceptedAnswer.text)).toEqual(FAQ.map((f) => f.a)));
});
