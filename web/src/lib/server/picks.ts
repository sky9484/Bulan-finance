import type { FixedMarket } from "../fixed";
import type { FloatingPool } from "../floating";
import { keep } from "../keep";
import { chooseFixed, chooseFloating, fixedDays, floatingDays, mayFix, mayFloat, type Picks } from "../picks";
import { fixedMarkets, floatingPools, getJson, LLAMA, PENDLE } from "./rates";

/** At most this many histories of each kind. The best ones by today's rate are asked first. */
const MOST = 12;
const fixedWeek = async (of: FixedMarket) => {
  const from = new Date(Date.now() - 9 * 86_400_000).toISOString();
  return { of, days: fixedDays(await getJson(`${PENDLE}/v2/${of.chainId}/markets/${of.address}/historical-data?time_frame=day&timestamp_start=${from}`, 8_000).catch(() => null)) };
};
const floatingWeek = async (of: FloatingPool) => ({ of, days: floatingDays(await getJson(`${LLAMA}/chart/${of.id}`, 10_000).catch(() => null)) });

/** The picks of the week, worked out again every hour. One that has no history can't be picked. */
export const weekPicks = keep(async (): Promise<Picks> => {
  const [fixed, floating] = await Promise.all([fixedMarkets().catch(() => null), floatingPools().catch(() => null)]);
  const markets = fixed?.markets.filter((m) => m.kinds.includes("stable")) ?? [], pools = floating?.pools ?? [];
  const [a, b] = await Promise.all([
    Promise.all(markets.filter(mayFix).sort((x, y) => y.fixed - x.fixed).slice(0, MOST).map(fixedWeek)),
    Promise.all(pools.filter(mayFloat).sort((x, y) => y.rate - x.rate).slice(0, MOST).map(floatingWeek)),
  ]);
  const out = { fixed: chooseFixed(a, markets.length), floating: chooseFloating(b, pools.length) };
  if (!out.fixed.best && !out.floating.best) throw new Error("nothing passed, or no source answered");
  return { status: "live", fetchedAt: new Date().toISOString(), ...out };
}, 3_600_000, 60_000);
