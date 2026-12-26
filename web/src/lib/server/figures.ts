import { mend, needsWallet, pricesFor, say, understand, type Facts } from "../skills";
import { vaultOpen, VAULTS } from "../vaults";
import { moveOf } from "./moves";
import { weekPicks } from "./picks";
import { fixedMarkets, floatingPools } from "./rates";
import { vaultRates } from "./vaultRates";

const soon = <T,>(work: Promise<T>, ms = 4000): Promise<T | null> => Promise.race([work.catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), ms))]);

/**
 * What our own skills make of a question, for the AI to use. It gets sums we've worked out from live figures, so it never has to do them
 * or remember a price. Null when no skill fits, or when the answer needs someone's wallet, which stays on their device.
 */
export async function figuresFor(q: string): Promise<string | null> {
  const [fixed, floating, picks, rates] = await Promise.all([soon(fixedMarkets()), soon(floatingPools()), soon(weekPicks()), soon(vaultRates())]);
  const f: Facts = { fixed: fixed?.markets, floating: floating?.pools, picks, rates: rates?.rates, open: VAULTS.filter((v) => vaultOpen(v.id)).map((v) => v.id) }, better = mend(q);
  const t = understand(q, f) ?? (better ? understand(better, f) : null);
  if (!t || needsWallet(t)) return null;
  const moves = Object.fromEntries(await Promise.all(pricesFor(t).map(async (id) => [id, await soon(moveOf(id))] as const)));
  return say(t, { ...f, moves }).text;
}
