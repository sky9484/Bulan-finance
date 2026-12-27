const MOST_NAMES = 5_000;
/** Counts calls in a sliding window. It lives in memory, so each server instance keeps its own count. */
export function limiter(most: number, ms: number, now: () => number = Date.now) {
  const seen = new Map<string, number[]>();
  let swept = now();
  return (who = "all"): boolean => {
    const t = now();
    // Old names go once per window. A flood of new ones can't grow the list for ever: the oldest makes room.
    if (t - swept >= ms) { swept = t; for (const [k, v] of seen) if (t - v[v.length - 1] >= ms) seen.delete(k); }
    if (seen.size >= MOST_NAMES && !seen.has(who)) seen.delete(seen.keys().next().value!);
    const recent = (seen.get(who) ?? []).filter((x) => t - x < ms);
    if (recent.length >= most) return false;
    seen.set(who, [...recent, t]);
    return true;
  };
}

/**
 * Who is asking, as far as the server in front of us can tell. A visitor could write any of these headers themselves, so this only
 * keeps one busy person from slowing down the rest. Whatever is heavy needs a limit for everybody together as well.
 * If your host writes one of them itself, name it in VISITOR_HEADER. Then the others count for nothing.
 */
export const visitor = (req: Request): string => {
  const only = process.env.VISITOR_HEADER?.trim();
  for (const h of only ? [only] : ["do-connecting-ip", "cf-connecting-ip", "x-real-ip", "x-forwarded-for"]) {
    const who = req.headers.get(h)?.split(",")[0].trim();
    if (who) return who.slice(0, 64);
  }
  return "unknown";
};

/** The text somebody sent, or null when it's longer than `most` bytes. It stops reading there, so a huge one never sits in our memory. */
export async function textUpTo(req: Request, most: number): Promise<string | null> {
  if (Number(req.headers.get("content-length") ?? 0) > most) return null;
  const from = req.body?.getReader(), parts: Uint8Array[] = [];
  for (let size = 0; from; ) {
    const { done, value } = await from.read();
    if (done) break;
    size += value.byteLength;
    if (size > most) { await from.cancel().catch(() => undefined); return null; }
    parts.push(value);
  }
  return Buffer.concat(parts).toString("utf8");
}
