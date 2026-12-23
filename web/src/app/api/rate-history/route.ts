import { NextResponse } from "next/server";
import { dailyRates, MARKETS } from "@/lib/yields";

export const dynamic = "force-dynamic";
const BASE = process.env.DEFILLAMA_YIELDS_URL || "https://yields.llama.fi";
const pool = MARKETS.find((m) => m.id === "venus-usdt-bsc")!.pool;

/** The Venus USDT supply rate for the last 90 days. Real history or an error, never a filled gap. */
export async function GET() {
  try {
    const res = await fetch(`${BASE}/chart/${pool}`, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`DefiLlama HTTP ${res.status}`);
    const points = dailyRates(await res.json());
    if (points.length < 2) throw new Error("No history in the response");
    return NextResponse.json({ points, url: `https://defillama.com/yields/pool/${pool}`, fetchedAt: new Date().toISOString() });
  } catch (e) {
    console.warn("[rate-history]", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "The rate history isn’t available right now." }, { status: 502 });
  }
}
