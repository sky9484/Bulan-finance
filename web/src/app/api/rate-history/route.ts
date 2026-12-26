import { NextResponse } from "next/server";
import { getJson } from "@/lib/server/rates";
import { daysOf } from "@/lib/server/vaultRates";
import { vaultBy } from "@/lib/vaults";
import { dailyRates, MARKETS } from "@/lib/yields";

export const dynamic = "force-dynamic";
const BASE = process.env.DEFILLAMA_YIELDS_URL || "https://yields.llama.fi", DAYS = 90;
const pool = MARKETS.find((m) => m.id === "venus-usdt-bsc")!.pool;

/** What Venus paid for one coin over the last 90 days. Real history or an error, never a filled gap. */
export async function GET(req: Request) {
  const v = vaultBy(new URL(req.url).searchParams.get("coin") ?? "USDT");
  if (!v) return NextResponse.json({ error: "Unknown coin." }, { status: 400 });
  const fetchedAt = new Date().toISOString();
  try {
    return NextResponse.json({ points: (await daysOf(v.id)).slice(-DAYS), source: "Venus", url: `https://bscscan.com/address/${v.real}`, fetchedAt });
  } catch (e) {
    console.warn("[rate-history]", e instanceof Error ? e.message : e);
  }
  // DefiLlama keeps the same history for USDT, so that one has a second source.
  const points = v.id === "USDT" ? await getJson(`${BASE}/chart/${pool}`, 8_000).then((b) => dailyRates(b as Parameters<typeof dailyRates>[0]), () => []) : [];
  if (points.length > 1) return NextResponse.json({ points, source: "DefiLlama", url: `https://defillama.com/yields/pool/${pool}`, fetchedAt });
  return NextResponse.json({ error: "The rate history isn’t available right now." }, { status: 502 });
}
