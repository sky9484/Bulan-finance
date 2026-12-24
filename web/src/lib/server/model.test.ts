import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { askModel, ModelBusy, modelName, modelOn, ModelRefused, type Piece } from "./model";

const sse = (...events: unknown[]) => events.map((e) => `data: ${e === "[DONE]" ? e : JSON.stringify(e)}\n\n`).join("");
/** Sends the bytes in awkward pieces, the way a network does. */
const reply = (text: string, size = 37, status = 200) => new Response(new ReadableStream({ start(c) { const b = new TextEncoder().encode(text); for (let i = 0; i < b.length; i += size) c.enqueue(b.slice(i, i + size)); c.close(); } }), { status });
const delta = (d: object, finish_reason: string | null = null) => ({ choices: [{ index: 0, delta: d, finish_reason }] });
const run = async (more: Partial<Parameters<typeof askModel>[0]> = {}) => { const out: Piece[] = []; for await (const p of askModel({ system: "rules", turns: [{ role: "user", text: "hi" }], tools: [{ t: 1 }], think: false, signal: new AbortController().signal, ...more })) out.push(p); return out; };
const words = (p: Piece[]) => p.map((x) => ("text" in x ? x.text : "")).join("");
const sent = () => { const [url, init] = vi.mocked(fetch).mock.calls[0]; return { url: String(url), headers: init!.headers as Record<string, string>, body: JSON.parse(String(init!.body)) as Record<string, unknown> }; };

describe("the model behind the assistant", () => {
  beforeEach(() => { vi.stubEnv("AI_API_KEY", "test"); vi.stubEnv("AI_MODEL", ""); vi.stubEnv("AI_BASE_URL", ""); });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

  it("is off without a key, and says who answers", () => {
    expect(modelOn()).toBe(true);
    expect(modelName()).toBe("Qwen");
    vi.stubEnv("AI_MODEL", "kimi-k3.1-pro"); expect(modelName()).toBe("Kimi");
    vi.stubEnv("AI_MODEL", "Qwen/Qwen3.8-27B"); expect(modelName()).toBe("Qwen");
    vi.stubEnv("AI_API_KEY", ""); vi.stubEnv("DASHSCOPE_API_KEY", ""); expect(modelOn()).toBe(false);
  });
  it("reads the answer as it's written, and stays quiet while it thinks", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => reply(sse(delta({ role: "assistant", content: "" }), delta({ reasoning_content: "let me see" }), delta({ content: "Hi" }), delta({ content: " there — salam 🌕" }), delta({}, "stop"), { choices: [], usage: {} }, "[DONE]"))));
    const p = await run();
    expect(words(p)).toBe("Hi there — salam 🌕");
    expect(words(p)).not.toContain("let me see");
    expect(p.at(-1)).toEqual({ end: "ok", calls: [] });
  });
  it("puts a request for steps together from its pieces", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => reply(sse(
      delta({ content: "Ready." }), delta({ tool_calls: [{ index: 0, id: "a", function: { name: "vault", arguments: "" } }] }), delta({ tool_calls: [{ index: 0, function: { arguments: '{"move":"in",' } }] }),
      delta({ tool_calls: [{ index: 1, id: "b", function: { name: "swap", arguments: '{"from":"tBNB"' } }] }), delta({ tool_calls: [{ index: 0, function: { arguments: '"amount":"200"}' } }] }), delta({ tool_calls: [{ index: 1, function: { arguments: ',"to":"BUSD"}' } }] }), delta({}, "tool_calls"), "[DONE]"), 11)));
    expect((await run()).at(-1)).toEqual({ end: "ok", calls: [{ name: "vault", args: { move: "in", amount: "200" } }, { name: "swap", args: { from: "tBNB", to: "BUSD" } }] });
  });
  it("drops a step that arrived broken or cut short", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => reply(sse(delta({ tool_calls: [{ index: 0, function: { name: "vault", arguments: '{"move":"in"' } }] }), delta({}, "tool_calls")))));
    expect((await run()).at(-1)).toEqual({ end: "ok", calls: [] });
    vi.stubGlobal("fetch", vi.fn(async () => reply(sse(delta({ tool_calls: [{ index: 0, function: { name: "vault", arguments: '{"move":"in"}' } }] })))));
    expect((await run()).at(-1)).toEqual({ end: "cut", calls: [] });
    vi.stubGlobal("fetch", vi.fn(async () => reply(sse(delta({ content: "Half" }), delta({}, "length")))));
    expect((await run()).at(-1)).toMatchObject({ end: "cut" });
  });
  it("sends Qwen's own switches only to Qwen", async () => {
    const f = () => vi.stubGlobal("fetch", vi.fn(async () => reply(sse(delta({}, "stop")))));
    f(); await run({ think: true });
    expect(sent().url).toBe("https://ap-southeast-1.maas.qwencloudapi.com/compatible-mode/v1/chat/completions");
    expect(sent().headers.authorization).toBe("Bearer test");
    expect(sent().body).toMatchObject({ model: "qwen3.8-flash", stream: true, enable_thinking: true, thinking_budget: 900, tool_choice: "auto", messages: [{ role: "system", content: "rules" }, { role: "user", content: "hi" }] });
    f(); await run();
    expect(sent().body).toMatchObject({ enable_thinking: false });
    expect(sent().body).not.toHaveProperty("thinking_budget");
    vi.stubEnv("AI_MODEL", "kimi-k3"); vi.stubEnv("AI_BASE_URL", "http://127.0.0.1:9/v1/");
    f(); await run({ think: true });
    expect(sent().url).toBe("http://127.0.0.1:9/v1/chat/completions");
    expect(sent().body).not.toHaveProperty("enable_thinking");
  });
  it("tells busy, refused and broken apart", async () => {
    const f = (status: number, body: object) => vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), { status })));
    f(429, {}); await expect(run()).rejects.toBeInstanceOf(ModelBusy);
    f(400, { error: { code: "data_inspection_failed" } }); await expect(run()).rejects.toBeInstanceOf(ModelRefused);
    f(401, { error: { code: "invalid_api_key", message: "the key was test" } }); await expect(run()).rejects.toThrow(/^HTTP 401 invalid_api_key$/);
  });
});
