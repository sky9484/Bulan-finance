import { parseCandles } from "../candles";
import { keep } from "../keep";
import { daysUrl, moveFrom, pricedBy, type Move } from "../moves";
import { candles } from "./prices";

const known = new Map<string, () => Promise<Move>>();
/** The last 90 days of one price, kept for a minute. `id` must be one of ours, so this map can't grow past the list. */
export function moveOf(id: string): Promise<Move> {
  const p = pricedBy(id);
  if (!p) return Promise.reject(new Error("unknown"));
  let get = known.get(id);
  if (!get) known.set(id, (get = keep(async () => {
    const bars = p.stock ? await candles(id, "1d") : await fetch(daysUrl(p.pair!), { cache: "no-store", signal: AbortSignal.timeout(6000) }).then(async (r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return parseCandles(await r.json()); });
    const m = moveFrom(id, p.name, bars);
    if (!m) throw new Error("no history");
    return m;
  }, 60_000, 15_000)));
  return get();
}
