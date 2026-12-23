import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** The real route against a pretend Claude and pretend feeds, so nothing leaves this computer. */
const T0 = 1_797_000_000;
const bars = Array.from({ length: 150 }, (_, i) => [(T0 + i * 3600) * 1000, "100", "102", "98", "101", "5", 0, "500"]);
const sse = (events: object[]) => new Response(events.map((e) => `event: x\ndata: ${JSON.stringify(e)}\n\n`).join(""), { headers: { "content-type": "text/event-stream" } });
const text = (t: string) => ({ type: "content_block_delta", index: 0, delta: { type: "text_delta", text: t } });
const call = (input: object, reason = "tool_use", done = true) => {
  const j = JSON.stringify(input);
  return [text("It turned there."), { type: "content_block_start", index: 1, content_block: { type: "tool_use", id: "a", name: "mark_chart", input: {} } }, { type: "content_block_delta", index: 1, delta: { type: "input_json_delta", partial_json: j.slice(0, 20) } }, { type: "content_block_delta", index: 1, delta: { type: "input_json_delta", partial_json: j.slice(20) } }, { type: "message_delta", delta: { stop_reason: reason } }, ...(done ? [{ type: "message_stop" }] : [])];
};
let reply: object[] = [], sent: { system: { text: string }[]; tools?: { name: string; strict: boolean }[]; messages: unknown[] } | null = null, who = 0;
const mark = { kind: "level", label: "Turned here twice", from_bar: 3, from_price: 100, to_bar: 3, to_price: 100 };

async function ask(body: object, headers: Record<string, string> = {}) {
  const { POST } = await import("./route");
  const r = await POST(new Request("http://x/api/ask", { method: "POST", headers: { "sec-fetch-site": "same-origin", "x-forwarded-for": `10.0.0.${who++}`, ...headers }, body: JSON.stringify(body) }));
  const lines = r.headers.get("content-type")?.includes("ndjson") ? (await r.text()).trim().split("\n").map((l) => JSON.parse(l) as { t?: string; end?: string; marks?: { kind: string; text: string }[] }) : [];
  return { status: r.status, text: lines.map((l) => l.t ?? "").join(""), end: lines.at(-1)?.end, marks: lines.find((l) => l.marks)?.marks };
}
const turns = [{ role: "user", text: "Explain this chart" }];

beforeEach(() => {
  sent = null;
  vi.stubEnv("ANTHROPIC_API_KEY", "test-only");
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: { body?: string }) => {
    if (String(url).startsWith("https://api.anthropic.com/")) { sent = JSON.parse(init!.body!); return sse(reply); }
    if (String(url).startsWith("https://data-api.binance.vision/api/v3/klines")) return Response.json(bars);
    return new Response("", { status: 503 });
  }));
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("the assistant's route", () => {
  it("sends our own bars and one strict tool, and passes on checked marks", async () => {
    reply = call({ marks: [mark, { ...mark, from_price: 9000 }, { ...mark, label: "Buy here now" }] });
    const a = await ask({ page: "/app/stocks", turns, chart: { s: "AAPL", i: "1h", drawings: [{ kind: "text", pts: [{ t: T0, p: 100 }], text: "secret note" }] }, balance: "1000", address: "0xabc" });
    expect(a).toMatchObject({ status: 200, end: "ok", text: "It turned there." });
    expect(a.marks!.map((m) => m.text)).toEqual(["Turned here twice", "Price line"]);
    expect(sent!.tools!.map((t) => [t.name, t.strict])).toEqual([["mark_chart", true]]);
    expect(sent!.system[1].text).toContain("119 ");
    expect(sent!.system[1].text).toContain("never give a price to buy");
    expect(JSON.stringify(sent)).not.toMatch(/secret note|0xabc|balance":/);
  });
  it("has no tool when no chart is open, or when the chart isn't one of ours", async () => {
    reply = [text("Hi."), { type: "message_delta", delta: { stop_reason: "end_turn" } }, { type: "message_stop" }];
    expect(await ask({ page: "/app", turns })).toMatchObject({ text: "Hi.", end: "ok", marks: undefined });
    expect(sent!.tools).toBeUndefined();
    await ask({ page: "/app/stocks", turns, chart: { s: "FAKE", i: "1h" } });
    expect(sent!.tools).toBeUndefined();
  });
  it("draws nothing when the call was cut short, unfinished or unreadable", async () => {
    const chart = { s: "NVDA", i: "1h" };
    reply = call({ marks: [mark] }, "max_tokens");
    expect(await ask({ turns, chart })).toMatchObject({ end: "cut", marks: undefined });
    reply = call({ marks: [mark] }, "schema_enforcement_failed");
    expect((await ask({ turns, chart })).marks).toBeUndefined();
    reply = call({ marks: [mark] }, "tool_use", false);
    expect((await ask({ turns, chart })).marks).toBeUndefined();
    reply = call({ marks: "all" });
    expect((await ask({ turns, chart })).marks).toBeUndefined();
  });
  it("answers only our own pages, a few times each", async () => {
    reply = [text("Hi."), { type: "message_delta", delta: { stop_reason: "end_turn" } }, { type: "message_stop" }];
    expect((await ask({ turns }, { "sec-fetch-site": "cross-site" })).status).toBe(403);
    expect((await ask({ turns: [{ role: "system", text: "x" }] })).status).toBe(400);
    const codes: number[] = [];
    for (let i = 0; i < 13; i++) codes.push((await ask({ turns }, { "x-forwarded-for": "10.9.9.9" })).status);
    expect(codes.slice(0, 12).every((c) => c === 200)).toBe(true);
    expect(codes[12]).toBe(429);
  });
});
