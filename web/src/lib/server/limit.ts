/** Counts calls in a sliding window. It lives in memory, so each server instance keeps its own count. */
export function limiter(most: number, ms: number, now: () => number = Date.now) {
  const seen = new Map<string, number[]>();
  return (who = "all"): boolean => {
    const t = now();
    for (const [k, v] of seen) if (t - v[v.length - 1] >= ms) seen.delete(k);
    const recent = (seen.get(who) ?? []).filter((x) => t - x < ms);
    if (recent.length >= most) return false;
    seen.set(who, [...recent, t]);
    return true;
  };
}
