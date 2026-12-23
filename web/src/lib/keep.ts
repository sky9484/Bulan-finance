/**
 * Keeps the last good answer for `ms`. People asking at the same time share one request. When a refresh fails, the old
 * answer is used and the next try waits `retry`. With no answer yet, the failure is passed on.
 *
 * We do this ourselves because Next.js refreshes its own cache without our time limit and holds the response open until
 * the refresh ends, so a service that hangs would hold up every answer.
 */
export function keep<T>(load: () => Promise<T>, ms: number, retry: number, now: () => number = Date.now): () => Promise<T> {
  let good: { value: T } | null = null;
  let next = 0;
  let busy: Promise<T> | null = null;
  return () => {
    if (good && now() < next) return Promise.resolve(good.value);
    busy ??= load()
      .then(
        (value) => { good = { value }; next = now() + ms; return value; },
        (e) => { if (!good) throw e; next = now() + retry; return good.value; },
      )
      .finally(() => { busy = null; });
    return busy;
  };
}
