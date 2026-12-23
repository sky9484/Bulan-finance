import { NextResponse } from "next/server";
import { coingecko } from "@/lib/coingecko";
import { COINS, parseCoins } from "@/lib/halal";
import { cgSimplePrice } from "@/lib/stocks";

export const dynamic = "force-dynamic";

export async function GET() {
  const r = await coingecko(cgSimplePrice(COINS.map((c) => c.cg)));
  const now = Date.now() / 1000;
  if (!r.ok) return NextResponse.json({ status: "unavailable", via: null, error: r.error, quotes: parseCoins(null, now) });
  return NextResponse.json({ status: "live", via: "server", source: "CoinGecko", quotes: parseCoins(r.body, now) });
}
