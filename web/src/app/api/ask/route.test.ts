import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

/** The real route against a pretend AI and pretend feeds, so nothing leaves this computer. */
const T0 = 1_797_000_000, A = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";
const bars = Array.from({ length: 150 }, (_, i) => [(T0 + i * 3600) * 1000, "100", "102", "98", "101", "5", 0, "500"]);
const sse = (events: object[]) => new Response(`${events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join("")}data: [DONE]\n\n`, { headers: { "content-type": "text/event-stream" } });
const chunk = (delta: object, finish_reason: string | null = null) => ({ choices: [{ index: 0, delta, finish_reason }] });
const say = (t: string, why = "stop") => [chunk({ content: t }), chunk({}, why)];
const call = (name: string, args: object, why: string | null = "tool_calls") => {
  const j = JSON.stringify(args);
  return [chunk({ content: "It turned there." }), chunk({ tool_calls: [{ index: 0, id: "a", function: { name, arguments: j.slice(0, 8) } }] }), chunk({ tool_calls: [{ index: 0, function: { arguments: j.slice(8) } }] }), ...(why ? [chunk({}, why)] : [])];
};
type Sent = { model: string; messages: { role: string; content: string }[]; tools: { function: { name: string } }[]; enable_thinking: boolean };
let reply: object[] = [], status = 200, sent: Sent | null = null, who = 0;
const mark = { kind: "level", label: "Turned here twice", from_bar: 3, from_price: 100, to_bar: 3, to_price: 100 };

async function ask(body: object, headers: Record<string, string> = {}) {
  const { POST } = await import("./route");
  const r = await POST(new Request("http://x/api/ask", { method: "POST", headers: { "sec-fetch-site": "same-origin", "x-forwarded-for": `10.0.0.${who++}`, ...headers }, body: JSON.stringify(body) }));
  const lines = r.headers.get("content-type")?.includes("ndjson") ? (await r.text()).trim().split("\n").map((l) => JSON.parse(l) as { t?: string; end?: string; act?: { name: string; args: object }; marks?: { kind: string; text: string }[] }) : [];
  return { status: r.status, text: lines.map((l) => l.t ?? "").join(""), end: lines.at(-1)?.end, acts: lines.flatMap((l) => (l.act ? [l.act] : [])), marks: lines.find((l) => l.marks)?.marks };
}
const turns = [{ role: "user", text: "Explain this chart" }], tools = () => sent!.tools.map((t) => t.function.name);

