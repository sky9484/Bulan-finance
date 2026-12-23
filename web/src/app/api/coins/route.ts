import { NextResponse } from "next/server";
import { COINS } from "@/lib/halal";
import { prices } from "@/lib/server/prices";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(await prices(COINS, (c) => ({ ticker: c.sym, name: c.name })));
}
