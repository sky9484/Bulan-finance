import { describe, expect, it } from "vitest";
import { limiter, textUpTo, visitor } from "./limit";

const sent = (body: BodyInit | null, headers: Record<string, string> = {}) => new Request("http://x/", { method: "POST", body, headers, ...({ duplex: "half" } as object) });

describe("what strangers can ask of our server", () => {
  it("reads a normal request whole", async () => {
    expect(await textUpTo(sent('{"q":"boleh juruaudit baca? 🌙"}'), 100)).toBe('{"q":"boleh juruaudit baca? 🌙"}');
    expect(await textUpTo(new Request("http://x/"), 100)).toBe("");
  });
  it("stops at the limit, whatever the request says about its own size", async () => {
    let given = 0;
    const endless = new ReadableStream<Uint8Array>({ pull: (c) => { given += 1_000; c.enqueue(new Uint8Array(1_000)); } });
    expect(await textUpTo(sent(endless), 5_000)).toBeNull();
    expect(given).toBeLessThan(10_000);
    expect(await textUpTo(sent("short", { "content-length": "999999" }), 5_000)).toBeNull();
  });
  it("counts each visitor apart, and everybody together", () => {
    const each = limiter(2, 60_000), all = limiter(3, 60_000);
    expect([each("a"), each("a"), each("a"), each("b")]).toEqual([true, true, false, true]);
    expect([all(), all(), all(), all()]).toEqual([true, true, true, false]);
  });
  it("knows a visitor by what the server in front of us says", () => {
    expect(visitor(sent(null, { "x-forwarded-for": "1.1.1.1, 2.2.2.2" }))).toBe("1.1.1.1");
    expect(visitor(sent(null, { "do-connecting-ip": "3.3.3.3", "x-forwarded-for": "1.1.1.1" }))).toBe("3.3.3.3");
    expect(visitor(sent(null))).toBe("unknown");
    expect(visitor(sent(null, { "x-real-ip": "9".repeat(500) }))).toHaveLength(64);
  });
  it("believes only the header the host writes, once it's named", () => {
    process.env.VISITOR_HEADER = "x-real-ip";
    try { expect(visitor(sent(null, { "do-connecting-ip": "6.6.6.6", "x-forwarded-for": "7.7.7.7", "x-real-ip": "2.2.2.2" }))).toBe("2.2.2.2"); } finally { delete process.env.VISITOR_HEADER; }
  });
  it("stays quick and small when somebody makes up thousands of names", () => {
    const may = limiter(2, 60_000), from = performance.now();
    for (let i = 0; i < 50_000; i++) may(`name ${i}`);
    expect(performance.now() - from).toBeLessThan(1_000);
    expect([may("name 49999"), may("name 49999")]).toEqual([true, false]);
  });
});
