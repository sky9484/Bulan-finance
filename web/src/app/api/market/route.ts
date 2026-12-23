import { NextResponse } from "next/server";
import { ASSETS } from "@/lib/stocks";
import { prices } from "@/lib/server/prices";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(await prices(ASSETS, (a) => ({ ticker: a.symbol, name: a.symbol })));
}
