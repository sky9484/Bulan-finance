"use client";
import { AreaSeries, BarSeries, CandlestickSeries, ColorType, createChart, HistogramSeries, LineSeries, LineStyle, type IChartApi, type ISeriesApi, type ISeriesPrimitive, type Logical, type SeriesType, type Time, type UTCTimestamp } from "lightweight-charts";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { average, INTERVALS, isInterval, pairOf, STEP, type Candle, type Interval } from "@/lib/candles";
import { MARKS_EVENT, setOpenChart } from "@/lib/chartnow";
import { usd } from "@/lib/chartread";
import { bracketFrom, bracketSays, cleanShapes, COLORS, handles, KIND_NAME, LABEL, MOST, moved, newId, toIndex, toTime, touches, type Kind, type Point, type Shape, type XY } from "@/lib/draw";
import { useCandles } from "@/lib/live";
import { useDark } from "@/lib/prefs";
import { MoonLoader } from "./Flow";
import { Icon, type IconName } from "./icons";
import { Choice } from "./ui";

const LOOKS = [["candles", "Candles"], ["bars", "Bars"], ["line", "Line"], ["area", "Area"]] as const;
type Look = (typeof LOOKS)[number][0];
type View = { interval: Interval; look: Look; avg: boolean; vol: boolean };
const VIEW_SLOT = "bulan.chartview.v1", SAVED = "bulan.chart.";
const TOOLS: [Kind | "cursor", IconName, string][] = [
  ["cursor", "Cursor", "Move and pick"],
  ["line", "Line", "Line: drag from one point to another"],
  ["level", "Level", "Price line: tap a price"],
  ["box", "Box", "Box: drag across an area"],
  ["bracket", "Bracket", "Bracket: drag from entry to target, then move the stop"],
  ["measure", "Measure", "Measure: drag to see the change"],
  ["text", "Text", "Note: tap, then type"],
];
const read = (key: string): unknown => { try { return JSON.parse(localStorage.getItem(key) ?? "null"); } catch { return null; } };
const write = (key: string, v: unknown) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* private window: it lasts until the tab closes */ } };
function startView(): View {
  const v = (read(VIEW_SLOT) ?? {}) as Partial<View>;
  return { interval: isInterval(v.interval) ? v.interval : "1h", look: LOOKS.some(([k]) => k === v.look) ? v.look! : "candles", avg: v.avg !== false, vol: v.vol !== false };
}

type Palette = { up: string; down: string; ink: string; soft: string; rule: string; solid: string; draw: string[]; font: string };
function palette(el: Element): Palette {
  const s = getComputedStyle(el), v = (n: string) => s.getPropertyValue(n).trim();
  return { up: v("--up"), down: v("--down"), ink: v("--ink"), soft: v("--soft"), rule: v("--rule"), solid: v("--solid"), draw: Array.from({ length: COLORS }, (_, i) => v(`--c${i}`)), font: s.fontFamily };
}

/** Everything the pointer and the painter need, kept outside React so drawing stays smooth. */
type Live = {
  chart: IChartApi; main: ISeriesApi<SeriesType> | null; vol: ISeriesApi<"Histogram">; a20: ISeriesApi<"Line">; a50: ISeriesApi<"Line">;
  layer: Layer; colors: Palette; data: Candle[]; times: number[]; step: number; shown: string;
};
type Draft = { kind: Kind; a: Point; b: Point; from: XY; waiting: boolean };
type Drag = { shape: Shape; handle: number | null; i: number; p: number; before: Shape[]; changed: boolean };

