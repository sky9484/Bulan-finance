import { NextResponse } from "next/server";
import { isInterval, type CandlesResult } from "@/lib/candles";
import { candles } from "@/lib/server/prices";
import { STOCKS } from "@/lib/stocks";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams, s = q.get("s"), i = q.get("i");
  if (!STOCKS.some((x) => x.ticker === s) || !isInterval(i)) return NextResponse.json({ error: "Unknown share or interval." }, { status: 400 });
  try {
    return NextResponse.json({ status: "live", source: "Binance", candles: await candles(s!, i) } satisfies CandlesResult);
  } catch (e) {
    console.warn("[candles] unavailable:", e instanceof Error ? e.message : e);
    return NextResponse.json({ status: "unavailable", source: "Binance", candles: [] } satisfies CandlesResult);
  }
}
