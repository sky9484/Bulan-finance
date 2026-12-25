/** Farther than this and it's a swipe. Less is a tap. */
export const MOVED = 6;
/** A quick flick counts even when it doesn't get halfway. */
const FLICK = { px: 22, ms: 320 } as const;

/** Where a swipe ends: past the middle, or wherever a quick flick was going. `room` is how far the knob can travel. */
export function landsOn(from: boolean, moved: number, room: number, took: number): boolean {
  if (Math.abs(moved) >= FLICK.px && took <= FLICK.ms) return moved > 0;
  return (from ? 1 : 0) + moved / Math.max(1, room) >= 0.5;
}
