"use client";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useAccount } from "wagmi";
import { SHORT } from "@/lib/brand";
import { say } from "@/lib/flow";
import { back, BASICS, DOOR, follow, LESSONS, type Lesson, lessonAt, lessonBy, lit, next, placeCard, scrollFor, type Tour } from "@/lib/guide";
import { closeGuide, finished, guideOff, offer, offered, openGuides, setGuide, setGuideOff, startBasics, startGuide, useDone, useGuide, useGuideOff, wasDone } from "@/lib/guideStore";
import { look, useLooking } from "@/lib/look";
import { activeHref, lineOf, SCREENS } from "@/lib/nav";
import { getPrefs } from "@/lib/prefs";
import { useMounted } from "@/lib/useMounted";
import { useComingBack } from "./door/Door";
import { Icon } from "./icons";
import { Mark } from "./Logo";
import { Iso } from "./Marks";

/** The page someone is on, with no slash at the end. */
const usePath = () => usePathname().replace(/\/$/, "");
const artOf = (l: Lesson) => SCREENS.find((s) => s.href === l.href)?.art ?? (l.id === DOOR.id ? "access" : "more");
/** Is it really on screen? A menu that's hidden on a phone is still in the page. */
const seen = (sel: string, root: ParentNode = document) => [...root.querySelectorAll<HTMLElement>(sel)].find((e) => e.getClientRects().length > 0) ?? null;
/** The first choice that's there. Choices are split by a bar. */
const find = (at: string) => at.split("|").reduce<HTMLElement | null>((el, sel) => el ?? seen(sel.trim()), null);
const there = (at: string) => !!find(at);
/** The button that leads to a screen: a switch or a row on this page, a line in the menu, the tab bar, or behind More. */
const wayTo = (href: string, here: string) => seen(`.duo a[href="${href}"], .leads a[href="${href}"], .side a[href="${href}"], .tabbar a[href="${href}"]`) ?? seen(`.side a[href="${lineOf(href)?.href}"]`) ?? (here === "/app/more" ? seen(`main a[href="${href}"]`) : null) ?? seen(`.side a[href="/app/more"], .tabbar a[href="/app/more"]`);
/** What to call that button when it has another name, because the screen shares a line in the menu or sits behind More. */
const nameOf = (el: HTMLElement | null, href: string) => (!el || el.closest(".duo, main") ? "" : el.getAttribute("href") === href ? (el.closest(".side") && lineOf(href)?.tabs ? lineOf(href)!.label : "") : el.getAttribute("href") === "/app/more" ? "More" : lineOf(href)?.label ?? "More");

/** A window that takes the focus, gives it back, and closes with Escape. */
function useWindow(close: () => void) {
  const box = useRef<HTMLDivElement>(null), shut = useRef(close);
  shut.current = close;
  useEffect(() => {
    const from = document.activeElement as HTMLElement | null, key = (e: KeyboardEvent) => { if (e.key === "Escape") shut.current(); };
    box.current?.focus();
    addEventListener("keydown", key);
    return () => { removeEventListener("keydown", key); from?.focus?.(); };
  }, []);
  return box;
}

/** Bulan's offer to help, the list of guides, and the guide itself that shows where to press. */
export function Guide() {
  const g = useGuide(), mounted = useMounted();
  if (!mounted || !g.show) return null;
  return g.show === "offer" ? <Offer asked={!!g.asked} /> : createPortal(g.show === "list" ? <List ended={!!g.ended} /> : g.tour ? <Lit tour={g.tour} /> : null, document.body);
}

/** Signed out, and not looking around yet. */
const useOutside = () => { const { status } = useAccount(), looking = useLooking(); return status !== "connected" && !looking; };

/** The question mark on every page. It opens Bulan's small chat, and closes it again. */
export function HelpButton() {
  const g = useGuide(), open = g.show === "offer", here = usePath(), outside = useOutside(), coming = useComingBack(), mounted = useMounted(), id = outside ? DOOR.id : lessonAt(activeHref(here))?.id;
  // Bulan offers once a visit for each page they haven't had a guide for. It waits for the page to settle, and never talks over an open window.
  useEffect(() => {
    if (!mounted || coming || !id || guideOff() || offered(id) || wasDone(id)) return;
    const t = setTimeout(() => { if (!document.querySelector(".scrim, .splash, .walk, .ask[open]")) { offer(id); setGuide({ show: "offer", tour: null }); } }, 1_400);
    return () => clearTimeout(t);
  }, [mounted, coming, id, here]);
  return <button type="button" className="topic helpkey" aria-label="Help with this page" title="Help with this page" aria-haspopup="dialog" aria-expanded={open} onClick={() => (open ? closeGuide() : setGuide({ show: "offer", tour: null, asked: true }))}>?</button>;
}

