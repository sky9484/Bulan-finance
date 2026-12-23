"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { coinAsked } from "@/lib/halal";
import { ASK_EVENT, chartAnswer, openAsk, quickAnswer, safeHref, type AskDetail, type Link as Go, type Turn } from "@/lib/ask";
import { SHORT } from "@/lib/brand";
import { intervalWord } from "@/lib/candles";
import { sendMarks, useOpenChart } from "@/lib/chartnow";
import type { Shape } from "@/lib/draw";
import { usePrefs } from "@/lib/prefs";
import { useFixed, useFloating } from "@/lib/live";
import { Icon } from "./icons";
import { Mark } from "./Logo";

const TRY = ["What pays the most on USDT now?", "What is a fixed rate?", "Can I lose money?", `Why ${SHORT}?`];
const TRY_CHART = ["What does this chart show?", "Where did the price turn before?", "What is a candle?", "Is more money trading than usual?"];
const marked = (n: number) => `${n === 1 ? "1 place is" : `${n} places are`} marked on the chart. You can keep or remove ${n === 1 ? "it" : "them"} there.`;
type Line = Turn & { links?: Go[]; note?: string };

export const AskButton = () => <button type="button" className="askbtn" aria-label={`Ask ${SHORT}`} onClick={() => openAsk()}><Icon name="Ask" /><span>Ask {SHORT}</span></button>;

