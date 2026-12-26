import { NextResponse } from "next/server";
import { weekPicks } from "@/lib/server/picks";

export const dynamic = "force-dynamic";
export const maxDuration = 45;
/** Bulan's picks of the week: one fixed rate and one floating, by the same rules for everyone. */
export async function GET() {
  try {
    return NextResponse.json(await weekPicks());
  } catch (e) {
    console.warn("[picks]", e instanceof Error ? e.message : e);
    return NextResponse.json({ status: "unavailable" }, { status: 502 });
  }
}