/** Bulan's chat, under the question mark. It covers little, blocks nothing, and goes away as soon as they get on with the page. */
function Offer({ asked }: { asked: boolean }) {
  const path = usePathname(), here = usePath(), outside = useOutside(), off = useGuideOff(), lesson = lessonAt(activeHref(here)), box = useRef<HTMLDivElement>(null), from = useRef(path);
  const home = here === "/app" || outside, steps = lesson?.stops.filter((s) => !s.maybe).length ?? 0;
  useEffect(() => { if (from.current !== path) closeGuide(); }, [path]);
  useEffect(() => {
    if (asked) box.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") closeGuide(); }, away = (e: PointerEvent) => { if (!(e.target as HTMLElement).closest(".offer, .helpkey")) closeGuide(); };
    const put = () => { const q = document.querySelector(".helpkey")?.getBoundingClientRect(), b = box.current; if (!q || !b) return; const right = Math.max(12, Math.min(innerWidth - q.right - 8, innerWidth - b.offsetWidth - 12)); Object.assign(b.style, { top: `${q.bottom + 14}px`, right: `${right}px` }); b.style.setProperty("--tip", `${innerWidth - right - q.left - q.width / 2 - 8}px`); };
    put();
    addEventListener("keydown", key); addEventListener("pointerdown", away); addEventListener("resize", put);
    return () => { removeEventListener("keydown", key); removeEventListener("pointerdown", away); removeEventListener("resize", put); };
  }, [asked]);
  return (
    <div className="offer" ref={box} tabIndex={-1} role="dialog" aria-labelledby="offer-title" aria-describedby="offer-text">
      <div className="offerhead"><Mark size={34} /><b id="offer-title">{home ? `New to ${SHORT}?` : lesson ? lesson.name : "Need a hand?"}</b><button type="button" className="iconbtn" aria-label="Close" onClick={closeGuide}><Icon name="Close" /></button></div>
      <p id="offer-text">{home ? "I can show you how to add money and start earning." : lesson ? `Want me to show you where to press? ${steps === 1 ? "It’s one step." : `It’s ${steps} short steps.`}` : "Pick any screen, and I’ll show you where to press."}</p>
      <div className="offerbtns">
        {(home || lesson) && <button type="button" className="btn sm" onClick={() => (home ? startBasics(here, outside) : startGuide([lesson!.id], here, outside && here !== "/app/settings"))}>Show me</button>}
        <button type="button" className={home || lesson ? "textbtn" : "btn sm"} onClick={() => openGuides()}>All guides</button>
      </div>
      <label className="never"><input type="checkbox" checked={off} onChange={(e) => setGuideOff(e.target.checked)} /><span>Don’t offer again</span></label>
    </div>
  );
}

function List({ ended }: { ended: boolean }) {
  const here = usePath(), outside = useOutside(), done = useDone(), box = useWindow(closeGuide);
  const row = (l: Lesson) => (
    <li key={l.id}><button type="button" onClick={() => startGuide([l.id], here, outside && l.id !== "settings" && l.id !== "ask")}>
      <Iso name={artOf(l)} size={42} /><span>{l.name}</span>{done.includes(l.id) && <i className="ticked" role="img" aria-label="Seen">✓</i>}
    </button></li>
  );
  return (
    <div className="scrim" onClick={closeGuide}>
      <div className="dialog guides" ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="guides-title" onClick={(e) => e.stopPropagation()}>
        <div className="dhead"><h2 id="guides-title">{ended ? "Now you know your way" : "Guides"}</h2><button type="button" className="iconbtn" aria-label="Close" onClick={closeGuide}><Icon name="Close" /></button></div>
        <p>{ended ? "That was the tour. Come back to any part of it, or see the other screens." : "Pick a screen, and we’ll show you where to press."}</p>
        <h3>The tour</h3><ul>{LESSONS.filter((l) => l.basic).map(row)}</ul>
        <h3>More screens</h3><ul>{LESSONS.filter((l) => !l.basic).map(row)}</ul>
        {ended ? <button type="button" className="btn full" onClick={closeGuide}>Start using {SHORT}</button> : <button type="button" className="btn full" onClick={() => startBasics(here, outside)}>Take the whole tour</button>}
      </div>
    </div>
  );
}