/** Draws on the chart's own canvas, so drawings move with the bars and never lag behind. */
class Layer implements ISeriesPrimitive<Time> {
  refresh = () => {};
  private views = [{ zOrder: () => "top" as const, renderer: () => ({ draw: (t: { useMediaCoordinateSpace: (f: (s: { context: CanvasRenderingContext2D; mediaSize: { width: number; height: number } }) => void) => void }) => t.useMediaCoordinateSpace(({ context, mediaSize }) => this.paint(context, mediaSize.width, mediaSize.height)) }) }];
  constructor(private paint: (c: CanvasRenderingContext2D, w: number, h: number) => void) {}
  attached(p: { requestUpdate: () => void }) { this.refresh = p.requestUpdate; }
  detached() { this.refresh = () => {}; }
  updateAllViews() {}
  paneViews() { return this.views; }
}

function chip(c: CanvasRenderingContext2D, words: string, x: number, y: number, color: string, k: Palette, w: number, align: "left" | "center" = "left") {
  c.font = `600 13px ${k.font}`;
  const wide = c.measureText(words).width + 14, at = Math.max(4, Math.min(w - wide - 4, align === "center" ? x - wide / 2 : x));
  c.globalAlpha = 0.94; c.fillStyle = k.solid; c.beginPath(); c.roundRect(at, y - 11, wide, 22, 7); c.fill();
  c.globalAlpha = 1; c.fillStyle = color; c.textBaseline = "middle"; c.textAlign = "left"; c.fillText(words, at + 7, y + 0.5);
}
const signed = (n: number, digits = 1) => `${n < 0 ? "−" : "+"}${Math.abs(n).toFixed(digits)}%`;

function paintShape(c: CanvasRenderingContext2D, s: Shape, p: XY[], w: number, picked: boolean, k: Palette, bars: number) {
  const color = k.draw[s.color] || k.ink;
  c.save();
  c.lineWidth = picked ? 2.5 : 2; c.strokeStyle = color; c.lineJoin = "round"; c.lineCap = "round";
  if (s.by) c.setLineDash([7, 6]);
  const x1 = Math.min(p[0].x, p[1]?.x ?? 0), x2 = Math.max(p[0].x, p[1]?.x ?? 0);
  const area = (a: number, b: number, fill: string, alpha: number) => { c.globalAlpha = alpha; c.fillStyle = fill; c.fillRect(x1, Math.min(a, b), x2 - x1, Math.abs(a - b)); c.globalAlpha = 1; };
  if (s.kind === "line") {
    c.beginPath(); c.moveTo(p[0].x, p[0].y); c.lineTo(p[1].x, p[1].y); c.stroke();
    if (s.text) chip(c, s.text, (p[0].x + p[1].x) / 2, (p[0].y + p[1].y) / 2 - 18, color, k, w, "center");
  } else if (s.kind === "level") {
    c.beginPath(); c.moveTo(0, p[0].y); c.lineTo(w, p[0].y); c.stroke();
    chip(c, s.text ? `${s.text}, ${usd(s.pts[0].p)}` : usd(s.pts[0].p), 10, p[0].y, color, k, w);
  } else if (s.kind === "box") {
    area(p[0].y, p[1].y, color, 0.12);
    c.strokeRect(x1, Math.min(p[0].y, p[1].y), x2 - x1, Math.abs(p[0].y - p[1].y));
    if (s.text) chip(c, s.text, x1, Math.min(p[0].y, p[1].y) - 15, color, k, w);
  } else if (s.kind === "measure") {
    const up = s.pts[1].p >= s.pts[0].p, tone = up ? k.up : k.down, gap = s.pts[1].p - s.pts[0].p;
    area(p[0].y, p[1].y, tone, 0.14);
    c.strokeStyle = tone; c.setLineDash([4, 5]); c.strokeRect(x1, Math.min(p[0].y, p[1].y), x2 - x1, Math.abs(p[0].y - p[1].y));
    chip(c, `${gap < 0 ? "−" : "+"}${usd(Math.abs(gap))} (${signed((gap / s.pts[0].p) * 100, 2)}), ${bars} ${bars === 1 ? "bar" : "bars"}`, (x1 + x2) / 2, up ? p[1].y - 16 : p[1].y + 16, tone, k, w, "center");
  } else if (s.kind === "bracket") {
    const says = bracketSays(s.pts);
    area(p[0].y, p[1].y, k.up, 0.16); area(p[0].y, p[2].y, k.down, 0.16);
    const row = (y: number, col: string) => { c.strokeStyle = col; c.beginPath(); c.moveTo(x1, y); c.lineTo(x2, y); c.stroke(); };
    row(p[1].y, k.up); row(p[2].y, k.down); row(p[0].y, k.ink);
    const above = p[1].y < p[0].y ? -1 : 1;
    chip(c, `Target ${usd(s.pts[1].p)}, ${signed(says.up)}`, x1, p[1].y + above * 15, k.up, k, w);
    chip(c, `Entry ${usd(s.pts[0].p)}${says.ratio === null ? "" : `, 1 to ${says.ratio.toFixed(1)}`}`, x1, p[0].y, k.ink, k, w);
    chip(c, `Stop ${usd(s.pts[2].p)}, ${signed(says.down)}`, x1, p[2].y - above * 15, k.down, k, w);
  } else {
    c.font = `700 15px ${k.font}`; c.textBaseline = "middle"; c.lineWidth = 4; c.strokeStyle = k.solid; c.strokeText(s.text ?? "", p[0].x, p[0].y);
    c.fillStyle = color; c.fillText(s.text ?? "", p[0].x, p[0].y);
    if (picked) { const wide = c.measureText(s.text ?? "").width; c.lineWidth = 1.5; c.strokeStyle = color; c.strokeRect(p[0].x - 6, p[0].y - 13, wide + 12, 26); }
  }
  if (picked) {
    c.setLineDash([]); c.lineWidth = 2;
    for (const d of handles(s.kind, p)) { c.beginPath(); c.arc(d.x, d.y, 5.5, 0, 7); c.fillStyle = k.solid; c.fill(); c.strokeStyle = color; c.stroke(); }
  }
  c.restore();
}

