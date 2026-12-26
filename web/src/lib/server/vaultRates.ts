import { keep } from "../keep";
import { VAULTS, type VaultId, type VaultRates, venusDays, venusNow, weekFrom } from "../vaults";
import { getJson, venusMarkets } from "./rates";

const HISTORY = "https://api.venus.io/markets/history?chainId=56&asset=";
/** Venus's own daily figures for a year, kept for an hour. */
const asks = new Map(VAULTS.map((v) => [v.id, keep(async () => {
  const days = venusDays(await getJson(HISTORY + v.real, 12_000));
  if (days.length < 2) throw new Error(`no history for ${v.id}`);
  return days;
}, 3_600_000, 60_000)]));
export const daysOf = (id: VaultId) => asks.get(id)!();

/** What each vault's coin pays on BNB Chain today, and over the last seven days. A figure we couldn't get stays empty. */
export const vaultRates = keep(async (): Promise<VaultRates> => {
  const [list, ...days] = await Promise.all([venusMarkets().catch(() => null), ...VAULTS.map((v) => daysOf(v.id).catch(() => []))]);
  const rates = Object.fromEntries(VAULTS.map((v, i) => [v.id, { now: venusNow(list, v.real) ?? days[i].at(-1)?.apy ?? null, week: weekFrom(days[i].map((d) => d.apy)) }])) as VaultRates["rates"];
  if (Object.values(rates).every((r) => r.now === null)) throw new Error("no rates from Venus");
  return { status: "live", fetchedAt: new Date().toISOString(), rates };
}, 600_000, 60_000);
