/**
 * The scroll rule. When scrolling stops between two sections, the page finishes the move in the direction it was going,
 * so a section is always seen whole. A small nudge goes back, and the inside of a section taller than the window is left alone.
 * Returns where to scroll to, or null to stay put.
 */
export function settleTo(y: number, view: number, sections: { top: number; height: number }[], down: boolean): number | null {
  let i = -1;
  while (i + 1 < sections.length && sections[i + 1].top <= y + 2) i++;
  const here = sections[i], next = sections[i + 1];
  if (!here || !next) return null;
  const rest = here.top + Math.max(0, here.height - view); // the last place where this section fills the window
  const past = y - rest;
  if (past <= 2 || next.top - y <= 2) return null;
  const share = past / (next.top - rest);
  return (down ? share > 0.08 : share > 0.92) ? next.top : rest;
}

/** A clicked link always wins over the scroll rule. Returns where the page still has to go, or null once it's there. */
export function finishJump(y: number, target: number, limit: number): number | null {
  const to = Math.round(Math.max(0, Math.min(target, limit)));
  return Math.abs(to - y) <= 2 ? null : to;
}
