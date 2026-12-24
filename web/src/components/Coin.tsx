import { memo } from "react";
import { Art } from "@/lib/art";

const FACE = { __html: Art.medal() };
/** The Bulan logo as a real coin: two faces and an edge between them, so it still looks like metal when it's side on. */
export const Coin = memo(function Coin({ size = 56, spin = false }: { size?: number; spin?: boolean }) {
  return (
    <span className={`coin3${spin ? " spins" : ""}`} aria-hidden="true" style={{ width: size, height: size, fontSize: size }}>
      <span className="coinbody">
        {[-3, -2, -1, 0, 1, 2, 3].map((z) => <i key={z} style={{ transform: `translateZ(${z * 0.018}em)` }} />)}
        <b />
        <span className="front" suppressHydrationWarning dangerouslySetInnerHTML={FACE} />
        <span className="front back" suppressHydrationWarning dangerouslySetInnerHTML={FACE} />
      </span>
    </span>
  );
});
