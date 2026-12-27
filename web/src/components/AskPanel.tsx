"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAccount } from "wagmi";
import { hideWallets, isCard, looksSecret, pin, prepare, walletsIn, type Act, type Card, type Ctx } from "@/lib/actions";
import { chartAnswer, MAX_QUESTION, quickAnswer, safeHref } from "@/lib/ask";
import { DONT_KNOW, plainly } from "@/lib/know";
import { SHORT } from "@/lib/brand";
import { intervalWord } from "@/lib/candles";
import { sendMarks, useOpenChart } from "@/lib/chartnow";
import type { Shape } from "@/lib/draw";
import { sendFill, stillToOpen } from "@/lib/fill";
import { startBasics, startGuide } from "@/lib/guideStore";
import { useLooking } from "@/lib/look";
import { coinAsked } from "@/lib/halal";
import { loadFx, loadMove, useFixed, useFloating, usePicks, useVaultRates, useVenusRates, useTreasuries } from "@/lib/live";
import { changeMemory, line, memoryNow, newId, saidIn, turnsFor, useMemory, type Line } from "@/lib/memory";
import { setPrefs, usePrefs } from "@/lib/prefs";
import { usePrivate } from "@/lib/private";
import { aboutMine, complete, hearAll, smallTalk, type Plan } from "@/lib/quick";
import { closest, type Facts, follow, hints, mend, needsFx, needsRates, needsWallet, pricesFor, say, SKILLS, type Topic, understand } from "@/lib/skills";
import { useFunds } from "@/lib/useFunds";
import { useSums } from "@/lib/useSums";
import { useVaultBook } from "@/lib/vaultBook";
import { vaultOpen, VAULTS } from "@/lib/vaults";
import type { Asked } from "./Ask";
import { AskMemory } from "./AskMemory";
import { Icon } from "./icons";
import { Mark } from "./Logo";
import { Iso } from "./Marks";
import { Kv } from "./ui";

const TRY_CHART = ["What does this chart show?", "Where did the price turn before?", "What is a candle?", "Is more money trading than usual?"];
const marked = (n: number) => `${n === 1 ? "1 place is" : `${n} places are`} marked on the chart. You can keep or remove ${n === 1 ? "it" : "them"} there.`;
const Dots = () => <span className="dots" role="img" aria-label="Thinking"><i /><i /><i /></span>;

/** Waits until something is true, or gives up. Nobody should sit in front of an empty panel because one service is slow. */
const until = async (done: () => boolean, ms: number) => { const from = Date.now(); while (!done() && Date.now() - from < ms) await new Promise((r) => setTimeout(r, 60)); };
const within = <T,>(work: Promise<T>, ms: number, else_: T) => Promise.race([work.catch(() => else_), new Promise<T>((r) => setTimeout(() => r(else_), ms))]);

