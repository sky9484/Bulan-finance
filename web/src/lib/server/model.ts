import { readEvents } from "../ask";

/**
 * The AI model behind the assistant. Any service that speaks the common "chat completions" format works, so the model can be
 * changed without touching the app: Qwen by default, Kimi on the same address and key, or an open model on our own server.
 * The key stays on this server.
 */
const env = process.env;
const key = () => env.AI_API_KEY || env.DASHSCOPE_API_KEY || "";
const base = () => (env.AI_BASE_URL || "https://ap-southeast-1.maas.qwencloudapi.com/compatible-mode/v1").replace(/\/+$/, "");
const model = () => env.AI_MODEL || "qwen3.8-flash";
export const modelOn = () => !!key();
/** The model's name for people, such as "Qwen". */
export const modelName = () => (/^kimi/i.test(model()) ? "Kimi" : /^qwen/i.test(model().split("/").pop()!) ? "Qwen" : "an AI model");

export type Call = { name: string; args: Record<string, unknown> };
export type Piece = { text: string } | { quiet: true } | { end: "ok" | "cut" | "refusal"; calls: Call[] };
export class ModelBusy extends Error {}
export class ModelRefused extends Error {}

/** Asks the model and gives back its answer piece by piece. `think` lets it reason first, for harder questions. */
export async function* askModel(o: { system: string; turns: { role: "user" | "assistant"; text: string }[]; tools: object[]; think: boolean; signal: AbortSignal }): AsyncGenerator<Piece> {
  const qwen = /qwen/i.test(model());
  const r = await fetch(`${base()}/chat/completions`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key()}` },
    signal: o.signal,
    body: JSON.stringify({
      model: model(),
      stream: true,
      // Other models, such as Kimi, always reason first, and that counts towards the limit.
      max_completion_tokens: qwen ? 3000 : 8000,
      messages: [{ role: "system", content: o.system }, ...o.turns.map((t) => ({ role: t.role, content: t.text }))],
      tools: o.tools,
      tool_choice: "auto",
      // Qwen's own switches. Other services may refuse a setting they don't know.
      ...(qwen && { enable_thinking: o.think, ...(o.think && { thinking_budget: 900 }) }),
    }),
  });
  if (!r.ok || !r.body) {
    // Error bodies can repeat what was sent, so only the status and the short code are ever logged.
    const code = await r.json().then((b: { error?: { code?: unknown } }) => String(b.error?.code ?? "").slice(0, 60), () => "");
    if (r.status === 429 || r.status === 503 || r.status === 529) throw new ModelBusy(`HTTP ${r.status}`);
    if (/inspection|content_filter|sensitive/i.test(code)) throw new ModelRefused();
    throw new Error(`HTTP ${r.status} ${code}`);
  }
  const reader = r.body.getReader(), decode = new TextDecoder(), parts: { name: string; json: string }[] = [];
  let rest = "", why = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      const got = readEvents(rest + decode.decode(value, { stream: true }));
      rest = got.rest;
      let text = "";
      for (const e of got.events) {
        const c = (e.choices as { delta?: { content?: unknown; tool_calls?: { index?: number; function?: { name?: string; arguments?: string } }[] }; finish_reason?: string | null }[] | undefined)?.[0];
        if (typeof c?.delta?.content === "string") text += c.delta.content;
        for (const t of c?.delta?.tool_calls ?? []) {
          const at = t.index ?? 0;
          if (at < 0 || at > 5) continue;
          const p = (parts[at] ??= { name: "", json: "" });
          p.name += t.function?.name ?? "";
          p.json += t.function?.arguments ?? "";
        }
        if (c?.finish_reason) why = c.finish_reason;
      }
      yield text ? { text } : { quiet: true };
    }
  } finally { void reader.cancel().catch(() => {}); }
  // A request for a step only counts when the whole answer has arrived.
  const calls = why === "tool_calls" || why === "stop" ? parts.flatMap((p): Call[] => {
    if (!p?.name || p.json.length > 6000) return [];
    try { const args: unknown = JSON.parse(p.json || "{}"); return args && typeof args === "object" && !Array.isArray(args) ? [{ name: p.name, args: args as Record<string, unknown> }] : []; } catch { return []; }
  }) : [];
  yield { end: why === "content_filter" ? "refusal" : why === "stop" || why === "tool_calls" ? "ok" : "cut", calls };
}
