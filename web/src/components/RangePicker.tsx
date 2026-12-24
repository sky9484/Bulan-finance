"use client";
import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { RANGES, VIEWS } from "@/lib/pools";
import { around, EVERY, fmtPrice, isEvery, moneyBetween, niceStep, readPrice, type Range, type Step } from "@/lib/range";
import { Icon } from "./icons";

const BARS = 60;
const away = (p: number, now: number) => {
  if (p === Infinity) return "No upper limit";
  if (p <= 0) return "No lower limit";
  const d = (p / now - 1) * 100, n = Math.abs(d);
  return n < 0.005 ? "Today’s price" : `${n.toFixed(n < 1 ? 2 : 1)}% ${d < 0 ? "below" : "above"} today`;
};
const short = (p: number, now: number) => { const d = (p / now - 1) * 100; return `${d < 0 ? "−" : "+"}${Math.abs(d).toFixed(Math.abs(d) < 1 ? 2 : Math.abs(d) < 10 ? 1 : 0)}%`; };

type Props = {
  a: string; b: string;
  /** What one \`a\` costs in \`b\` right now. */
  now: number;
  value: Range; onChange: (r: Range) => void;
  /** Coins that share a value need a much closer look. */
  same: boolean;
  /** Where everyone's money sits, if we know. */
  steps?: readonly Step[];
  /** Moves a price to the nearest one the pool can really use. */
  snap?: (p: number) => number;
  disabled?: boolean;
};

/** Pick a lowest and a highest price: drag either end, drag the middle to move both, type a price, or use the arrow keys. */
export function RangePicker({ a, b, now, value, onChange, same, steps, snap, disabled }: Props) {
  const kind = same ? "same" : "moves", views = VIEWS[kind], every = isEvery(value);
  const plot = useRef<HTMLDivElement>(null), drag = useRef<{ what: "lo" | "hi" | "both"; from: number; was: Range } | null>(null);
  const [zoom, setZoom] = useState<number | null>(null), [held, setHeld] = useState<string | null>(null);
  // Until someone zooms or drags, the picture is just wide enough for the whole range.
  const fit = every ? views.length - 1 : Math.max(0, [...views.map((v) => value.lo >= now * (1 - v * 0.94) && value.hi <= now * (1 + v * 0.94)), true].indexOf(true));
  const look = Math.min(zoom ?? fit, views.length - 1), min = now * (1 - views[look]), max = now * (1 + views[look]), wide = max - min;
  const step = niceStep(wide), clean = (p: number) => Number(p.toPrecision(12));
  const tidy = (p: number) => (snap ? snap(p) : clean(Math.round(p / step) * step));
  const at = (p: number) => Math.min(1, Math.max(0, (p - min) / wide)), left = (p: number) => `${at(p) * 100}%`;
  const least = snap ? 0 : step;

  const put = (r: Range) => { if (!disabled && r.lo < r.hi) onChange(r); };
  const setLo = (p: number) => put({ lo: Math.min(tidy(p), value.hi - least), hi: value.hi });
  const setHi = (p: number) => put({ lo: value.lo, hi: Math.max(tidy(p), value.lo + least) });

  const bars = useMemo(() => {
    const w = wide / BARS, known = !!steps?.length;
    const sums = Array.from({ length: BARS }, (_, i) => (known ? moneyBetween(steps, min + i * w, min + (i + 1) * w, now) : 1));
    const top = Math.max(...sums, 0);
    return sums.map((s, i) => ({ mid: min + (i + 0.5) * w, h: !known ? 42 : top > 0 && s > 0 ? Math.max(2.5, (s / top) * 100) : 0 }));
  }, [steps, min, wide, now]);

  const price = (e: PointerEvent) => { const r = plot.current!.getBoundingClientRect(); return min + Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * wide; };
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (disabled || e.button > 0) return;
    const p = price(e), grip = (e.target as Element).closest<HTMLElement>("[data-grip]")?.dataset.grip as "lo" | "hi" | undefined;
    const inside = !every && p > value.lo && p < value.hi;
    const what = grip ?? (inside ? "both" : Math.abs(p - value.lo) < Math.abs(p - value.hi) ? "lo" : "hi");
    drag.current = { what, from: p, was: { lo: Math.max(value.lo, min), hi: Math.min(value.hi, max) } };
    setZoom(look);
    setHeld(what);
    e.currentTarget.setPointerCapture(e.pointerId);
    if (!grip && !inside) (what === "lo" ? setLo : setHi)(p);
    plot.current!.querySelector<HTMLElement>(`[data-grip="${what === "hi" ? "hi" : "lo"}"]`)?.focus({ preventScroll: true });
    e.preventDefault();
  };
  const pull = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const p = price(e);
    if (d.what === "lo") setLo(p);
    else if (d.what === "hi") setHi(p);
    else {
      const by = Math.min(max - d.was.hi, Math.max(min - d.was.lo, p - d.from));
      put({ lo: tidy(d.was.lo + by), hi: tidy(d.was.hi + by) });
    }
  };
  const drop = () => { drag.current = null; setHeld(null); };
  const keys = (which: "lo" | "hi") => (e: KeyboardEvent) => {
    const n = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key];
    if (!n) return;
    e.preventDefault();
    nudge(which, n);
  };
  const nudge = (which: "lo" | "hi", n: number) => {
    const from = which === "lo" ? Math.max(value.lo, min) : Math.min(value.hi, max), set = which === "lo" ? setLo : setHi;
    // A pool's own steps can be wider than ours, so keep going until the price really changes.
    for (let i = 1, to = from; i < 40 && to === from; i++) { to = tidy(from + n * i * step); if (to !== from) set(to); }
  };
  const quick = (r: Range) => { setZoom(null); put(isEvery(r) || !snap ? r : { lo: snap(r.lo), hi: snap(r.hi) }); };
  const same2 = (x: number, y: number) => x === y || Math.abs(x / y - 1) < 1e-6;

  const grip = (which: "lo" | "hi") => {
    const p = value[which], x = at(p);
    return (
      <div key={which} className={`rnggrip ${which}${which === "lo" ? (x < 0.13 ? " flip" : "") : x > 0.87 ? " flip" : ""}`} data-grip={which} data-held={held === which || held === "both" || undefined} style={{ left: left(p) }} role="slider" tabIndex={disabled ? -1 : 0}
        aria-label={which === "lo" ? "Lowest price" : "Highest price"} aria-valuemin={clean(min)} aria-valuemax={clean(max)} aria-valuenow={clean(Math.min(max, Math.max(min, p)))} aria-valuetext={p === Infinity || p <= 0 ? "No limit" : `${fmtPrice(p)} ${b} for one ${a}`} aria-disabled={disabled} onKeyDown={keys(which)}>
        <i /><span>{p === Infinity || p <= 0 ? "Any" : short(p, now)}</span>
      </div>
    );
  };

  return (
    <div className="rng">
      <div className="rngtop">
        <b>Your price range</b>
        <div className="rngzoom">
          <button type="button" aria-label="Look wider" title="Look wider" disabled={look === views.length - 1} onClick={() => setZoom(look + 1)}>−</button>
          <button type="button" aria-label="Look closer" title="Look closer" disabled={look === 0} onClick={() => setZoom(look - 1)}>+</button>
        </div>
      </div>
      <div className="rngquick" role="group" aria-label="Ready-made ranges">
        {RANGES[kind].map((x) => { const r = around(now, x), t = snap ? { lo: snap(r.lo), hi: snap(r.hi) } : r; return <button key={x} type="button" disabled={disabled} aria-pressed={!every && same2(value.lo, t.lo) && same2(value.hi, t.hi)} onClick={() => quick(r)}>±{x}%</button>; })}
        <button type="button" disabled={disabled} aria-pressed={every} onClick={() => quick(EVERY)}>Any price</button>
      </div>
      <div className="rngplot" ref={plot} data-held={held ?? undefined} data-off={disabled || undefined} onPointerDown={down} onPointerMove={pull} onPointerUp={drop} onPointerCancel={drop}>
        <svg viewBox={`0 0 ${BARS} 100`} preserveAspectRatio="none" aria-hidden="true">{bars.map((x, i) => <rect key={i} x={i + 0.14} width={0.72} y={100 - x.h} height={x.h} className={x.mid >= value.lo && x.mid <= value.hi ? "in" : ""} />)}</svg>
        <div className="rngband" style={{ left: left(value.lo), right: `${(1 - at(value.hi)) * 100}%` }} />
        <div className="rngnow" style={{ left: left(now) }} aria-hidden="true" />
        {grip("lo")}{grip("hi")}
      </div>
      <div className="rngends" aria-hidden="true"><span>{fmtPrice(min)}</span><b>Today {fmtPrice(now)}</b><span>{fmtPrice(max)}</span></div>
      <div className="rngboxes">
        <PriceBox label="Lowest price" unit={b} p={value.lo} hint={away(value.lo, now)} disabled={disabled} onSet={(p) => { setZoom(null); setLo(p); }} onNudge={(n) => nudge("lo", n)} ok={(p) => p < value.hi} />
        <PriceBox label="Highest price" unit={b} p={value.hi} hint={away(value.hi, now)} disabled={disabled} onSet={(p) => { setZoom(null); setHi(p); }} onNudge={(n) => nudge("hi", n)} ok={(p) => p > value.lo} />
      </div>
    </div>
  );
}