/** One thing lit, the rest dimmed, and a card that says what it is. */
function Lit({ tour }: { tour: Tour }) {
  const here = usePath(), router = useRouter(), { status } = useAccount();
  const lesson = lessonBy(tour.ids[tour.at])!, way = tour.stop < 0, stop = way ? null : lesson.stops[tour.stop], door = lesson.id === DOOR.id;
  const [behind, setBehind] = useState(""), [nudge, setNudge] = useState(0);
  const root = useRef<HTMLDivElement>(null), hole = useRef<HTMLDivElement>(null), card = useRef<HTMLDivElement>(null), hand = useRef<HTMLSpanElement>(null), panes = useRef<(HTMLDivElement | null)[]>([]);

  const move = useCallback((t: Tour | null) => {
    if (tour.stop >= 0 && t?.at !== tour.at) finished(lesson.id);
    if (t) return setGuide({ show: "tour", tour: t });
    if (tour.ids.length < BASICS.length) { closeGuide(); return say(`That’s it for ${lesson.name}`); }
    setGuideOff(true);
    openGuides(true);
  }, [tour, lesson]);
  const onNext = useCallback(() => {
    if (way) return router.push(lesson.href!);
    if (door) look(true);
    const t = next(tour, here, there);
    if (t?.to) router.push(t.to);
    move(t);
  }, [way, door, lesson, tour, here, router, move]);
  const before = way || tour.stop > 0 || tour.at > 0 ? back(tour, here, there) : null;
  const onBack = useCallback(() => {
    const t = back(tour, here, there);
    if (!t) return;
    if (t.to) router.push(t.to);
    setGuide({ show: "tour", tour: t });
  }, [tour, here, router]);
  const leave = () => { closeGuide(); say("Press ? at the top any time you need a guide"); };

  // Pressing the real thing moves the guide on, and so does signing in.
  useEffect(() => {
    if (door && status === "connected") return move(next(tour, here, there));
    const t = follow(tour, here);
    if (t !== tour) setGuide({ show: "tour", tour: t });
  }, [tour, here, door, status, move]);

  // An optional thing that goes away has done its job, like the free coins button once the coins are there.
  useEffect(() => {
    if (!stop?.maybe) return;
    let met = false, gone = 0;
    const t = setInterval(() => {
      if (document.querySelector(".scrim, .splash")) return;
      if (there(stop.at)) { met = true; gone = 0; } else if (met && ++gone > 3) onNext();
    }, 200);
    return () => clearInterval(t);
  }, [stop, onNext]);

  // Follow the thing on screen, whatever scrolls, loads or changes size.
  useEffect(() => {
    const box = root.current!, sheet = card.current!, calm = getPrefs().calm || matchMedia("(prefers-reduced-motion: reduce)").matches, began = performance.now();
    let id = 0, last = "", brought = -Infinity, theirs = false;
    const mine = () => { theirs = true; };
    const opts = { passive: true } as const;
    addEventListener("wheel", mine, opts); addEventListener("touchmove", mine, opts);
    box.classList.add("go");
    const settle = setTimeout(() => box.classList.remove("go"), 460);
    const tick = (now: number) => {
      id = requestAnimationFrame(tick);
      const busy = !!document.querySelector(".scrim, .splash");
      if (box.hidden !== busy) { box.hidden = busy; last = ""; if (!busy) sheet.focus({ preventScroll: true }); }
      if (busy) return;
      const el = way ? wayTo(lesson.href!, here) : find(stop!.at);
      setBehind(way ? nameOf(el, lesson.href!) : "");
      const bar = el?.closest(".side, .tabbar, .top"), head = bar ? 0 : (document.querySelector(".page > .top")?.getBoundingClientRect().bottom ?? 0);
      const view = { width: document.documentElement.clientWidth, height: innerHeight, head }, size = { width: sheet.offsetWidth, height: sheet.offsetHeight };
      if (el && !theirs && now - began < 3000 && now - brought > 450) {
        brought = now;
        if (bar) el.scrollIntoView({ block: "nearest" });
        // A few pixels aren't worth moving the page for, unless the bar along the top is covering them.
        else { const at = el.getBoundingClientRect(), by = scrollFor(at, size, view); if (Math.abs(by) > (at.top - 10 < head ? 2 : 30)) scrollBy({ top: by, behavior: calm ? "auto" : "smooth" }); }
      }
      let light = el ? lit(el.getBoundingClientRect(), view) : null;
      const spot = placeCard(light, size, view);
      // Something taller than the space above the card stops where the card starts.
      if (light && view.width < 700 && spot.side === "over" && light.top + 60 < spot.top) light = { ...light, height: Math.min(light.height, spot.top - 12 - light.top) };
      const key = [light && [light.left, light.top, light.width, light.height].map(Math.round), spot.left, spot.top, spot.side, spot.tip].join();
      if (key === last) return;
      last = key;
      const put = (e: HTMLElement | null, l: number, t: number, w: number, h: number) => { if (e) Object.assign(e.style, { left: `${l}px`, top: `${t}px`, width: `${Math.max(0, w)}px`, height: `${Math.max(0, h)}px` }); };
      box.classList.toggle("bare", !light);
      const b = light ?? { left: 0, top: 0, width: 0, height: view.height }, r = b.left + b.width, low = b.top + b.height;
      if (light) put(hole.current, b.left, b.top, b.width, b.height);
      put(panes.current[0], 0, 0, view.width, b.top); put(panes.current[1], 0, low, view.width, view.height - low);
      put(panes.current[2], 0, b.top, b.left, b.height); put(panes.current[3], r, b.top, view.width - r, b.height);
      if (hand.current) Object.assign(hand.current.style, { left: `${Math.min(r - 34, view.width - 46)}px`, top: `${Math.min(low - 24, view.height - 52)}px` });
      Object.assign(sheet.style, { left: `${spot.left}px`, top: `${spot.top}px` });
      sheet.style.setProperty("--tip", `${spot.tip}px`);
      sheet.dataset.side = spot.side;
    };
    id = requestAnimationFrame(tick);
    sheet.focus({ preventScroll: true });
    return () => { cancelAnimationFrame(id); clearTimeout(settle); removeEventListener("wheel", mine); removeEventListener("touchmove", mine); };
  }, [tour, here, way, stop, lesson]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (root.current?.hidden) return;
      const typing = (e.target as HTMLElement | null)?.closest?.("input, textarea, select, [contenteditable]");
      if (e.key === "Escape") leave();
      else if (e.key === "ArrowRight" && !typing) onNext();
      else if (e.key === "ArrowLeft" && !typing) onBack();
      else if (e.key === "Tab" && card.current?.contains(document.activeElement)) {
        // Tab goes round the card. Next does everything a press on the page would.
        const all = [...card.current.querySelectorAll<HTMLElement>("button:not(:disabled)")], first = all[0], end = all.at(-1);
        if (e.shiftKey && (document.activeElement === first || document.activeElement === card.current)) { e.preventDefault(); end?.focus(); } else if (!e.shiftKey && document.activeElement === end) { e.preventDefault(); first?.focus(); }
      }
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [onNext, onBack]);

  const many = tour.ids.length > 1, last = !way && !next(tour, here, there);
  const title = way ? `Press ${behind || lesson.name}` : stop!.title;
  const text = way ? (behind ? `${lesson.name} is in there.` : SCREENS.find((s) => s.href === lesson.href)!.what) : stop!.text;
  /** Only the ones this person will see. */
  const steps = lesson.stops.filter((s) => !s.maybe || there(s.at)).length;
  return (
    <div className={`walk${way || door ? " press" : ""}`} ref={root}>
      {[0, 1, 2, 3].map((i) => <div key={i} className="walkpane" ref={(e) => { panes.current[i] = e; }} onClick={() => setNudge((n) => n + 1)} />)}
      <div className="walkhole" ref={hole} />
      {(way || door) && <span className="walkhand" ref={hand} aria-hidden="true"><svg viewBox="0 0 34 40"><path d="M11 21V5.5a3.2 3.2 0 0 1 6.4 0V16l9.6 1.9a5 5 0 0 1 4 5.6l-1.1 8.2a7.5 7.5 0 0 1-7.4 6.3h-5.3a7.5 7.5 0 0 1-5.9-2.9L3.2 24.7a3 3 0 0 1 4.5-3.9z" /></svg></span>}
      <div className="walkcard" ref={card} tabIndex={-1} role="dialog" aria-labelledby="tour-title" aria-describedby="tour-text">
        {many && <i className="walkbar" aria-hidden="true"><i style={{ width: `${((tour.at + (Math.max(0, tour.stop) + (way ? 0 : 1)) / lesson.stops.length) / tour.ids.length) * 100}%` }} /></i>}
        <div key={nudge} className={nudge ? "walkin nudged" : "walkin"}>
          <div className="walkhead"><Iso name={artOf(lesson)} size={40} /><span><b>{lesson.name}</b><small>{many ? `Guide ${tour.at + 1} of ${tour.ids.length}` : `${steps} step${steps === 1 ? "" : "s"}`}</small></span><button type="button" className="iconbtn" aria-label="Close the guide" onClick={leave}><Icon name="Close" /></button></div>
          <div aria-live="polite"><h2 id="tour-title">{title}</h2><p id="tour-text">{text}</p></div>
          <div className="walkbtns">
            <button type="button" className="textbtn" onClick={() => openGuides()}>All guides</button>
            {before && <button type="button" className="btn line sm" onClick={onBack}>Back</button>}
            <button type="button" className="btn sm" onClick={onNext}>{door ? "Look around first" : last ? "Done" : "Next"}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
