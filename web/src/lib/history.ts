/** Public servers delete old events but keep each block's header. */
export const isPruned = (e: unknown) => /pruned|history (is )?unavailable/i.test(e instanceof Error ? `${e.message} ${(e as { details?: string }).details ?? ""}` : String(e));

export type Range = [from: bigint, to: bigint];
export type Read<T> = (from: bigint, to: bigint) => Promise<T[]>;

/**
 * A block's header holds a fingerprint (its logs bloom) of the events inside, and that survives when the events are
 * deleted. So a server's "nothing here" is always true, and "pruned" only means "something may be here". We halve a
 * pruned range until it's small, then ask a server that keeps everything about just that spot.
 * If that server can't answer either, the spot is returned in `unsure`: it must never look like "nothing happened".
 */
async function readOrNarrow<T>(from: bigint, to: bigint, read: Read<T>, readFull: Read<T>, small: bigint): Promise<{ items: T[]; unsure: Range[] }> {
  try {
    return { items: await read(from, to), unsure: [] };
  } catch (e) {
    if (!isPruned(e)) throw e;
  }
  if (to - from < small) {
    try {
      return { items: await readFull(from, to), unsure: [] };
    } catch {
      return { items: [], unsure: [[from, to]] };
    }
  }
  const middle = (from + to) / 2n;
  const a = await readOrNarrow(from, middle, read, readFull, small);
  const b = await readOrNarrow(middle + 1n, to, read, readFull, small);
  return { items: [...a.items, ...b.items], unsure: [...a.unsure, ...b.unsure] };
}

/** Reads every event between two blocks, a few chunks at a time. Any failure other than deleted events is thrown. */
export async function scan<T>(oldest: bigint, latest: bigint, read: Read<T>, readFull: Read<T>, { chunk = 10_000n, small = 1_000n, parallel = 4 } = {}): Promise<{ items: T[]; unsure: Range[] }> {
  const items: T[] = [];
  const unsure: Range[] = [];
  let next = oldest;
  const worker = async () => {
    while (next <= latest) {
      const from = next;
      const to = from + chunk - 1n < latest ? from + chunk - 1n : latest;
      next = to + 1n;
      const r = await readOrNarrow(from, to, read, readFull, small);
      items.push(...r.items);
      unsure.push(...r.unsure);
    }
  };
  await Promise.all(Array.from({ length: parallel }, worker));
  return { items, unsure };
}