function PriceBox({ label, unit, p, hint, onSet, onNudge, ok, disabled }: { label: string; unit: string; p: number; hint: string; onSet: (p: number) => void; onNudge: (n: number) => void; ok: (p: number) => boolean; disabled?: boolean }) {
  const [typed, setTyped] = useState<string | null>(null);
  const id = `rng-${label.split(" ")[0].toLowerCase()}`, want = typed === null ? null : readPrice(typed), wrong = typed !== null && typed.trim() !== "" && (want === null || !ok(want));
  const done = () => { if (want !== null && !wrong) onSet(want); setTyped(null); };
  return (
    <div className="rngbox">
      <label htmlFor={id}>{label}<small>{unit}</small></label>
      <div>
        <button type="button" aria-label={`${label} down`} disabled={disabled} onClick={() => onNudge(-1)}>−</button>
        <input id={id} inputMode="decimal" autoComplete="off" disabled={disabled} aria-invalid={wrong || undefined} aria-describedby={`${id}-hint`} value={typed ?? fmtPrice(p)} onFocus={(e) => { setTyped(p > 0 && p !== Infinity ? fmtPrice(p) : ""); const t = e.currentTarget; requestAnimationFrame(() => t.select()); }} onChange={(e) => setTyped(e.target.value)} onBlur={done} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />
        <button type="button" aria-label={`${label} up`} disabled={disabled} onClick={() => onNudge(1)}>+</button>
      </div>
      <small id={`${id}-hint`}>{wrong ? <span className="down"><Icon name="Warning" />{want === null ? "Type a price" : "Lowest must be under highest"}</span> : hint}</small>
    </div>
  );
}
