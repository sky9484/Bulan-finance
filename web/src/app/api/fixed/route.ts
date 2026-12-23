import { NextResponse } from "next/server";
import type { FixedResult } from "@/lib/fixed";
import { fixedMarkets } from "@/lib/server/rates";

export const dynamic = "force-dynamic";
export async function GET() {
  try {
    return NextResponse.json(await fixedMarkets());
  } catch (e) {
    console.warn("[fixed] unavailable:", e instanceof Error ? e.message : e);
    return NextResponse.json({ status: "unavailable", fetchedAt: new Date().toISOString(), markets: [] } satisfies FixedResult);
  }
}
