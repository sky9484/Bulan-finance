import { NextResponse } from "next/server";
import type { DepthResult } from "@/lib/pools";
import { poolDepth } from "@/lib/server/rates";

export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const id = (new URL(req.url).searchParams.get("id") ?? "").toLowerCase();
  try {
    const d = await poolDepth(id);
    return d ? NextResponse.json(d) : NextResponse.json({ error: "Unknown pool." }, { status: 400 });
  } catch (e) {
    console.warn("[pool-depth]", e instanceof Error ? e.message : e);
    return NextResponse.json({ status: "unavailable", id: "", steps: [] } satisfies DepthResult);
  }
}