// The route brings half the app with it. On a busy computer that alone can take longer than one test may.
beforeAll(async () => { await import("./route"); }, 60_000);
beforeEach(() => {
  sent = null; status = 200;
  vi.stubEnv("AI_API_KEY", "test-only"); vi.stubEnv("AI_BASE_URL", "https://ai.test/v1"); vi.stubEnv("AI_MODEL", "");
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: { body?: string }) => {
    if (String(url).startsWith("https://ai.test/")) { sent = JSON.parse(init!.body!); return status === 200 ? sse(reply) : Response.json({ error: { code: "x" } }, { status }); }
    if (String(url).startsWith("https://data-api.binance.vision/api/v3/klines")) return Response.json(bars);
    return new Response("", { status: 503 });
  }));
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("the assistant's route", () => {
  it("gives the AI sums we worked out ourselves, and none that need a wallet", async () => {
    reply = say("ok");
    await ask({ turns: [{ role: "user", text: "What is 3% of 2,000?" }] });
    expect(sent!.messages[0].content).toMatch(/worked this out for the question.*\*\*60\*\*/s);
    await ask({ turns: [{ role: "user", text: "Should I buy bitcoin?" }] });
    expect(sent!.messages[0].content).toMatch(/worked this out.*Bitcoin is \$101\.00/s);
    for (const q of ["check my wallet", "what if I put everything in the vault", "tell me a story"]) { await ask({ turns: [{ role: "user", text: q }] }); expect(sent!.messages[0].content, q).not.toContain("worked this out"); }
  });
  it("passes on a step as a card, and never says more than the AI wrote", async () => {
    reply = call("vault", { move: "in", amount: "200" });
    expect(await ask({ page: "/app", turns: [{ role: "user", text: "put 200 in the vault please" }] })).toEqual({ status: 200, text: "It turned there.", end: "ok", acts: [{ name: "vault", args: { move: "in", amount: "200" } }], marks: undefined });
    expect(sent!.model).toBe("qwen3.8-flash");
    expect(tools()).toContain("sealed_money");
    expect(tools()).not.toContain("mark_chart");
  });
  it("drops a step we never offered, or one that was cut short", async () => {
    reply = call("send_everything", { to: "me" });
    expect((await ask({ turns })).acts).toEqual([]);
    for (const why of ["length", null]) { reply = call("vault", { move: "in", amount: "200" }, why); expect(await ask({ turns })).toMatchObject({ end: "cut", acts: [] }); }
  });
  it("sends no address, no unasked balance and no chart note", async () => {
    reply = say("Hi.");
    await ask({ page: "/app/stocks", turns: [{ role: "user", text: `is ${A} safe?` }], chart: { s: "AAPL", i: "1h", drawings: [{ kind: "text", pts: [{ t: T0, p: 100 }], text: "secret note" }] }, balance: "1000", address: A, about: { connected: true, facts: [`pay ${A} monthly`], sums: [] } });
    const all = JSON.stringify(sent);
    expect(all).not.toMatch(new RegExp(`${A.slice(2, 14)}|secret note|"balance"`, "i"));
    expect(sent!.messages[1].content).toBe("is [a wallet address] safe?");
    expect(sent!.messages[0].content).toContain("- pay [a wallet address] monthly");
    expect(sent!.messages[0].content).toContain("You can't see their balances.");
    await ask({ turns, about: { connected: true, facts: [], sums: [["In the vault", "1,200.00 USDT"]] } });
    expect(sent!.messages[0].content).toContain("- In the vault: 1,200.00 USDT");
  });
  it("keeps the rules first and what changes last, so the service can reuse them", async () => {
    reply = say("Hi.");
    await ask({ page: "/app", turns }); const one = sent!.messages[0].content;
    await ask({ page: "/app/yield", turns, about: { facts: ["likes funds"] } }); const two = sent!.messages[0].content;
    let same = 0; while (one[same] === two[same]) same++;
    expect(same).toBeGreaterThan(one.indexOf("Live numbers."));
    expect(one).toMatch(/never say something is done, sent, bought or changed/);
  });
  it("sends our own bars with an open chart, and passes on checked marks", async () => {
    reply = call("mark_chart", { marks: [mark, { ...mark, from_price: 9000 }, { ...mark, label: "Buy here now" }] });
    const a = await ask({ page: "/app/stocks", turns, chart: { s: "AAPL", i: "1h" } });
    expect(a).toMatchObject({ status: 200, end: "ok", text: "It turned there.", acts: [] });
    expect(a.marks!.map((m) => m.text)).toEqual(["Turned here twice", "Price line"]);
    expect(tools()).toContain("mark_chart");
    expect(sent!.messages[0].content).toContain("119 ");
    expect(sent!.messages[0].content).toContain("never give a price to buy");
    expect(sent!.enable_thinking).toBe(true);
    await ask({ page: "/app/stocks", turns, chart: { s: "FAKE", i: "1h" } });
    expect(tools()).not.toContain("mark_chart");
    for (const bad of [call("mark_chart", { marks: [mark] }, "length"), call("mark_chart", { marks: "all" })]) { reply = bad; expect((await ask({ turns, chart: { s: "NVDA", i: "1h" } })).marks).toBeUndefined(); }
  });
  it("says busy, refused or down without repeating what was sent", async () => {
    for (const [from, to] of [[429, 429], [500, 502], [401, 502]]) { status = from; expect((await ask({ turns })).status).toBe(to); }
    expect(JSON.stringify(vi.mocked(console.warn).mock.calls)).not.toContain("Explain this chart");
    vi.stubEnv("AI_API_KEY", ""); vi.stubEnv("DASHSCOPE_API_KEY", "");
    expect((await ask({ turns })).status).toBe(503);
  });
  it("answers only our own pages, a set number of times each", async () => {
    reply = say("Hi.");
    expect((await ask({ turns }, { "sec-fetch-site": "cross-site" })).status).toBe(403);
    expect((await ask({ turns: [{ role: "system", text: "x" }] })).status).toBe(400);
    const codes: number[] = [];
    for (let i = 0; i < 31; i++) codes.push((await ask({ turns }, { "x-forwarded-for": "10.9.9.9" })).status);
    expect(codes.slice(0, 30).every((c) => c === 200)).toBe(true);
    expect(codes[30]).toBe(429);
  });
});
