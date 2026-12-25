"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { useAccount } from "wagmi";
import { day, openAsk } from "@/lib/ask";
import { SHORT } from "@/lib/brand";
import { deployment } from "@/lib/deployment";
import { RUN_BY } from "@/lib/products";
import { FAQ } from "@/lib/faq";
import { fmtPct } from "@/lib/format";
import { lockNow } from "@/lib/lock";
import { useFixed, useFloating, usePools } from "@/lib/live";
import { type NavItem, screenAt, SCREENS, statusNow } from "@/lib/nav";
import { MINE, sendFill } from "@/lib/fill";
import { pairsOf, sortPairs } from "@/lib/pairs";
import { pairName, pairPath } from "@/lib/pool3";
import { usePrivate } from "@/lib/private";
import { SECURITY_WHAT } from "@/lib/security";
import { openSecurity } from "@/lib/securityStore";
import { SPOT, spotOf } from "@/lib/ranges";
import { recentPages } from "@/lib/recent";
import { openSwap } from "@/lib/swapStore";
import { useLoop } from "@/lib/useLoop";
import { useMyRanges } from "@/lib/usePool3";
import { COINS, statusOf } from "@/lib/halal";
import { STOCKS } from "@/lib/stocks";
import { Icon, type IconName } from "./icons";

type Hit = { key: string; group: string; icon: IconName; title: string; sub: string; end?: string; go: () => void };

