import { NextResponse } from "next/server";
import type { MultiplyResult } from "@/lib/multiply";
import { multiplyPairs } from "@/lib/server/rates";

export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  try {
    return NextResponse.json(await multiplyPairs(new URL(req.url).searchParams.has("swaps")));
  } catch (e) {
    console.warn("[multiply] unavailable:", e instanceof Error ? e.message : e);
    return NextResponse.json({ status: "unavailable", fetchedAt: new Date().toISOString(), pairs: [], missing: [], swaps: "done" } satisfies MultiplyResult);
  }
}
