import { FX_URL, parseFx } from "../fx";
import { keep } from "../keep";

/** The dollar in local money. The source changes once a working day, so asking a few times a day is plenty. */
export const fxNow = keep(async () => {
  const r = await fetch(FX_URL, { cache: "no-store", signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return parseFx(await r.json());
}, 3 * 3_600_000, 60_000);