/** Bold, bullets and links to our own pages. Everything else stays plain text. A fresh answer comes in line by line, and is all there from the start. */
function Rich({ text }: { text: string }) {
  let row = 0;
  const nth = () => ({ "--i": row++ }) as CSSProperties;
  const inline = (s: string): ReactNode[] => s.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g).map((p, i) => {
    if (p.startsWith("**") && p.endsWith("**") && p.length > 4) return <b key={i}>{p.slice(2, -2)}</b>;
    const m = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(p);
    if (!m) return <Fragment key={i}>{p}</Fragment>;
    const href = safeHref(m[2]);
    return href ? <Link key={i} href={href}>{m[1]}</Link> : <Fragment key={i}>{m[1]}</Fragment>;
  });
  const blocks: ReactNode[] = [];
  let bullets: string[] = [];
  const flush = () => { if (bullets.length) { blocks.push(<ul key={blocks.length}>{bullets.map((b, i) => <li key={i} style={nth()}>{inline(b)}</li>)}</ul>); bullets = []; } };
  for (const raw of text.split("\n")) {
    const l = raw.trim();
    if (/^[-*•] /.test(l)) { bullets.push(l.slice(2)); continue; }
    flush();
    if (l) blocks.push(<p key={blocks.length} style={nth()}>{inline(l.replace(/^#+ /, ""))}</p>);
  }
  flush();
  return <>{blocks}</>;
}

/** One thing it prepared. Nothing happens until you say yes, and a yes only fills in the form or opens a page. */
function ActCard({ l, ctx, answer }: { l: Line; ctx: Ctx; answer: (l: Line, c: Card, yes: boolean) => void }) {
  const c = prepare(l.act!, ctx), asked = l.state === "asked";
  if (!isCard(c)) return <div className="turn assistant"><p>{c.problem}</p></div>;
  const after = l.state === "no" ? "You said no. Nothing changed." : c.fill ? "Filled in. Check the form and press its button." : c.prefs ? "Changed." : c.fact ? "I’ll remember it." : c.forget ? "Deleted." : c.guide ? "Shown." : "Opened.";
  return (
    <section className="askcard" data-state={l.state} aria-label={c.title}>
      <div className="askcardtop"><Iso name={c.art} size={44} /><h3>{c.title}</h3></div>
      <Kv rows={c.rows} />
      {asked && c.note && <p className="note">{c.note}</p>}
      {asked
        ? <div className="askyn"><button type="button" className="btn line" onClick={() => answer(l, c, false)}>No</button><button type="button" className="btn" onClick={() => answer(l, c, true)}>{c.yes}</button></div>
        : <p className="askafter"><Icon name={l.state === "yes" ? "Seal" : "Close"} />{after}{l.state === "yes" && c.href && <button type="button" className="linkish" onClick={() => answer(l, c, true)}>Again</button>}</p>}
    </section>
  );
}

/** The assistant. It answers, and it prepares steps for you to approve. */
export function AskPanel({ asked, onClose }: { asked: Asked; onClose: () => void }) {
  const path = usePathname(), router = useRouter(), { address } = useAccount(), owner = address ?? "guest", outside = !useLooking() && !address;
  const memory = useMemory(owner), { readChart, seeWallet } = usePrefs(), seen = useOpenChart(), chart = readChart ? seen : null, money = useSums();
  const ctx: Ctx = { said: saidIn(memory), sealedOn: !!usePrivate() };
  const opened = useRef(Date.now()), [skill, setSkill] = useState<string | null>(null);
  const [view, setView] = useState<"chat" | "notes">("chat"), [folded, setFolded] = useState<string | null>(null);
  const [input, setInput] = useState(""), [busy, setBusy] = useState(false), [live, setLive] = useState<string | null>(null), [waiting, setWaiting] = useState<string | null>(null), [undo, setUndo] = useState<Line[] | null>(null);
  const box = useRef<HTMLTextAreaElement>(null), log = useRef<HTMLDivElement>(null), stop = useRef<AbortController | null>(null), taken = useRef(0), need = useRef<{ act: Act; missing: string } | null>(null);
  const mode = useQuery({ queryKey: ["ask-on"], staleTime: Infinity, queryFn: async () => (await (await fetch("/api/ask")).json()) as { on: boolean; by: string | null } }), ai = mode.data?.on === true;
  const fixed = useFixed(), floating = useFloating(), picks = usePicks(), rates = useVaultRates(), venus = useVenusRates(), book = useVaultBook(), bills = useTreasuries(), { funds } = useFunds(), purse = useRef(money), topic = useRef<Topic | null>(null);
  purse.current = money;
  // What the skills may use. The figures come from the same lists as the pages, and the wallet's part never leaves this device.
  const facts = useRef<{ in: boolean; f: Facts }>({ in: false, f: {} });
  facts.current = {
    in: ![fixed, floating, picks, rates].some((x) => x.isLoading),
    f: { fixed: fixed.data?.markets, floating: floating.data?.pools, picks: picks.data, rates: rates.data?.rates, bills: bills.data?.pools, ...(venus.data && { borrow: { USDC: venus.data.USDC.borrow, USDT: venus.data.USDT.borrow } }), units: Object.fromEntries(funds.flatMap((x) => (x.nav && x.asOf ? [[x.key, { price: Number(x.nav) / 1e18, at: x.asOf, old: x.stale }]] : []))), open: VAULTS.filter((v) => !!book[v.id] || vaultOpen(v.id)).map((v) => v.id), holds: money.parts, ready: money.spare },
  };

  const add = (...l: Omit<Line, "id" | "at">[]) => changeMemory(owner, (m) => ({ ...m, lines: [...m.lines, ...l.map(line)] }));
  const close = () => { stop.current?.abort(); onClose(); };
  const own = (q: string, note?: string): Omit<Line, "id" | "at"> => {
    const c = !coinAsked(q) && chart ? chartAnswer(q, chart) : null;
    if (c) { if (c.marks?.length) sendMarks(c.marks); return { role: "assistant", text: c.text, links: c.links, note: [note, c.marks?.length && marked(c.marks.length)].filter(Boolean).join(" ") || undefined }; }
    const r = quickAnswer(q, { fixed: facts.current.f.fixed, floating: facts.current.f.floating, address }), lost = r.text === DONT_KNOW(q);
    return { role: "assistant", text: r.text, links: r.links, note, next: lost ? closest(q) : r.next };
  };
  /** One of our own skills. It waits only for the figures this question needs, and says so when one doesn't come. */
  const work = async (t: Topic) => {
    topic.current = t;
    const ids = pricesFor(t), wallet = needsWallet(t) && !!address, lists = needsRates(t);
    if (t.skill === "wallet" && !address) return add({ role: "assistant", text: "Sign in first, with the button at the top right. Then I can check it here, on your own device." });
    if (ids.length || needsFx(t) || (lists && !facts.current.in) || (wallet && !purse.current.ready)) { setBusy(true); setLive(""); }
    const [moves, fx] = await Promise.all([
      Promise.all(ids.map(async (id) => [id, await within(loadMove(id), 7000, null)] as const)),
      needsFx(t) ? within(loadFx(), 7000, null) : null,
      lists ? until(() => facts.current.in, 7000) : null,
      wallet ? until(() => purse.current.of !== address || (purse.current.ready && purse.current.whole), 7000) : null,
    ]);
    setBusy(false); setLive(null);
    // Another wallet signed in meanwhile, so this answer would be about the wrong one.
    if (wallet && purse.current.of !== address) return;
    const r = say(t, { ...facts.current.f, moves: Object.fromEntries(moves), fx });
    add({ role: "assistant", text: r.text, links: r.links, next: r.next });
  };
  /** Shows a card for each step. A step that fails our checks becomes a plain question instead. */
  const offer = (acts: Act[]) => {
    const now: Ctx = { ...ctx, said: saidIn(memoryNow(owner)) };
    add(...acts.slice(0, 3).map((raw) => { const act = pin(raw, now), c = prepare(act, now); return isCard(c) ? { role: "assistant" as const, text: "", act, state: "asked" as const } : { role: "assistant" as const, text: c.problem }; }));
  };
  /** Reads the wallet on this device. It waits for the numbers, and never shows one wallet's money in another wallet's chat. */
  const mine = async () => {
    if (!address) return add({ role: "assistant", text: "Sign in first, with the button at the top right. Then I can read it here, on your own device." });
    setBusy(true); setLive("");
    const from = Date.now(), now = () => purse.current;
    while (now().of === address && !(now().ready && (now().whole || Date.now() - from > 3000)) && Date.now() - from < 9000) await new Promise((r) => setTimeout(r, 150));
    setBusy(false); setLive(null);
    if (now().of !== address) return;
    add(now().ready
      ? { role: "assistant", text: `This is what your wallet holds in the open, read on this device just now:\n${now().sums.map(([k, v]) => `- ${k}: **${v}**`).join("\n")}${ctx.sealedOn ? "\nSealed amounts aren’t in this list. Open them on [Sealed money](/app/sealed)." : ""}`, links: [{ label: "Open Portfolio", href: "/app" }] }
      : { role: "assistant", text: "I couldn’t read your wallet just now. Check your connection, then ask me again." });
  };

  const stream = async (question: string) => {
    setBusy(true); setLive("");
    stop.current = new AbortController();
    const typed = walletsIn(saidIn(memoryNow(owner)));
    let text = "", end = "cut", marks: Shape[] = [];
    const acts: Act[] = [];
    try {
      const r = await fetch("/api/ask", { method: "POST", headers: { "content-type": "application/json" }, signal: stop.current.signal, body: JSON.stringify({
        page: path, turns: turnsFor(memoryNow(owner), ctx, (t) => hideWallets(t, typed)),
        about: { connected: !!address, facts: memoryNow(owner).facts.map((f) => hideWallets(f.text)), sums: seeWallet ? money.sums : [] },
        ...(chart && { chart: { s: chart.ticker, i: chart.interval, drawings: chart.drawings.filter((d) => d.kind !== "text").map(({ kind, pts, color }) => ({ kind, pts, color })) } }),
      }) });
      if (!r.ok || !r.body) { add(own(question, r.status === 429 ? "The AI is busy, so this is my own answer." : "The AI isn’t answering, so this is my own answer.")); return; }
      const reader = r.body.getReader(), decode = new TextDecoder();
      let rest = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        const parts = (rest + decode.decode(value, { stream: true })).split("\n");
        rest = parts.pop() ?? "";
        for (const p of parts) {
          if (!p) continue;
          const m = JSON.parse(p) as { t?: string; end?: string; marks?: Shape[]; act?: Act };
          if (m.t) { text += m.t; setLive(text); }
          if (m.marks) marks = m.marks;
          if (m.act) acts.push(m.act);
          if (m.end) end = m.end;
        }
      }
      text = text.trim();
      if (end === "ok" && marks.length) sendMarks(marks);
      const said = text || (marks.length ? marks.map((x) => `- ${x.text}`).join("\n") : "");
      if (end !== "refusal" && (said || (end === "ok" && acts.length))) {
        if (said) add({ role: "assistant", text: said, note: end !== "ok" ? "The answer was cut short. Ask again to get the rest." : marks.length ? marked(marks.length) : undefined });
        if (end === "ok" && acts.length) offer(acts);
      } else add(own(question, "The AI didn’t answer this one, so this is my own answer."));
    } catch {
      if (stop.current?.signal.aborted) add({ role: "assistant", text: text.trim() || "Stopped.", note: text ? "You stopped this answer." : undefined });
      else add(own(question, "The connection dropped, so this is my own answer."));
    } finally { setBusy(false); setLive(null); }
  };

  /** From the most certain to the least: what we know ourselves first, then the AI, then our own list. */
  const answer = async (q: string, a?: string) => {
    const question = q.trim().slice(0, MAX_QUESTION);
    if (!question || busy) return;
    setUndo(null);
    if (looksSecret(question)) { need.current = null; return add({ role: "user", text: "••••••••" }, { role: "assistant", text: "That looks like a secret phrase or a private key, so I didn’t send it or keep it. Never type it into any app or website, and never share it with anyone. Nobody from here will ever ask for it." }); }
    const before = need.current;
    need.current = null;
    add({ role: "user", text: question });
    if (a) return add({ role: "assistant", text: a, links: [{ label: "All questions", href: "/questions" }] });
    const next = before && complete(before.act, before.missing, question);
    const heard: Plan | null = next ? ("act" in next ? { acts: [next.act] } : next) : null;
    const hello = heard ? null : smallTalk(question);
    if (hello) return add({ role: "assistant", text: hello });
    // A coin's Shariah status comes from the official list, and balances from this device. Neither goes to the AI.
    if (!heard && coinAsked(question)) return add(own(question));
    if (!heard && aboutMine(question)) return mine();
    // The panel can open with a chart behind it. A question that names nothing is about that chart.
    const mineIsChart = (t: Topic) => !!chart && !t.things.length && !!chartAnswer(question, chart);
    const plan = heard ?? hearAll(question, ai);
    // Some questions have one set answer, such as "are you licensed?". With the AI on, only the short ones are ours.
    const set = plan || (ai && question.length > 90) || (chart && chartAnswer(question, chart)) ? null : plainly(question, { address });
    if (set) return add({ role: "assistant", text: set.text, links: set.links, next: set.next });
    if (!plan) {
      const f = facts.current.f, t = follow(question, topic.current, f) ?? understand(question, f);
      // A long question with several parts is better read by the AI, when it's on. It gets the same figures.
      if (t && !mineIsChart(t) && !(ai && question.length > 160)) return work(t);
    }
    if (plan) topic.current = null;
    if (plan && "acts" in plan) { offer(plan.acts); if (plan.missed) add({ role: "assistant", text: `I didn’t catch this part: “${plan.missed}”. Could you say it another way?` }); return; }
    if (plan) { need.current = { act: plan.need, missing: plan.missing }; return add({ role: "assistant", text: plan.ask }); }
    if (ai) return stream(question);
    const said = own(question);
    if (said.text !== DONT_KNOW(question)) return add(said);
    // Nothing fits as it's written, so look once more with the obvious slips put right.
    const better = mend(question), again = better && (hearAll(better) ?? null), t = better && !again ? (follow(better, topic.current, facts.current.f) ?? understand(better, facts.current.f)) : null;
    if (t) return work(t);
    if (again && "acts" in again) return offer(again.acts);
    const word = better ? own(better) : null;
    if (word && word.text !== DONT_KNOW(better!)) return add(word);
    // The market lists may still be on their way, and some answers only come from them.
    if (!facts.current.in) { setBusy(true); setLive(""); await until(() => facts.current.in, 5000); setBusy(false); setLive(null); const late = understand(question, facts.current.f); return late ? work(late) : add(own(question)); }
    add(said);
  };

  const decide = (l: Line, c: Card, yes: boolean) => {
    changeMemory(owner, (m) => ({
      ...m, lines: m.lines.map((x) => (x.id === l.id ? { ...x, state: yes ? "yes" : "no" } : x)),
      ...(yes && c.fact && l.state === "asked" && { facts: [...m.facts, { id: newId(), at: Date.now(), text: c.fact }] }),
      ...(yes && c.forget && { facts: [], gone: [...m.gone, ...m.facts.map((f) => f.id)] }),
    }));
    if (!yes) return;
    if (c.prefs) setPrefs(c.prefs);
    // The guide points at things under this panel, so the panel goes away.
    if (c.guide) { close(); return c.guide === "all" ? startBasics(path, outside) : startGuide([c.guide], path, outside); }
    if (!c.href) return;
    if (c.fill) sendFill(c.href.split("?")[0], c.fill);
    // The panel sits over the form, so it folds away and leaves the form in view.
    if (c.fill || innerWidth < 1100) setFolded(!c.fill ? c.title.replace("Open ", "") : address ? "The form is filled in. Check it, then press its button." : "Sign in, and I’ll fill in the form.");
    if (!c.fill || stillToOpen(c.href, path)) router.push(c.href);
  };
  const fresh = () => { need.current = null; topic.current = null; setUndo(memory.lines); changeMemory(owner, (m) => ({ ...m, lines: [], gone: [...m.gone, ...m.lines.map((l) => l.id)] })); box.current?.focus(); };
  const bringBack = () => { const back = undo ?? [], ids = new Set(back.map((l) => l.id)); changeMemory(owner, (m) => ({ ...m, gone: m.gone.filter((g) => !ids.has(g)), lines: [...back, ...m.lines] })); setUndo(null); };

  useEffect(() => {
    if (taken.current === asked.n) return;
    taken.current = asked.n;
    setFolded(null); setView("chat");
    if (asked.q && asked.a) void answer(asked.q, asked.a);
    else if (asked.q) setWaiting(asked.q);
    // On a phone this would bring the keyboard up over the panel.
    if (matchMedia("(hover:hover)").matches) setTimeout(() => box.current?.focus(), 30);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asked.n]);
  // One question at a time, in order. A question that needs live figures waits for them by itself, so a simple one is answered at once.
  const ready = !mode.isLoading;
  useEffect(() => {
    if (!ready || !waiting || busy) return;
    setWaiting(null);
    void answer(waiting);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, waiting, busy]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector(".scrim, dialog[open]")) close(); };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });
  useEffect(() => () => stop.current?.abort(), []);
  // A long answer starts at its question, so nobody has to scroll back up to read it from the top.
  useEffect(() => {
    const el = log.current, asks = el?.querySelectorAll<HTMLElement>(".turn.user"), q = asks?.[asks.length - 1];
    if (el && q) el.scrollTo({ top: Math.min(el.scrollHeight, q.offsetTop - el.offsetTop - 4) });
  }, [memory.lines, waiting, live, view, folded]);

  if (folded) return (
    <div className="ask askfold" role="status">
      <Mark size={34} /><p>{folded}</p>
      <button type="button" className="btn line sm" onClick={() => setFolded(null)}>{memory.lines.some((l) => l.state === "asked") ? "Next step" : "Chat"}</button>
      <button type="button" className="iconbtn" aria-label="Close" onClick={close}><Icon name="Close" /></button>
    </div>
  );
  const send = (q: string) => { if (!q.trim() || busy || waiting) return; setInput(""); setWaiting(q.trim()); };
  const submit = (e: FormEvent) => { e.preventDefault(); send(input); };
  const empty = !memory.lines.length && !waiting, last = memory.lines[memory.lines.length - 1], offers = input.trim().length > 1 ? hints(input) : [];
  return (
    <aside className="ask" role="dialog" aria-label={`Ask ${SHORT}`}>
      <header className="askhead">
        <Mark size={38} />
        <div><h2>Ask {SHORT}</h2><p>{chart ? `Reading ${chart.name}, ${intervalWord(chart.interval)} bars` : "You approve each step"}</p></div>
        <button type="button" className="topic" aria-label="New chat" title="New chat" disabled={empty || busy} onClick={fresh}><Icon name="New" /></button>
        <button type="button" className="topic" aria-label="Memory" title="Memory" aria-pressed={view === "notes"} onClick={() => setView(view === "notes" ? "chat" : "notes")}><Icon name="Memory" /></button>
        <button type="button" className="topic" aria-label="Close" title="Close" onClick={close}><Icon name="Close" /></button>
      </header>
      {view === "notes" ? <AskMemory owner={owner} address={address} ai={ai ? (mode.data?.by ?? "the AI") : null} onBack={() => setView("chat")} /> : <>
        <div className="asklog" ref={log} aria-live="polite" aria-busy={busy}>
          {empty && (
            <div className="askhello">
              {undo?.length ? <p className="note">Your last chat is cleared. <button type="button" className="linkish" onClick={bringBack}>Bring it back</button></p> : null}
              <div className="askface"><Mark size={64} /></div>
              <h3 className="d">Hi. How can I help?</h3>
              <p>Ask in your own words, in English or Malay.</p>
              {chart ? <div className="asktry">{TRY_CHART.map((t) => <button key={t} type="button" onClick={() => send(t)}>{t}</button>)}</div> : <>
                <div className="askdo">{SKILLS.map((k) => <button key={k.id} type="button" aria-expanded={skill === k.id} onClick={() => setSkill(skill === k.id ? null : k.id)}><Iso name={k.art} size={40} /><span>{k.title}<small>{k.what}</small></span></button>)}</div>
                <div className="asktry">{(SKILLS.find((k) => k.id === skill)?.tries ?? ["Which yield is better this week?", "Should I buy Bitcoin?", "What if I put 1,000 in for 6 months?"]).map((t) => <button key={t} type="button" onClick={() => send(t)}>{t}</button>)}</div>
              </>}
            </div>
          )}
          {memory.lines.map((l) => l.act ? <ActCard key={l.id} l={l} ctx={ctx} answer={decide} /> : (
            <div key={l.id} className={`turn ${l.role}${l.role === "assistant" && l.at > opened.current ? " fresh" : ""}`}>
              <Rich text={l.text} />
              {l.note && <p className="note">{l.note}</p>}
              {!!l.links?.length && <p className="turnlinks">{l.links.map((x) => x.href.startsWith("https:") ? <a key={x.href} href={x.href} target="_blank" rel="noreferrer">{x.label}</a> : <Link key={x.href} href={x.href} onClick={() => { if (x.href.includes("#")) setTimeout(() => dispatchEvent(new Event("hashchange")), 80); }}>{x.label}</Link>)}</p>}
              {l === last && !busy && !waiting && !!l.next?.length && <div className="asktry asknext">{l.next.map((t) => <button key={t} type="button" onClick={() => send(t)}>{t}</button>)}</div>}
            </div>
          ))}
          {waiting && <><div className="turn user"><p>{waiting}</p></div><div className="turn assistant"><Dots /></div></>}
          {live !== null && <div className="turn assistant">{live ? <Rich text={live} /> : <Dots />}</div>}
        </div>
        {!!offers.length && !busy && <div className="askhint" role="group" aria-label="Questions like yours">{offers.map((t) => <button key={t} type="button" onClick={() => send(t)}><Icon name="Ask" />{t}</button>)}</div>}
        <form onSubmit={submit}>
          <label className="sr" htmlFor="ask-box">Your message</label>
          <textarea id="ask-box" ref={box} rows={1} maxLength={MAX_QUESTION} placeholder="Ask, or say what to do" value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(input); } }} />
          {busy ? <button type="button" className="send" aria-label="Stop" onClick={() => stop.current?.abort()}><Icon name="Close" /></button> : <button className="send" aria-label="Send" disabled={!input.trim() || !!waiting}><Icon name="Send" /></button>}
        </form>
        <p className="note askfoot">{ai ? `AI by ${mode.data?.by}. It can be wrong. This isn’t financial advice.` : "Worked out from live figures, on this device. This isn’t financial advice."}</p>
      </>}
    </aside>
  );
}
