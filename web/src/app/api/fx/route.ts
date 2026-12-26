import { NextResponse } from "next/server";
import type { FxResult } from "@/lib/fx";
import { fxNow } from "@/lib/server/fx";

export const dynamic = "force-dynamic";
/** What a US dollar is worth in ringgit, rupiah, pesos, baht and Singapore dollars. */
export async function GET() {
  try {
    return NextResponse.json({ status: "live", fx: await fxNow() } satisfies FxResult);
  } catch (e) {
    console.warn("[fx] unavailable:", e instanceof Error ? e.message : e);
    return NextResponse.json({ status: "unavailable", fx: null } satisfies FxResult);
  }
}
