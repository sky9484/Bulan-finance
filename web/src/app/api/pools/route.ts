import { NextResponse } from "next/server";
import type { PoolsResult } from "@/lib/pools";
import { pancakePools } from "@/lib/server/rates";

export const dynamic = "force-dynamic";
export async function GET() {
  try {
    return NextResponse.json(await pancakePools());
  } catch (e) {
    console.warn("[pools] unavailable:", e instanceof Error ? e.message : e);
    return NextResponse.json({ status: "unavailable", fetchedAt: new Date().toISOString(), pools: [] } satisfies PoolsResult);
  }
}
