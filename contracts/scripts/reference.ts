/**
 * The live rate our test vault copies: DefiLlama's figure for one pool. By default that's Venus Core Pool USDT on BNB Chain.
 * The app's Manager desk reads the same pool and writes the same kind of note on the chain.
 */
const POOL = process.env.REFERENCE_POOL_ID || "9f3a6015-5045-4471-ba65-ad3dc7c38269";
const LLAMA = process.env.DEFILLAMA_YIELDS_URL || "https://yields.llama.fi";

export async function referenceRate(): Promise<{ apy: number; bps: number; source: string }> {
  const res = await fetch(`${LLAMA}/chart/${POOL}`);
  if (!res.ok) throw new Error(`DefiLlama ${res.status}`);
  const last = ((await res.json()) as { data: { apy: number; timestamp: string }[] }).data.at(-1);
  if (!last || typeof last.apy !== "number") throw new Error("No APY in DefiLlama response");
  return { apy: last.apy, bps: Math.round(last.apy * 100), source: `DefiLlama ${POOL} @ ${last.timestamp}` };
}
