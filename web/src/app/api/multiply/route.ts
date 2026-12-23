import { NextResponse } from "next/server";
import type { MultiplyResult } from "@/lib/multiply";
import { multiplyPairs } from "@/lib/server/rates";

export const dynamic = "force-dynamic";
export async function GET() {
  try {
    return NextResponse.json(await multiplyPairs());
  } catch (e) {
    console.warn("[multiply] unavailable:", e instanceof Error ? e.message : e);
    return NextResponse.json({ status: "unavailable", fetchedAt: new Date().toISOString(), pairs: [], missing: [] } satisfies MultiplyResult);
  }
}
