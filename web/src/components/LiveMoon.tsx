"use client";
import { useEffect, useRef, useState } from "react";
import { Art } from "@/lib/art";
import { Phase } from "./Phase";

const FACE = { __html: Art.medal() };
const clamp = (x: number, most: number) => Math.max(-most, Math.min(most, x));

/**
 * The moon on your portfolio. It leans towards the pointer, and a press turns it over: the logo on one side, and on the
 * other how your money is split between DeFi and TradFi. It spins once when your figures arrive.
 */
export function LiveMoon({ defi, tradfi, known }: { defi: bigint; tradfi: bigint; known: boolean }) {
  const box = useRef<HTMLButtonElement>(null), [half, setHalf] = useState(0), back = half % 2 === 1;
  const all = defi + tradfi, share = all > 0n ? Math.round(Number((defi * 1000n) / all) / 10) : 0;
  useEffect(() => { if (known) setHalf((h) => h + 2); }, [known]);
  useEffect(() => {
    const el = box.current!, card = el.closest<HTMLElement>(".cert")!;
    const lean = (e: PointerEvent) => {
      const m = el.getBoundingClientRect(), dx = e.clientX - (m.left + m.width / 2), dy = e.clientY - (m.top + m.height / 2);
      el.style.setProperty("--ry", `${clamp(dx / 14, 24)}deg`);
      el.style.setProperty("--rx", `${clamp(-dy / 11, 20)}deg`);
    };
    const rest = () => { el.style.removeProperty("--ry"); el.style.removeProperty("--rx"); };
    card.addEventListener("pointermove", lean, { passive: true });
    card.addEventListener("pointerleave", rest);
    return () => { card.removeEventListener("pointermove", lean); card.removeEventListener("pointerleave", rest); };
  }, []);
  const split = !known ? "Reading your money" : all > 0n ? `${share}% in DeFi, ${100 - share}% in TradFi` : "Nothing is earning yet";
  return (
    <button ref={box} type="button" className="livemoon" aria-label={back ? `${split}. Turn the moon back` : "Turn the moon over to see how your money is split"} style={{ "--turn": `${half * 180}deg` } as React.CSSProperties} onClick={() => setHalf(half + 1)}>
      <span className="coin3" aria-hidden="true">
        <span className="coinbody">
          {[-3, -2, -1, 0, 1, 2, 3].map((z) => <i key={z} style={{ transform: `translateZ(${z * 0.018}em)` }} />)}
          <b />
          <span className="front" suppressHydrationWarning dangerouslySetInnerHTML={FACE} />
          <span className="front back">{all > 0n ? <Phase defi={defi} tradfi={tradfi} figures /> : <span className="nophase" />}</span>
        </span>
      </span>
      <small aria-hidden="true">{back ? split : "Turn it over"}</small>
    </button>
  );
}
