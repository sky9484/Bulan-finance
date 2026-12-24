import { NextResponse } from "next/server";
import { coinsIn } from "@/lib/coinsIn";
import { tokenList } from "@/lib/server/intents";

export const dynamic = "force-dynamic";

/** Every coin someone can come in with, and what one is worth. */
export async function GET() {
  const coins = coinsIn(await tokenList().catch(() => null));
  if (!coins.length) return NextResponse.json({ error: "The list of coins isn’t answering." }, { status: 503 });
  return NextResponse.json({ coins }, { headers: { "cache-control": "public, max-age=300" } });
}
