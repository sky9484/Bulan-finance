"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { day, openAsk } from "@/lib/ask";
import { SHORT } from "@/lib/brand";
import { deployment } from "@/lib/deployment";
import { FAQ } from "@/lib/faq";
import { fmtPct } from "@/lib/format";
import { useFixed, useFloating } from "@/lib/live";
import { SCREENS, statusNow } from "@/lib/nav";
import { usePrivate } from "@/lib/private";
import { SECURITY_WHAT } from "@/lib/security";
import { openSecurity } from "@/lib/securityStore";
import { COINS, statusOf } from "@/lib/halal";
import { STOCKS } from "@/lib/stocks";
import { Icon, type IconName } from "./icons";

type Hit = { key: string; group: string; icon: IconName; title: string; sub: string; end?: string; go: () => void };

/** One box for everything: screens, funds, stocks, live yield markets and questions. Ctrl K or / opens it. */
export function Search() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const router = useRouter(), side = usePrivate();
  const opener = useRef<HTMLButtonElement>(null), list = useRef<HTMLUListElement>(null);
  const fixed = useFixed(open), floating = useFloating(open);

  const close = (focus = true) => { setOpen(false); setQ(""); setAt(0); if (focus) opener.current?.focus(); };
  useEffect(() => {
    const key = (e: globalThis.KeyboardEvent) => {
      const typing = (e.target as HTMLElement | null)?.closest?.("input,textarea,select,[contenteditable]");
      if ((e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey)) || (e.key === "/" && !typing)) { e.preventDefault(); setOpen(true); }
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);

  const hits = useMemo(() => {
    const to = (href: string) => () => { close(false); router.push(href); };
    const all: Hit[] = [
      ...SCREENS.map((s): Hit => ({ key: s.href, group: "Screens", icon: s.icon, title: s.label, sub: s.what, end: statusNow(s, side) === "Coming next" ? "Next" : undefined, go: to(s.href) })),
      { key: "security", group: "Screens", icon: "Shield", title: "Security", sub: SECURITY_WHAT, go: () => { close(); openSecurity(); } },
      ...deployment.funds.map((f): Hit => ({ key: f.key, group: "Funds", icon: "Certificate", title: f.name, sub: `${f.market}. Licensed fund manager`, go: to(`/app/funds/${f.key}`) })),
      ...(fixed.data?.markets ?? []).map((m): Hit => ({ key: m.id, group: "Fixed rates", icon: "Yield", title: m.name, sub: `${m.by} on ${m.chain}, until ${day(m.ends)}`, end: fmtPct(m.fixed), go: to(`/app/yield?m=${m.id}`) })),
      ...(floating.data?.pools ?? []).map((p): Hit => ({ key: p.id, group: "Floating rates", icon: "Yield", title: `${p.where} ${p.symbol}`, sub: `On ${p.chain}${p.note ? `, ${p.note}` : ""}`, end: fmtPct(p.rate), go: to("/app/yield?tab=floating") })),
      ...STOCKS.map((s): Hit => ({ key: s.ticker, group: "Stocks", icon: "Stocks", title: s.ticker, sub: s.name, go: to("/app/stocks") })),
      ...COINS.map((c): Hit => ({ key: `h-${c.sym}`, group: "Halal check", icon: "Halal", title: c.sym, sub: c.name, end: statusOf(c), go: to("/app/stocks?tab=halal") })),
      ...FAQ.map((f): Hit => ({ key: `q-${f.id}`, group: "Questions", icon: "Info", title: f.q, sub: "", go: () => { close(false); openAsk({ q: f.q, a: f.a }); } })),
    ];
    const want = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!want.length) return all.filter((h) => h.group === "Screens").slice(0, 8);
    const scored = all.map((h) => {
      const t = h.title.toLowerCase(), s = `${h.sub} ${h.group}`.toLowerCase();
      let score = 0;
      for (const w of want) { const x = t.startsWith(w) ? 5 : new RegExp(`\\b${w.replace(/[^\p{L}\p{N}]/gu, "")}`, "u").test(t) ? 4 : t.includes(w) ? 3 : s.includes(w) ? 1 : 0; if (!x) return { h, score: 0 }; score += x; }
      return { h, score };
    }).filter((x) => x.score > 0);
    const order = ["Screens", "Funds", "Fixed rates", "Floating rates", "Stocks", "Halal check", "Questions"];
    const top = scored.sort((a, b) => b.score - a.score).slice(0, 14).map((x) => x.h);
    const found = order.flatMap((g) => top.filter((h) => h.group === g).slice(0, 5));
    return [...found, { key: "ask", group: "Assistant", icon: "Ask", title: `Ask ${SHORT}: “${q.trim().slice(0, 80)}”`, sub: "", go: () => { const text = q.trim(); close(false); openAsk({ q: text }); } } as Hit];
  // `close` and `router` don't change what is found
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, fixed.data, floating.data]);

  const move = (e: KeyboardEvent) => {
    if (e.key === "Escape") { e.stopPropagation(); close(); return; }
    if (e.key === "Enter") { e.preventDefault(); hits[at]?.go(); return; }
    const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (!step || !hits.length) return;
    e.preventDefault();
    const n = (at + step + hits.length) % hits.length;
    setAt(n);
    list.current?.querySelector(`#hit-${n}`)?.scrollIntoView({ block: "nearest" });
  };

  return (
    <>
      <button ref={opener} type="button" className="searchbtn" data-guide="search" onClick={() => setOpen(true)}><Icon name="Search" /><span>Search or ask</span><kbd>Ctrl K</kbd></button>
      {open && createPortal(
        <div className="scrim" onClick={() => close()}>
          <div className="dialog finder" role="dialog" aria-modal="true" aria-label="Search" onClick={(e) => e.stopPropagation()} onKeyDown={move}>
            <div className="findbox">
              <Icon name="Search" />
              <input autoFocus role="combobox" aria-expanded="true" aria-controls="hits" aria-activedescendant={hits.length ? `hit-${at}` : undefined} aria-label="Search" autoComplete="off" spellCheck={false} placeholder="A screen, a coin, a fund or a question" value={q} onChange={(e) => { setQ(e.target.value); setAt(0); }} />
              <button type="button" className="iconbtn" aria-label="Close" onClick={() => close()}><Icon name="Close" /></button>
            </div>
            <ul id="hits" role="listbox" aria-label="Results" ref={list}>
              {hits.map((h, i) => (
                <li key={h.group + h.key} id={`hit-${i}`} role="option" aria-selected={i === at} onMouseMove={() => i !== at && setAt(i)} onClick={h.go}>
                  {(i === 0 || hits[i - 1].group !== h.group) && <span className="hitgroup" aria-hidden="true">{h.group}</span>}
                  <span className="hit"><Icon name={h.icon} /><span><b>{h.title}</b>{h.sub && <small>{h.sub}</small>}</span>{h.end && <span className="num">{h.end}</span>}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
