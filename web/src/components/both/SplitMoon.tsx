"use client";
import { type PointerEvent, useId, useRef } from "react";
import type { IsoName } from "@/lib/art";
import { defiAt, lineAt } from "@/lib/both";
import { Iso } from "../Marks";

/** The bend from the logo, as one line from top to bottom. Everything left of it is DeFi. */
const BEND = "M-18 -120V-34C-18 8 18 -8 18 34V120", W = 248, H = 224;
const inside = (x: number) => Math.max(-100, Math.min(100, x));

/**
 * One moon in two halves: green for DeFi, sand for TradFi. Take the line and move it, with a mouse or a finger. The slider under it
 * does the same for a keyboard or a screen reader, so the moon itself is only a picture to them.
 */
export function SplitMoon({ defi, fund, now, onChange }: { defi: number; /** The picture that stands on the sand side. */ fund: IsoName; /** Where the line is today, while you pick a new place for it. */ now?: number | null; /** Leave it out and the moon keeps still. */ onChange?: (defi: number) => void }) {
  const id = useId(), box = useRef<SVGSVGElement>(null), held = useRef<{ x: number; on: boolean } | null>(null);
  const x = lineAt(defi), edge = inside(x);
  const to = (e: PointerEvent) => { const r = box.current!.getBoundingClientRect(), next = defiAt(((e.clientX - r.left) / r.width) * W - W / 2); if (next !== defi) onChange?.(next); };
  const down = (e: PointerEvent<SVGSVGElement>) => {
    if (!onChange || e.button !== 0) return;
    // A finger may only be scrolling past, so it has to move sideways first. A mouse means it at once.
    held.current = { x: e.clientX, on: e.pointerType === "mouse" };
    e.currentTarget.setPointerCapture(e.pointerId);
    if (held.current.on) to(e);
  };
  const move = (e: PointerEvent) => { const h = held.current; if (!h) return; h.on ||= Math.abs(e.clientX - h.x) > 6; if (h.on) to(e); };
  const up = (e: PointerEvent) => { const h = held.current; held.current = null; if (h && !h.on) to(e); };
  // The line leans, so the green half has its room at the bottom and the sand half at the top. The figures stand there, and each
  // picture takes the other end of its half. `rim` is how far the moon reaches at a height, and `BEND` leans 18 either way.
  const rim = (y: number) => Math.sqrt(100 * 100 - y * y) - 4, half = (from: number, till: number) => ({ mid: (from + till) / 2, wide: till - from });
  const sides = [
    { name: "DeFi", pct: defi, y: 42, ink: "#fff", ground: "#28795f", text: half(-rim(50), Math.min(x + 15, rim(50))), art: "vault" as IsoName, top: -36, pic: half(-rim(40), Math.min(x - 22, rim(40))) },
    { name: "TradFi", pct: 100 - defi, y: -42, ink: "#10372d", ground: "#ecd8b5", text: half(Math.max(x - 15, -rim(50)), rim(50)), art: fund, top: 36, pic: half(Math.max(x + 22, -rim(40)), rim(40)) },
  ];
  return (
    <div className="splitmoon" data-still={!onChange || undefined} aria-hidden="true">
      <svg ref={box} viewBox={`${-W / 2} ${-H / 2} ${W} ${H}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { held.current = null; }}>
        <clipPath id={id}><circle r="99" /></clipPath>
        <circle r="110" fill="#ffdf94" opacity=".2" />
        <g clipPath={`url(#${id})`}>
          <circle r="100" fill="#ecd8b5" />
          <g fill="#cdb081">{([[62, -52, 13], [30, 66, 10], [80, 22, 7], [-60, -48, 12], [-34, 66, 9], [-80, 18, 7], [4, -76, 8]] as const).map(([cx, cy, r]) => <circle key={`${cx}${cy}`} cx={cx} cy={cy} r={r} />)}</g>
          <g className="smline" style={{ transform: `translateX(${x}px)` }}>
            <path d={`${BEND}H-320V-120Z`} fill="#02664e" fillOpacity=".84" />
            <path d={BEND} fill="none" stroke="#fff3d3" strokeWidth="6" />
          </g>
          {now != null && now !== defi && <g transform={`translate(${lineAt(now)} 0)`} fill="none"><path d={BEND} stroke="#10372d" strokeWidth="5" opacity=".55" /><path d={BEND} stroke="#fff" strokeWidth="2.4" strokeDasharray="7 7" /></g>}
        </g>
        <circle r="100" fill="none" stroke="#10372d" strokeWidth="2.5" />
        {sides.map((s) => <text key={s.name} className="smfig" style={{ opacity: s.text.wide < 48 ? 0 : 1, transform: `translateX(${s.text.mid}px)` }} y={s.y} textAnchor="middle" fill={s.ink} stroke={s.ground} strokeWidth="5" strokeLinejoin="round" paintOrder="stroke"><tspan x="0" fontSize="25" fontWeight="800">{s.pct}%</tspan><tspan x="0" dy="17" fontSize="13" fontWeight="700">{s.name}</tspan></text>)}
        {onChange && <g className="smgrip" style={{ transform: `translateX(${edge}px)` }}><circle r="17" fill="#fff" stroke="#10372d" strokeWidth="2.5" /><path d="M-4 -6.5L-10.5 0L-4 6.5M4 -6.5L10.5 0L4 6.5" fill="none" stroke="#10372d" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></g>}
      </svg>
      {sides.map((s) => <span key={s.name} className="smart" style={{ left: `${((s.pic.mid + W / 2) / W) * 100}%`, top: `${((s.top + H / 2) / H) * 100}%`, width: `${(Math.max(0, Math.min(84, s.pic.wide * 0.94)) / W) * 100}%`, opacity: s.pic.wide < 34 ? 0 : 1 }}><Iso name={s.art} size={84} /></span>)}
    </div>
  );
}