/** One box for everything: screens, funds, stocks, live yield markets and questions. Ctrl K or / opens it. */
export function Search() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const router = useRouter(), path = usePathname(), side = usePrivate(), { address } = useAccount(), mine = useMyRanges(), loop = useLoop().open;
  const opener = useRef<HTMLButtonElement>(null), list = useRef<HTMLUListElement>(null);
  const fixed = useFixed(open), floating = useFloating(open), pools = usePools(open);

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
    const to = (href: string) => () => { close(false); router.push(href); }, here = path.replace(/\/$/, "");
    const page = (s: NavItem, group = "Screens"): Hit => ({ key: s.href, group, icon: s.icon, title: s.label, sub: s.what, end: statusNow(s, side) === "Coming next" ? "Next" : undefined, go: to(s.href) });
    const act = (key: string, icon: IconName, title: string, sub: string, go: () => void): Hit => ({ key, group: "Do", icon, title, sub, go });
    const todo: Hit[] = [
      act("swap", "Swap", "Swap coins", "A small window, over the page you’re on", () => { if (!address) return to("/app/swap")(); close(false); openSwap(here); }),
      act("free", "Add", "Get free test coins", "Test USDT, once a day", to("/app/money")),
      act("/app/money/send", "Send", "Send money out", "From your wallet to any address", to("/app/money/send")),
      act("auto", "Pools", "Auto-rebalance", "Whether new ranges and loops start with it on", to("/app/settings?tab=alerts")),
      ...(address ? [act("lock", "Lock", "Lock now", "Your wallet opens it again", () => { close(false); lockNow(address); })] : []),
    ];
    const ranges = mine.data?.all ?? [];
    const yours: Hit[] = [
      // One line for each pair, however many ranges are in it: they all live on that pair's page.
      ...[...new Set(ranges.map((h) => pairName(h.pair)))].map((name): Hit => {
        const all = ranges.filter((h) => pairName(h.pair) === name), good = all.filter((h) => spotOf(h) !== "out").length;
        return { key: `r-${name}`, group: "Yours", icon: "Pools", title: `${name} ${all.length > 1 ? "ranges" : "range"}`, sub: all.length > 1 ? `${all.length} ranges, ${good} earning` : SPOT[spotOf(all[0])].tag, go: () => { const at = pairPath(all[0].pair); sendFill(at + MINE, { act: "see" }); to(at)(); } };
      }),
      ...(loop ? [{ key: "loop", group: "Yours", icon: "Loop", title: `Your ${loop} loop`, sub: "Adjust it or close it", go: () => { sendFill("/app/loop" + MINE, { act: "see" }); to("/app/loop")(); } } as Hit] : []),
    ];
    const all: Hit[] = [
      ...todo, ...yours,
      ...SCREENS.filter((s) => !todo.some((t) => t.key === s.href)).map((s) => page(s)),
      ...sortPairs(pairsOf(pools.data?.pools ?? []), "best").map((r): Hit => ({ key: `p-${r.slug}`, group: "Pools", icon: "Pools", title: r.name, sub: `${r.pools.length === 1 ? "1 pool" : `${r.pools.length} pools`} on PancakeSwap`, end: fmtPct(r.fees), go: to(`/app/pools/${r.slug}`) })),
      { key: "security", group: "Screens", icon: "Shield", title: "Security", sub: SECURITY_WHAT, go: () => { close(); openSecurity(); } },
      ...deployment.funds.map((f): Hit => ({ key: f.key, group: "Funds", icon: "Certificate", title: f.name, sub: `${f.market}. ${RUN_BY}`, go: to(`/app/funds/${f.key}`) })),
      ...(fixed.data?.markets ?? []).map((m): Hit => ({ key: m.id, group: "Fixed rates", icon: "Yield", title: m.name, sub: `${m.by} on ${m.chain}, until ${day(m.ends)}`, end: fmtPct(m.fixed), go: to(`/app/yield?m=${m.id}`) })),
      ...(floating.data?.pools ?? []).map((p): Hit => ({ key: p.id, group: "Floating rates", icon: "Yield", title: `${p.where} ${p.symbol}`, sub: `On ${p.chain}${p.note ? `, ${p.note}` : ""}`, end: fmtPct(p.rate), go: to("/app/yield?tab=floating") })),
      ...STOCKS.map((s): Hit => ({ key: s.ticker, group: "Stocks", icon: "Stocks", title: s.ticker, sub: s.name, go: to("/app/stocks") })),
      ...COINS.map((c): Hit => ({ key: `h-${c.sym}`, group: "Halal check", icon: "Halal", title: c.sym, sub: c.name, end: statusOf(c), go: to("/app/stocks?tab=halal") })),
      ...FAQ.map((f): Hit => ({ key: `q-${f.id}`, group: "Questions", icon: "Info", title: f.q, sub: "", go: () => { close(false); openAsk({ q: f.q, a: f.a }); } })),
    ];
    const want = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!want.length) {
      const last = recentPages().filter((p) => p !== here).map(screenAt).filter((s) => s.label !== "Fund not found").slice(0, 4).map((s) => page(s, "Where you just were"));
      return [...last, ...yours.slice(0, 3), ...todo.slice(0, 4), ...SCREENS.filter((s) => s.href !== here && !last.some((l) => l.key === s.href)).slice(0, last.length ? 5 : 8).map((s) => page(s))];
    }
    const scored = all.map((h) => {
      const t = h.title.toLowerCase(), s = `${h.sub} ${h.group}`.toLowerCase();
      let score = 0;
      for (const w of want) { const x = t.startsWith(w) ? 5 : new RegExp(`\\b${w.replace(/[^\p{L}\p{N}]/gu, "")}`, "u").test(t) ? 4 : t.includes(w) ? 3 : s.includes(w) ? 1 : 0; if (!x) return { h, score: 0 }; score += x; }
      return { h, score };
    }).filter((x) => x.score > 0);
    const order = ["Do", "Yours", "Screens", "Pools", "Funds", "Fixed rates", "Floating rates", "Stocks", "Halal check", "Questions"];
    const top = scored.sort((a, b) => b.score - a.score).slice(0, 14).map((x) => x.h);
    const found = order.flatMap((g) => top.filter((h) => h.group === g).slice(0, 5));
    return [...found, { key: "ask", group: "Assistant", icon: "Ask", title: `Ask ${SHORT}: “${q.trim().slice(0, 80)}”`, sub: "", go: () => { const text = q.trim(); close(false); openAsk({ q: text }); } } as Hit];
  // `close` and `router` don't change what is found
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, open, path, fixed.data, floating.data, pools.data, mine.data, loop, address]);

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
      <button ref={opener} type="button" className="searchbtn" aria-label="Search or ask" data-guide="search" onClick={() => setOpen(true)}><Icon name="Search" /><span>Search<span className="orask"> or ask</span></span><kbd>Ctrl K</kbd></button>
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
