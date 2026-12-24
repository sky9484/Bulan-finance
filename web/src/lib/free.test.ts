import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const A = "0x00000000000000000000000000000000000000AA", tx = { from: A, to: A, data: "0x", value: 0n, gas: 21_000n } as const;
const reply = (body: unknown) => vi.fn(async () => new Response(JSON.stringify(body)));
describe("someone else paying the network fee", () => {
  beforeEach(() => { vi.resetModules(); vi.stubEnv("NEXT_PUBLIC_FREE_FEES_URL", "https://payer.test"); });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
  it("asks about that exact transaction and names who pays", async () => {
    const f = reply({ jsonrpc: "2.0", id: 1, result: { sponsorable: true, sponsorName: "Move Labs" } }); vi.stubGlobal("fetch", f);
    expect(await (await import("./free")).freeFor(tx)).toBe("Move Labs");
    expect(JSON.parse((f.mock.calls as unknown as [string, { body: string }][])[0][1].body)).toMatchObject({ method: "pm_isSponsorable", params: [{ from: A, to: A, value: "0x0", data: "0x", gas: "0x5208" }] });
  });
  it.each([["a no", { result: { sponsorable: false } }], ["an error", { error: { message: "busy" } }], ["nonsense", {}]])("counts %s as a no", async (_, body) => {
    vi.stubGlobal("fetch", reply(body)); expect(await (await import("./free")).freeFor(tx)).toBeNull();
  });
  it("counts silence as a no", async () => { vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); })); expect(await (await import("./free")).freeFor(tx)).toBeNull(); });
  it("asks nobody until it’s switched on", async () => {
    vi.stubEnv("NEXT_PUBLIC_FREE_FEES_URL", ""); const f = reply({}); vi.stubGlobal("fetch", f); const m = await import("./free");
    expect(m.FREE_FEES).toBe(false); expect(await m.freeFor(tx)).toBeNull(); expect(f).not.toHaveBeenCalled();
  });
  it("passes the signed transaction on, and says why when it’s refused", async () => {
    vi.stubGlobal("fetch", reply({ result: "0xhash" })); const { sendFree } = await import("./free"); expect(await sendFree("0x01")).toBe("0xhash");
    vi.stubGlobal("fetch", reply({ error: { message: "not sponsored" } })); await expect(sendFree("0x01")).rejects.toThrow("not sponsored");
  });
});
