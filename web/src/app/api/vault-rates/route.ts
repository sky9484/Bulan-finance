import { NextResponse } from "next/server";
import { vaultRates } from "@/lib/server/vaultRates";

export const dynamic = "force-dynamic";
/** What Venus pays for each vault's coin, today and over a week. */
export async function GET() {
  try {
    return NextResponse.json(await vaultRates());
  } catch (e) {
    console.warn("[vault-rates]", e instanceof Error ? e.message : e);
    return NextResponse.json({ status: "unavailable" }, { status: 502 });
  }
}
