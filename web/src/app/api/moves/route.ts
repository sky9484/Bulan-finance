import { NextResponse } from "next/server";
import { pricedBy, type MoveResult } from "@/lib/moves";
import { moveOf } from "@/lib/server/moves";

export const dynamic = "force-dynamic";
/** What one price did over the last 90 days. */
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("s") ?? "";
  if (!pricedBy(id)) return NextResponse.json({ error: "Unknown coin or share." }, { status: 400 });
  try {
    return NextResponse.json({ status: "live", move: await moveOf(id) } satisfies MoveResult);
  } catch (e) {
    console.warn("[moves] unavailable:", e instanceof Error ? e.message : e);
    return NextResponse.json({ status: "unavailable", move: null } satisfies MoveResult);
  }
}
