import { useId } from "react";
import { Art } from "@/lib/art";

const R = 47;
/** How much of the moon is filled, rising from the bottom like a tide. `part` runs from 0, empty, to 1, full. */
export const tide = (part: number, r = R) => {
  const p = Math.min(1, Math.max(0, part)), y = r - 2 * r * p, a = 4, at = (n: number) => n.toFixed(2);
  return p === 0 ? "" : p === 1 ? "M-50-50H50V50H-50Z" : `M-50 ${at(y)}C-32 ${at(y - a)} -18 ${at(y - a)} 0 ${at(y)}S32 ${at(y + a)} 50 ${at(y)}V50H-50Z`;
};
/** Our own moon, filling up as things get done. Full, it's the logo. */
export function MoonFill({ done, of, size = 96, label }: { done: number; of: number; size?: number; label: string }) {
  const id = useId(), d = tide(of > 0 ? done / of : 0), logo = <foreignObject x="-50" y="-50" width="100" height="100"><span className="moonmark" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: Art.moon(100) }} /></foreignObject>;
  return (
    <span className="moonfill" style={{ width: size, height: size }} role="img" aria-label={label} data-full={done >= of || undefined}>
      <svg viewBox="-50 -50 100 100" aria-hidden="true">
        <clipPath id={id}><path d={d || "M0 0"} /></clipPath>
        <g className="dim">{logo}</g>
        <g clipPath={`url(#${id})`}>{logo}</g>
      </svg>
    </span>
  );
}
