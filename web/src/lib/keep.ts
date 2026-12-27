/**
 * Keeps the last good answer for `ms`. People asking at the same time share one request. When a refresh fails, the old
 * answer is used and the next try waits `retry`. After `oldest` it isn't used any more, because a rate from last week isn't a rate. With no answer yet, the failure is passed on.
 *
 * We do this ourselves because Next.js refreshes its own cache without our time limit and holds the response open until
 * the refresh ends, so a service that hangs would hold up every answer.
 */
export function keep<T>(load: () => Promise<T>, ms: number, retry: number, now: () => number = Date.now, oldest = Math.max(6 * 3_600_000, 3 * ms)): () => Promise<T> {
  let good: { value: T; at: number } | null = null;
  let next = 0;
  let busy: Promise<T> | null = null;
  return () => {
    if (good && now() < next) return Promise.resolve(good.value);
    busy ??= load()
      .then(
        (value) => { good = { value, at: now() }; next = now() + ms; return value; },
        (e) => { if (!good || now() - good.at > oldest) { good = null; throw e; } next = now() + retry; return good.value; },
      )
      .finally(() => { busy = null; });
    return busy;
  };
}
