import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** The chain is played by a small stand-in, so these tests are about who may ask, and how often. */
const asked = vi.hoisted(() => ({ logs: 0 }));
vi.mock("viem", async (original) => ({
  ...(await original<typeof import("viem")>()),
  createPublicClient: () => ({
    request: async () => { asked.logs++; return []; },
    getBlockNumber: async () => 1_000_000_000n,
    getBlock: async () => ({ timestamp: 1_800_000_000n }),
  }),
}));
const wallet = (n: number) => `0x${n.toString(16).padStart(40, "0")}`;
let GET: (req: Request) => Promise<Response>;
const ask = (n: number, from: string, more = "") => GET(new Request(`http://x/api/receipts?address=${wallet(n)}${more}`, { headers: { "x-forwarded-for": from } }));

beforeEach(async () => { vi.resetModules(); asked.logs = 0; ({ GET } = await import("./route")); });
afterEach(() => vi.useRealTimers());

describe("the records route", () => {
  it("refuses what isn't a wallet, before it asks the chain anything", async () => {
    for (const q of ["", "?address=0x12", "?address=hello", `?address=${wallet(1)}&page=-1`, `?address=${wallet(1)}&page=1e9`, `?address=${wallet(1)}&both=nope`]) expect((await GET(new Request(`http://x/api/receipts${q}`))).status).toBe(400);
    expect(asked.logs).toBe(0);
  });
  it("lets one visitor open many new wallets, then asks them to wait, and nobody else", async () => {
    const codes: number[] = [];
    for (let i = 1; i <= 42; i++) codes.push((await ask(i, "10.0.0.1")).status);
    expect(codes.filter((c) => c === 200)).toHaveLength(40);
    expect(codes.slice(-2)).toEqual([429, 429]);
    expect((await ask(43, "10.0.0.2")).status).toBe(200);
    const late = await ask(44, "10.0.0.1");
    expect(await late.json()).toEqual({ error: "That’s a lot of records at once. Try again in a few minutes." });
  });
  it("never stops anyone from looking again at records it has already read", async () => {
    for (let i = 0; i < 60; i++) expect((await ask(7, "10.0.0.3")).status).toBe(200);
  });
  it("stops everybody together at some point, whatever they call themselves", async () => {
    // The clock has to stand still before the route is loaded, because it keeps the clock it finds.
    vi.useFakeTimers(); vi.resetModules(); ({ GET } = await import("./route"));
    let passed = 0;
    for (let i = 1; i <= 610; i++) if ((await ask(i, `10.1.${i >> 8}.${i & 255}`)).status === 200) passed++;
    expect(passed).toBe(600);
    vi.advanceTimersByTime(600_000);
    expect((await ask(9_999, "10.0.0.4")).status).toBe(200);
  });
});
