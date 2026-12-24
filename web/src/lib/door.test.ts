import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** Google and email sign-in is either open or it isn't, and every sentence has to agree with that. */
const load = async (id: string) => { vi.resetModules(); vi.stubEnv("NEXT_PUBLIC_PRIVY_APP_ID", id); return { ...(await import("./door")), ...(await import("./know")), ...(await import("./faq")) }; };
describe("what we say about signing in", () => {
  beforeEach(() => { vi.resetModules(); });
  afterEach(() => { vi.unstubAllEnvs(); });
  it("promises nothing while the door is shut", async () => {
    const m = await load("");
    expect(m.DOOR_OPEN).toBe(false);
    expect(m.know("can I sign in with google?")?.text).toMatch(/opens soon/);
    expect(m.know("does it work on my phone?")?.text).not.toMatch(/Google|email/);
    expect(m.FAQ.some((f) => f.id === "signin")).toBe(false);
  });
  it("says how it works, and who keeps the email, once it's open", async () => {
    const m = await load("app-id");
    expect(m.DOOR_OPEN).toBe(true);
    expect(m.know("can I sign in with google?")?.text).toMatch(/^Yes\..*Privy.*keeps your email/);
    for (const q of ["how do I sign in", "nak sambung dompet", "does it work on my phone?", "what is a wallet?"]) expect([q, m.know(q)?.text]).toEqual([q, expect.stringMatching(/Google/)]);
    expect(m.FAQ.find((f) => f.id === "signin")?.a).toMatch(/Privy keeps your email and knows which wallet is yours/);
  });
  it.each(["", "app-id"])("never sends anyone to a way in that isn't there (%s)", async (id) => {
    const m = await load(id);
    expect(m.know("can I use my apple id?")?.text).toMatch(/^Not with that one/);
    expect(m.know("I lost my phone, how do I get my wallet back")?.text).toMatch(/Never send a key or a phrase to anyone, including me/);
    expect(JSON.stringify([m.FAQ, ["how do I sign in", "log in", "connect my wallet", "what's my address"].map((q) => m.know(q))])).not.toMatch(/Connect wallet/);
  });
});

/** Google always comes back to one page, and people go on to where they were. */
describe("coming back from Google", () => {
  const kept = new Map<string, string>();
  const at = (pathname: string, search = "") => { vi.stubGlobal("location", { pathname, search }); };
  beforeEach(() => { kept.clear(); vi.stubGlobal("sessionStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); }, removeItem: (k: string) => { kept.delete(k); } }); });
  afterEach(() => { vi.unstubAllGlobals(); });
  it("returns to the same page, once", async () => {
    at("/app/lend", "?do=repay");
    const { keepPlace, takePlace } = await import("../components/door/back");
    keepPlace(); expect(takePlace()).toBe("/app/lend?do=repay"); expect(takePlace()).toBeNull();
  });
  it("never leaves the app", async () => {
    at("/app");
    const { takePlace } = await import("../components/door/back");
    for (const bad of ["https://example.com", "//example.com/app", "/apple", "/legal", "javascript:alert(1)", ""]) { kept.set("bulan.goback", bad); expect(takePlace()).toBeNull(); }
    kept.set("bulan.goback", "/app"); expect(takePlace()).toBe("/app");
  });
});