/** What the pointer is on. Shows the newest bar when it isn't on any. */
function Legend({ data, avg, hover }: { data: Candle[]; avg: boolean; hover: RefObject<(i: number | null) => void> }) {
  const [at, setAt] = useState<number | null>(null);
  useEffect(() => { hover.current = setAt; }, [hover]);
  const i = at !== null && data[at] ? at : data.length - 1, c = data[i];
  if (!c) return null;
  const mean = (n: number) => (i >= n - 1 ? usd(data.slice(i - n + 1, i + 1).reduce((a, b) => a + b.c, 0) / n) : "—");
  const move = ((c.c - c.o) / c.o) * 100;
  return (
    <div className="legend num">
      <p><span>Open <b>{usd(c.o)}</b></span><span>High <b>{usd(c.h)}</b></span><span>Low <b>{usd(c.l)}</b></span><span>Close <b>{usd(c.c)}</b></span><b className={move < 0 ? "dn" : "upp"}>{signed(move, 2)}</b></p>
      {avg && <p><span><i className="k20" />Average of 20 <b>{mean(20)}</b></span><span><i className="k50" />Average of 50 <b>{mean(50)}</b></span></p>}
    </div>
  );
}

export default function StockChart({ ticker, name }: { ticker: string; name: string }) {
  const dark = useDark();
  const plot = useRef<HTMLDivElement>(null), live = useRef<Live | null>(null), hover = useRef<(i: number | null) => void>(() => {});
  const [view, setView] = useState(startView);
  const [shapes, setShapes] = useState<Shape[]>(() => cleanShapes(read(SAVED + ticker)));
  const [marks, setMarks] = useState<Shape[]>([]);
  const [tool, setTool] = useState<Kind | "cursor">("cursor");
  const [picked, setPicked] = useState<string | null>(null);
  const [typing, setTyping] = useState<{ id: string | null; at: XY; point: Point; text: string } | null>(null);
  const [full, setFull] = useState(false);
  const [past, setPast] = useState<Shape[][]>([]);
  const q = useCandles(ticker, view.interval);
  const draft = useRef<Draft | null>(null), drag = useRef<Drag | null>(null);
  // The painter and the pointer always see the newest state.
  const now = useRef({ shapes, marks, tool, picked }); now.current = { shapes, marks, tool, picked };

  const change = useCallback((next: Shape[], before = now.current.shapes) => { setPast((h) => [...h.slice(-30), before]); setShapes(next); }, []);
  const look = (v: Partial<View>) => setView((o) => { const n = { ...o, ...v }; write(VIEW_SLOT, n); return n; });
  const place = (p: Point): XY | null => {
    const L = live.current;
    if (!L?.main || !L.times.length) return null;
    const x = L.chart.timeScale().logicalToCoordinate(toIndex(L.times, L.step, p.t) as Logical), y = L.main.priceToCoordinate(p.p);
    return x === null || y === null ? null : { x, y };
  };
  const places = (s: Shape) => { const p = s.pts.map(place); return p.every((x) => x !== null) ? (p as XY[]) : null; };

  /* the chart itself, made once */
  useEffect(() => {
    const el = plot.current!, colors = palette(el);
    const chart = createChart(el, {
      autoSize: true,
      layout: { background: { type: ColorType.Solid, color: "transparent" }, fontFamily: colors.font, fontSize: 13, attributionLogo: true },
      grid: { vertLines: { visible: false } },
      rightPriceScale: { borderVisible: false }, timeScale: { borderVisible: false, rightOffset: 6, minBarSpacing: 1.5, secondsVisible: false },
      crosshair: { mode: 0 }, handleScroll: { vertTouchDrag: false }, localization: { priceFormatter: usd, locale: "en-GB" },
    });
    const layer = new Layer((c, w) => {
      const L = live.current;
      if (!L?.times.length) return;
      const { shapes: mine, marks: ours, picked: on } = now.current, d = draft.current;
      const all = [...ours, ...mine, ...(d ? [fromDraft(d)] : [])];
      for (const s of all) {
        const p = places(s);
        if (p) paintShape(c, s, p, w, s.id === on, L.colors, s.kind === "measure" ? Math.abs(Math.round(toIndex(L.times, L.step, s.pts[1].t) - toIndex(L.times, L.step, s.pts[0].t))) : 0);
      }
    });
    const quiet = { lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false, lineWidth: 2 } as const;
    const vol = chart.addSeries(HistogramSeries, { priceScaleId: "vol", priceFormat: { type: "volume" }, lastValueVisible: false, priceLineVisible: false });
    chart.priceScale("vol").applyOptions({ scaleMargins: { top: 0.85, bottom: 0 } });
    live.current = { chart, main: null, vol, a20: chart.addSeries(LineSeries, quiet), a50: chart.addSeries(LineSeries, { ...quiet, lineStyle: LineStyle.Dashed }), layer, colors, data: [], times: [], step: STEP["1h"], shown: "" };
    chart.subscribeCrosshairMove((m) => hover.current(m.logical === undefined || m.point === undefined ? null : Math.round(m.logical)));
    return () => { live.current = null; setOpenChart(null); chart.remove(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* candles, bars, a line or an area */
  useEffect(() => {
    const L = live.current!, on = { priceLineStyle: LineStyle.Dotted } as const;
    const main = view.look === "candles" ? L.chart.addSeries(CandlestickSeries, on) : view.look === "bars" ? L.chart.addSeries(BarSeries, { ...on, thinBars: false }) : view.look === "line" ? L.chart.addSeries(LineSeries, { ...on, lineWidth: 2 }) : L.chart.addSeries(AreaSeries, { ...on, lineWidth: 2 });
    main.attachPrimitive(L.layer);
    L.main = main as ISeriesApi<SeriesType>;
    return () => { if (live.current) { main.detachPrimitive(L.layer); L.chart.removeSeries(main); L.main = null; } };
  }, [view.look]);

  /* colours, then bars */
  useEffect(() => {
    const L = live.current!, k = (L.colors = palette(plot.current!)), line = view.look === "line" || view.look === "area";
    L.chart.applyOptions({
      layout: { textColor: k.soft }, grid: { horzLines: { color: k.rule } }, crosshair: { vertLine: { color: k.soft, labelBackgroundColor: k.soft }, horzLine: { color: k.soft, labelBackgroundColor: k.soft } },
      timeScale: { timeVisible: view.interval !== "1d" && view.interval !== "1w" }, rightPriceScale: { scaleMargins: { top: 0.14, bottom: view.vol ? 0.2 : 0.08 } },
    });
    L.main!.applyOptions(line ? { color: k.up, lineColor: k.up, topColor: `${k.up}44`, bottomColor: `${k.up}05` } : { upColor: k.up, downColor: k.down, wickUpColor: k.up, wickDownColor: k.down, borderVisible: false });
    L.a20.applyOptions({ color: k.draw[2], visible: view.avg }); L.a50.applyOptions({ color: k.soft, visible: view.avg }); L.vol.applyOptions({ visible: view.vol });
    const data = q.data ?? [], t = (x: number) => x as UTCTimestamp;
    L.data = data; L.times = data.map((x) => x.t); L.step = STEP[view.interval];
    L.main!.setData(line ? data.map((x) => ({ time: t(x.t), value: x.c })) : data.map((x) => ({ time: t(x.t), open: x.o, high: x.h, low: x.l, close: x.c })));
    L.vol.setData(data.map((x) => ({ time: t(x.t), value: x.v, color: `${x.c < x.o ? k.down : k.up}55` })));
    L.a20.setData(average(data, 20).map((x) => ({ time: t(x.t), value: x.v }))); L.a50.setData(average(data, 50).map((x) => ({ time: t(x.t), value: x.v })));
    if (data.length && L.shown !== view.interval) {
      L.shown = view.interval;
      L.chart.timeScale().setVisibleLogicalRange({ from: data.length - Math.min(data.length, plot.current!.clientWidth < 560 ? 50 : 110), to: data.length + 6 });
    }
    }, [q.data, view, dark]);
  useEffect(() => { setOpenChart(q.data?.length ? { ticker, name, interval: view.interval, candles: q.data, drawings: shapes } : null); }, [q.data, view.interval, ticker, name, shapes]);

  useEffect(() => { live.current?.layer.refresh(); }, [shapes, marks, picked, tool]);
  useEffect(() => { write(SAVED + ticker, shapes.map(({ kind, pts, color, text }) => ({ kind, pts, color, text }))); }, [shapes, ticker]);
  useEffect(() => { setMarks([]); }, [view.interval]);
  useEffect(() => {
    const on = (e: Event) => setMarks((e as CustomEvent<Shape[]>).detail);
    addEventListener(MARKS_EVENT, on);
    return () => removeEventListener(MARKS_EVENT, on);
  }, []);
  useEffect(() => {
    if (!full) return;
    document.documentElement.style.overflow = "hidden";
    return () => { document.documentElement.style.overflow = ""; };
  }, [full]);

  const remove = useCallback((id: string) => { change(now.current.shapes.filter((s) => s.id !== id)); setPicked(null); }, [change]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const at = e.target as HTMLElement;
      if (at.closest?.("input,textarea,select,[role=dialog]")) return;
      if (e.key === "Escape") {
        if (draft.current || now.current.tool !== "cursor") { draft.current = null; setTool("cursor"); live.current?.layer.refresh(); }
        else if (now.current.picked) setPicked(null);
        else setFull(false);
      } else if ((e.key === "Delete" || e.key === "Backspace") && now.current.picked) { e.preventDefault(); remove(now.current.picked); }
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [remove]);

  /* the pointer: drawing, picking and dragging. Anything we don't use goes on to the chart. */
  useEffect(() => {
    const el = plot.current!;
    let taken = false;
    const spot = (e: PointerEvent) => {
      const L = live.current;
      if (!L?.main || !L.times.length) return null;
      const r = el.getBoundingClientRect(), xy = { x: e.clientX - r.left, y: e.clientY - r.top };
      const inside = xy.x >= 0 && xy.x < L.chart.timeScale().width() && xy.y >= 0 && xy.y < L.chart.panes()[0].getHeight();
      const i = L.chart.timeScale().coordinateToLogical(xy.x), p = L.main.coordinateToPrice(xy.y);
      if (i === null || p === null) return null;
      // Close to a bar's open, high, low or close, the point lands exactly on it.
      const bar = L.data[i], main = L.main;
      const price = bar ? [bar.o, bar.h, bar.l, bar.c].map((x) => ({ x, d: Math.abs((main.priceToCoordinate(x) ?? 1e9) - xy.y) })).sort((a, b) => a.d - b.d)[0] : null;
      return { L, xy, inside, i: i as number, p: p as number, point: { t: toTime(L.times, L.step, i), p: price && price.d < 7 ? price.x : (p as number) } };
    };
    const under = (xy: XY, reach: number): { s: Shape; h: number | "body" } | null => {
      const { shapes: mine, picked: on } = now.current, c = el.querySelector("canvas")?.getContext("2d");
      const order = [...mine].reverse().sort((a, b) => Number(b.id === on) - Number(a.id === on));
      for (const s of order) {
        const p = places(s);
        if (!p) continue;
        let wide = 0;
        if (s.kind === "text" && c) { c.save(); c.font = `700 15px ${live.current!.colors.font}`; wide = c.measureText(s.text ?? "").width; c.restore(); }
        const h = touches(s.kind, p, xy, s.id === on, reach, wide);
        if (h !== null) return { s, h };
      }
      return null;
    };
    const down = (e: PointerEvent) => {
      taken = false;
      const s = spot(e);
      if (e.button || !s?.inside) return;
      const { tool: t, shapes: mine } = now.current;
      if (t !== "cursor") {
        taken = true;
        el.setPointerCapture(e.pointerId);
        if (draft.current?.waiting) draft.current = { ...draft.current, b: s.point, waiting: false, from: { x: -99, y: -99 } };
        else draft.current = { kind: t, a: s.point, b: s.point, from: s.xy, waiting: false };
        s.L.layer.refresh();
        return;
      }
      const hit = under(s.xy, e.pointerType === "touch" ? 14 : 7);
      setPicked(hit?.s.id ?? null);
      if (hit) { taken = true; el.setPointerCapture(e.pointerId); drag.current = { shape: hit.s, handle: hit.h === "body" ? null : hit.h, i: s.i, p: s.p, before: mine, changed: false }; }
    };
    const move = (e: PointerEvent) => {
      const s = spot(e);
      if (!s) return;
      const d = draft.current, g = drag.current;
      if (d) { draft.current = d.kind === "level" || d.kind === "text" ? { ...d, a: s.point } : { ...d, b: s.point }; s.L.layer.refresh(); return; }
      if (g) {
        const by = s.i - g.i, up = s.p - g.p, { times, step } = s.L;
        const next = moved(g.shape, g.handle, (p) => ({ t: toTime(times, step, toIndex(times, step, p.t) + by), p: p.p + up }), s.point);
        g.changed = true;
        setShapes((all) => all.map((x) => (x.id === g.shape.id ? next : x)));
        return;
      }
      el.style.cursor = now.current.tool !== "cursor" ? "crosshair" : s.inside && e.pointerType === "mouse" && under(s.xy, 7) ? "move" : "";
    };
    const end = (e: PointerEvent) => {
      const d = draft.current, g = drag.current;
      if (g) { drag.current = null; if (g.changed) setPast((h) => [...h.slice(-30), g.before]); }
      if (!d || d.waiting) return;
      const r = el.getBoundingClientRect(), far = Math.hypot(e.clientX - r.left - d.from.x, e.clientY - r.top - d.from.y);
      if (d.kind !== "level" && d.kind !== "text" && far < 6) { d.waiting = true; return; } // a tap: the next tap sets the other end
      draft.current = null;
      setTool("cursor");
      if (d.kind === "text") { const at = place(d.a); if (at) setTyping({ id: null, at, point: d.a, text: "" }); return; }
      const s = fromDraft(d);
      if (now.current.shapes.length < MOST) { change([...now.current.shapes, s]); setPicked(s.id); }
    };
    const cancel = () => { draft.current = null; drag.current = null; live.current?.layer.refresh(); };
    // The library listens to mouse and touch events. When we've taken the pointer, it doesn't hear about it.
    const stop = (e: Event) => { if (taken) { e.stopPropagation(); if (e.type === "touchstart") e.preventDefault(); } };
    const on = { capture: true, passive: false } as const;
    el.addEventListener("pointerdown", down, on); el.addEventListener("pointermove", move, on); el.addEventListener("pointerup", end, on); el.addEventListener("pointercancel", cancel, on);
    el.addEventListener("mousedown", stop, on); el.addEventListener("touchstart", stop, on);
    return () => {
      el.removeEventListener("pointerdown", down, on); el.removeEventListener("pointermove", move, on); el.removeEventListener("pointerup", end, on); el.removeEventListener("pointercancel", cancel, on);
      el.removeEventListener("mousedown", stop, on); el.removeEventListener("touchstart", stop, on);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [change]);

  const pick = shapes.find((s) => s.id === picked);
  const undo = () => { const last = past[past.length - 1]; if (!last) return; setPast(past.slice(0, -1)); setShapes(last); setPicked(null); };
  const label = (s: Shape) => { const at = places(s)?.[0]; if (at) setTyping({ id: s.id, at: { x: Math.max(10, at.x), y: Math.max(24, at.y) }, point: s.pts[0], text: s.text ?? "" }); };
  const typed = () => {
    if (!typing) return;
    const text = typing.text.trim().slice(0, LABEL);
    setTyping(null);
    if (typing.id) { const s = shapes.find((x) => x.id === typing.id); if (s && (s.text ?? "") !== text) { if (!text && s.kind === "text") remove(s.id); else change(shapes.map((x) => (x.id === typing.id ? { ...x, text: text || undefined } : x))); } }
    else if (text) { const s: Shape = { id: newId(), kind: "text", pts: [typing.point], color: 4, text }; change([...shapes, s]); setPicked(s.id); }
  };

  return (
    <section className={`panel chartpanel ${full ? "full" : ""}`} aria-label={`${name} chart`}>
      <div className="charttop">
        <Choice label="Time in each bar" value={view.interval} onChange={(interval) => look({ interval })} options={INTERVALS.map(([k, t]) => [k, t] as const)} />
        <Choice label="Chart type" value={view.look} onChange={(v) => look({ look: v })} options={LOOKS} />
        <div className="chips" role="group" aria-label="Show"><button type="button" aria-pressed={view.avg} onClick={() => look({ avg: !view.avg })}>Averages</button><button type="button" aria-pressed={view.vol} onClick={() => look({ vol: !view.vol })}>Volume</button></div>
        <span className="chartend">
          <button type="button" className="toolbtn" aria-pressed={full} title={full ? "Close full screen" : "Full screen"} aria-label={full ? "Close full screen" : "Full screen"} onClick={() => setFull(!full)}><Icon name={full ? "Close" : "Full"} /></button>
        </span>
      </div>
      <div className="chartrow">
        <div className="drawtools" role="toolbar" aria-label="Drawing tools">
          {TOOLS.map(([k, icon, says]) => <button key={k} type="button" className="toolbtn" aria-pressed={tool === k} aria-label={k === "cursor" ? says : KIND_NAME[k]} title={says} onClick={() => { draft.current = null; setPicked(null); setTool(tool === k ? "cursor" : k); }}><Icon name={icon} /></button>)}
          <i />
          <button type="button" className="toolbtn" aria-label="Undo" title="Undo" disabled={!past.length} onClick={undo}><Icon name="Undo" /></button>
          <button type="button" className="toolbtn" aria-label="Clear my drawings" title="Clear my drawings" disabled={!shapes.length} onClick={() => { change([]); setPicked(null); }}><Icon name="Trash" /></button>
        </div>
        <div className="chartbox">
          <div className={`plot ${tool === "cursor" ? "" : "drawing"}`} ref={plot} />
          <Legend data={q.data ?? []} avg={view.avg} hover={hover} />
          {pick && !typing && (
            <div className="pickbar" role="group" aria-label={`${KIND_NAME[pick.kind]} options`}>
              {pick.kind !== "bracket" && pick.kind !== "measure" && Array.from({ length: COLORS }, (_, i) => <button key={i} type="button" className="dot" style={{ background: `var(--c${i})` }} aria-label={`Colour ${i + 1}`} aria-pressed={pick.color === i} onClick={() => change(shapes.map((s) => (s.id === pick.id ? { ...s, color: i } : s)))} />)}
              {pick.kind !== "bracket" && pick.kind !== "measure" && <button type="button" className="toolbtn" aria-label={pick.kind === "text" ? "Edit the note" : "Add a label"} title={pick.kind === "text" ? "Edit the note" : "Add a label"} onClick={() => label(pick)}><Icon name="Text" /></button>}
              <button type="button" className="toolbtn" aria-label={`Delete this ${KIND_NAME[pick.kind].toLowerCase()}`} title="Delete" onClick={() => remove(pick.id)}><Icon name="Trash" /></button>
            </div>
          )}
          {typing && <input className="noteinput" autoFocus maxLength={LABEL} aria-label="Your words" placeholder="Type, then Enter" value={typing.text} style={{ left: `min(${typing.at.x}px, calc(100% - 210px))`, top: typing.at.y - 20 }} onChange={(e) => setTyping({ ...typing, text: e.target.value })} onBlur={typed} onKeyDown={(e) => { if (e.key === "Enter") typed(); if (e.key === "Escape") { e.stopPropagation(); setTyping(null); } }} />}
          {q.isLoading && <div className="chartwait"><MoonLoader text="Reading the chart" /></div>}
          {q.isError && !q.data && <div className="chartwait"><p>Binance isn’t answering, so there’s no chart to show.</p><button type="button" className="btn line sm" onClick={() => q.refetch()}>Try again</button></div>}
        </div>
      </div>
      {!!marks.length && <div className="marksbar"><Icon name="Ask" /><p>{marks.length === 1 ? "1 dashed mark" : `${marks.length} dashed marks`} from the reading.</p><button type="button" className="linkish" onClick={() => { change([...shapes, ...marks.map(({ by: _, ...s }) => s)].slice(0, MOST)); setMarks([]); }}>Keep</button><button type="button" className="linkish" onClick={() => setMarks([])}>Remove</button></div>}
      <p className="note">Real trades on Binance, in USDT. Times are UTC. Your drawings stay on this device. Chart by <a href="https://www.tradingview.com/" target="_blank" rel="noreferrer">TradingView</a>, where you can also <a href={`https://www.tradingview.com/chart/?symbol=BINANCE%3A${pairOf(ticker)}`} target="_blank" rel="noreferrer">open this pair</a>.</p>
    </section>
  );
}
function fromDraft(d: Draft): Shape {
  const pts = d.kind === "level" || d.kind === "text" ? [d.a] : d.kind === "bracket" ? bracketFrom(d.a, d.b) : [d.a, d.b];
  return { id: newId(), kind: d.kind, pts, color: d.kind === "text" ? 4 : 0, ...(d.kind === "text" && { text: "Note" }) };
}
