"use client";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { fmtPct } from "@/lib/format";
import { useRateHistory } from "@/lib/live";
import type { VaultId } from "@/lib/vaults";
import { Msg, Skel } from "./ui";

const PAD = { t: 18, r: 58, b: 28, l: 40 };
const day = (d: string, y = false) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(y ? { year: "numeric" } : {}), timeZone: "UTC" });

/** The top of the scale and the space between its lines. Bitcoin pays under a tenth of a percent, so the scale has to fit that too. */
export function scaleFor(most: number): [top: number, step: number] {
  const step = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50].find((s) => most / s <= 5) ?? 100;
  return [Math.max(step, Math.ceil(most / step - 1e-9) * step), step];
}

/** What Venus has really paid for one coin, day by day. */
export function RateChart({ h: H = 220, coin = "USDT" }: { h?: number; coin?: VaultId }) {
  const q = useRateHistory(coin);
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(640);
  const [at, setAt] = useState<number | null>(null);
  const pts = q.data?.points ?? [];
  const has = pts.length > 1;
  useEffect(() => {
    if (!box.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, [has]);

  if (q.isError) return <Msg kind="err">Couldn’t load the rate history. The rest of this page still works.</Msg>;
  if (!has) return <div className="chart" style={{ height: H }} aria-busy="true"><Skel w={200} /></div>;

  const [top, step] = scaleFor(Math.max(...pts.map((p) => p.apy)));
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => Number((i * step).toFixed(2)));
  const x = (i: number) => PAD.l + (i / (pts.length - 1)) * (w - PAD.l - PAD.r);
  const y = (v: number) => H - PAD.b - (v / top) * (H - PAD.t - PAD.b);
  const line = pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p.apy).toFixed(1)}`).join("");
  const last = pts.length - 1;
  const lo = pts.reduce((a, b) => (b.apy < a.apy ? b : a)), hi = pts.reduce((a, b) => (b.apy > a.apy ? b : a));
  const find = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setAt(Math.min(last, Math.max(0, Math.round(((e.clientX - r.left - PAD.l) / (w - PAD.l - PAD.r)) * last))));
  };
  const keys = (e: KeyboardEvent) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    setAt((i) => Math.min(last, Math.max(0, (i ?? last) + d)));
  };
  return (
    <figure className="ratechart">
      <figcaption>Between {fmtPct(lo.apy)} and {fmtPct(hi.apy)} a year over the last {pts.length} days.</figcaption>
      <div className="chart" ref={box}>
        <svg width={w} height={H} viewBox={`0 0 ${w} ${H}`} role="img" tabIndex={0} aria-label={`Line chart of the Venus ${coin} rate. It ended at ${fmtPct(pts[last].apy)} on ${day(pts[last].day, true)}. Use the arrow keys to read each day.`} onPointerMove={find} onPointerDown={find} onPointerLeave={() => setAt(null)} onKeyDown={keys} onBlur={() => setAt(null)}>
          {ticks.map((t) => <g key={t}><line className="grid" x1={PAD.l} x2={w - PAD.r} y1={y(t)} y2={y(t)} /><text x={PAD.l - 8} y={y(t) + 4} textAnchor="end">{t}%</text></g>)}
          {[0, Math.round(last / 2), last].map((i, k) => <text key={i} x={x(i)} y={H - 6} textAnchor={k === 0 ? "start" : k === 1 ? "middle" : "end"}>{day(pts[i].day)}</text>)}
          <path className="area" d={`${line}L${x(last)} ${y(0)}L${x(0)} ${y(0)}Z`} />
          <path className="line" d={line} />
          {at !== null && <line className="cross" x1={x(at)} x2={x(at)} y1={PAD.t - 6} y2={H - PAD.b} />}
          <circle className="dot" cx={x(at ?? last)} cy={y(pts[at ?? last].apy)} r="5" />
          <text className="end" x={x(last) + 11} y={y(pts[last].apy) + 5}>{fmtPct(pts[last].apy)}</text>
        </svg>
        {at !== null && <div className="tip" role="status" style={{ left: Math.min(w - 130, Math.max(0, x(at) - 60)) }}><b>{fmtPct(pts[at].apy)} a year</b><span>{day(pts[at].day, true)}</span></div>}
      </div>
      <details><summary>Show the numbers</summary>
        <div className="scroll nums" tabIndex={0} role="region" aria-label="Daily rates"><table><thead><tr><th scope="col">Day</th><th scope="col">Rate a year</th></tr></thead><tbody>{[...pts].reverse().map((p) => <tr key={p.day}><td>{day(p.day, true)}</td><td className="num">{fmtPct(p.apy)}</td></tr>)}</tbody></table></div>
      </details>
      <p className="note">Real mainnet rates from <a href={q.data!.url} target="_blank" rel="noreferrer">{q.data!.source}</a>. Past rates don’t tell you what comes next.</p>
    </figure>
  );
}
