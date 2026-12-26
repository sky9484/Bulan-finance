import { NextResponse } from "next/server";
import { treasuryRates } from "@/lib/server/rates";
import type { TreasuryResult } from "@/lib/treasuries";

export const dynamic = "force-dynamic";
export async function GET() {
  try {
    return NextResponse.json(await treasuryRates());
  } catch (e) {
    console.warn("[treasuries] unavailable:", e instanceof Error ? e.message : e);
    return NextResponse.json({ status: "unavailable", fetchedAt: new Date().toISOString(), pools: {} } satisfies TreasuryResult);
  }
}
