import { NextResponse } from "next/server";
import type { FloatingResult } from "@/lib/floating";
import { floatingPools } from "@/lib/server/rates";

export const dynamic = "force-dynamic";
export async function GET() {
  try {
    return NextResponse.json(await floatingPools());
  } catch (e) {
    console.warn("[floating] unavailable:", e instanceof Error ? e.message : e);
    return NextResponse.json({ status: "unavailable", fetchedAt: new Date().toISOString(), pools: [] } satisfies FloatingResult);
  }
}