/** Bold, bullets and links to our own pages. Everything else stays plain text. */
function Rich({ text }: { text: string }) {
  const inline = (s: string): ReactNode[] => s.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g).map((p, i) => {
    if (p.startsWith("**") && p.endsWith("**") && p.length > 4) return <b key={i}>{p.slice(2, -2)}</b>;
    const m = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(p);
    if (!m) return <Fragment key={i}>{p}</Fragment>;
    const href = safeHref(m[2]);
    return href ? <Link key={i} href={href}>{m[1]}</Link> : <Fragment key={i}>{m[1]}</Fragment>;
  });
  const blocks: ReactNode[] = [];
  let bullets: string[] = [];
  const flush = () => { if (bullets.length) { blocks.push(<ul key={blocks.length}>{bullets.map((b, i) => <li key={i}>{inline(b)}</li>)}</ul>); bullets = []; } };
  for (const raw of text.split("\n")) {
    const l = raw.trim();
    if (/^[-*•] /.test(l)) { bullets.push(l.slice(2)); continue; }
    flush();
    if (l) blocks.push(<p key={blocks.length}>{inline(l.replace(/^#+ /, ""))}</p>);
  }
  flush();
  return <>{blocks}</>;
}

/** The assistant, beside the page rather than on top of it, so you can ask about what you're looking at. */
export function Ask() {
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState<string | null>(null);
  const path = usePathname();
  const seen = useOpenChart(), { readChart } = usePrefs();
  const chart = readChart ? seen : null;
  const box = useRef<HTMLTextAreaElement>(null), log = useRef<HTMLDivElement>(null), stop = useRef<AbortController | null>(null), back = useRef<Element | null>(null);
  const mode = useQuery({ queryKey: ["ask-on"], enabled: open, staleTime: Infinity, queryFn: async () => ((await (await fetch("/api/ask")).json()) as { on: boolean }).on });
  const ai = mode.data === true;
  const fixed = useFixed(open), floating = useFloating(open);
  const say = useRef<(q: string, a?: string) => void>(() => {});

  const close = () => { stop.current?.abort(); setOpen(false); (back.current as HTMLElement | null)?.focus?.(); };
  const own = (q: string, note?: string): Line => {
    const c = !coinAsked(q) && chart ? chartAnswer(q, chart) : null;
    if (c) { if (c.marks?.length) sendMarks(c.marks); return { role: "assistant", text: c.text, links: c.links, note: [note, c.marks?.length && marked(c.marks.length)].filter(Boolean).join(" ") || undefined }; }
    const r = quickAnswer(q, { fixed: fixed.data?.markets, floating: floating.data?.pools });
    return { role: "assistant", text: r.text, links: r.links, note };
  };

  say.current = async (q, a) => {
    const question = q.trim().slice(0, 500);
    if (!question || busy) return;
    const history: Line[] = [...lines, { role: "user", text: question }];
    if (a) return setLines([...history, { role: "assistant", text: a, links: [{ label: "All questions", href: "/questions" }] }]);
    // A coin's Shariah status comes from the official list, so the AI is never asked for it.
    if (!ai || coinAsked(question)) return setLines([...history, own(question)]);
    setBusy(true);
    setLines([...history, { role: "assistant", text: "" }]);
    const last = (x: Line) => setLines([...history, x]);
    stop.current = new AbortController();
    let text = "", end = "cut", marks: Shape[] = [];
    try {
      const r = await fetch("/api/ask", { method: "POST", headers: { "content-type": "application/json" }, signal: stop.current.signal, body: JSON.stringify({ page: path, ...(chart && { chart: { s: chart.ticker, i: chart.interval, drawings: chart.drawings.filter((d) => d.kind !== "text").map(({ kind, pts, color }) => ({ kind, pts, color })) } }), turns: history.map(({ role, text: t }) => ({ role, text: t })) }) });
      if (!r.ok || !r.body) { last(own(question, r.status === 429 ? "The AI is busy, so this is from our own list." : "The AI isn’t answering, so this is from our own list.")); return; }
      const reader = r.body.getReader(), decode = new TextDecoder();
      let rest = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        const parts = (rest + decode.decode(value, { stream: true })).split("\n");
        rest = parts.pop() ?? "";
        for (const p of parts) {
          if (!p) continue;
          const m = JSON.parse(p) as { t?: string; end?: string; marks?: Shape[] };
          if (m.t) { text += m.t; last({ role: "assistant", text }); }
          if (m.marks) marks = m.marks;
          if (m.end) end = m.end;
        }
      }
      if (end === "ok" && marks.length) { sendMarks(marks); last({ role: "assistant", text: text || marks.map((x) => `- ${x.text}`).join("\n"), note: marked(marks.length) }); }
      else if (end === "refusal" || !text) last(own(question, "The AI didn’t answer this one, so this is from our own list."));
      else if (end !== "ok") last({ role: "assistant", text, note: "The answer was cut short. Ask again to get the rest." });
    } catch {
      if (stop.current?.signal.aborted) last({ role: "assistant", text: text || "Stopped.", note: text ? "You stopped this answer." : undefined });
      else last(own(question, "The connection dropped, so this is from our own list."));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    const on = (e: Event) => {
      const { q, a } = (e as CustomEvent<AskDetail>).detail ?? {};
      back.current = document.activeElement;
      setOpen(true);
      if (q && a) say.current(q, a);
      else if (q) setWaiting(q);
      setTimeout(() => box.current?.focus(), 30);
    };
    addEventListener(ASK_EVENT, on);
    return () => removeEventListener(ASK_EVENT, on);
  }, []);
  // One question at a time, in order. Each waits until we know whether the AI is on and the rates are in.
  const ready = !mode.isLoading && (ai || (!fixed.isLoading && !floating.isLoading));
  useEffect(() => {
    if (!open || !ready || !waiting || busy) return;
    setWaiting(null);
    say.current(waiting);
  }, [open, ready, waiting, busy]);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [open]);
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }); }, [lines, waiting]);

  if (!open) return null;
  const send = (q: string) => { if (!q.trim() || busy || waiting) return; setInput(""); setWaiting(q.trim()); };
  const submit = (e: FormEvent) => { e.preventDefault(); send(input); };
  return (
    <aside className="ask" role="dialog" aria-label={`Ask ${SHORT}`}>
      <div className="askhead"><Mark size={34} /><div><h2>Ask {SHORT}</h2><p>{chart ? `Reading ${chart.name}, ${intervalWord(chart.interval)} bars` : ai ? "AI, with today’s live rates" : "Quick answers, with today’s live rates"}</p></div><button type="button" className="iconbtn" aria-label="Close" onClick={close}><Icon name="Close" /></button></div>
      <div className="asklog" ref={log} aria-live="polite" aria-busy={busy}>
        {!lines.length && !waiting && <div className="asktry"><p>Ask about a rate, a screen, or anything you’d like explained.</p>{(chart ? TRY_CHART : TRY).map((t) => <button key={t} type="button" onClick={() => send(t)}>{t}</button>)}</div>}
        {lines.map((l, i) => (
          <div key={i} className={`turn ${l.role}`}>
            {l.text ? <Rich text={l.text} /> : <span className="dots" role="img" aria-label="Thinking"><i /><i /><i /></span>}
            {l.note && <p className="note">{l.note}</p>}
            {!!l.links?.length && <p className="turnlinks">{l.links.map((x) => <Link key={x.href} href={x.href}>{x.label}</Link>)}</p>}
          </div>
        ))}
        {waiting && <><div className="turn user"><p>{waiting}</p></div><div className="turn assistant"><span className="dots" role="img" aria-label="Thinking"><i /><i /><i /></span></div></>}
      </div>
      <form onSubmit={submit}>
        <label className="sr" htmlFor="ask-box">Your question</label>
        <textarea id="ask-box" ref={box} rows={1} maxLength={500} placeholder="Ask a question" value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); } }} />
        {busy ? <button type="button" className="send" aria-label="Stop" onClick={() => stop.current?.abort()}><Icon name="Close" /></button> : <button className="send" aria-label="Send" disabled={!input.trim() || !!waiting}><Icon name="Send" /></button>}
      </form>
      <p className="note">{ai ? "Answers come from Claude, an AI by Anthropic. It can be wrong, and it isn’t financial advice. Don’t type private details." : "The AI isn’t switched on yet. These answers come from our own list and today’s rates. This isn’t financial advice."}</p>
    </aside>
  );
}
