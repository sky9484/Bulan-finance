/**
 * A floor under your money. Most of it goes where it grows slowly, just enough to be back at the full amount on the day you picked. The rest
 * can go up or down as far as it likes, because losing all of it still leaves you where you started. It's a plan and never a promise: it
 * holds only as long as the slow part really pays what it pays today.
 */
export const YEARS = [1, 2, 3] as const;
export type Floor = { slow: number; bold: number; back: number; end: { move: number; total: number }[] };
/** How Bitcoin's price could end, from losing everything to doubling. */
export const MOVES = [-100, -50, 0, 50, 100] as const;
/** `rate` is in percent a year, added once a year. `keep` is how much of the start should be back: 100 for all of it, 90 to risk a tenth. */
export function floorOf(amount: number, years: number, rate: number, keep = 100): Floor | null {
  if (!(amount > 0) || !(years > 0) || !(rate >= 0) || !(keep > 0 && keep <= 100) || ![amount, years, rate].every(Number.isFinite)) return null;
  const grows = (1 + rate / 100) ** years, back = (amount * keep) / 100;
  // Rounded up to the next cent, so the slow part is never the short one.
  const slow = Math.min(amount, Math.ceil((back / grows) * 100 - 1e-6) / 100), bold = Math.round((amount - slow) * 100) / 100;
  return { slow, bold, back, end: MOVES.map((move) => ({ move, total: slow * grows + bold * (1 + move / 100) })) };
}
