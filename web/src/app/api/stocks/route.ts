import { NextResponse } from "next/server";
import { STOCKS } from "@/lib/stocks";
import { lastTrades, prices } from "@/lib/server/prices";

export const dynamic = "force-dynamic";

export async function GET() {
  const [p, trades] = await Promise.all([prices(STOCKS, (s) => ({ ticker: s.ticker, name: s.name })), lastTrades().catch(() => ({}))]);
  return NextResponse.json({ ...p, trades });
}
