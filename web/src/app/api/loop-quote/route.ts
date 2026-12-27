import { NextResponse } from "next/server";
import { limiter, visitor } from "@/lib/server/limit";
import { isPlay, loopQuote } from "@/lib/server/loopQuote";

export const dynamic = "force-dynamic";
/** One person can't use up everyone's share, and all of us together don't wear out Venus's test service. */
const each = limiter(20, 60_000), everyone = limiter(90, 60_000);

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams, give = q.get("give"), get = q.get("get"), amount = q.get("amount") ?? "";
  if (!isPlay(give) || !isPlay(get) || give === get || (give !== "USDC" && get !== "USDC") || !/^[1-9]\d{0,29}$/.test(amount)) return NextResponse.json({ error: "Not a swap this app makes." }, { status: 400 });
  if (!each(visitor(req)) || !everyone()) return NextResponse.json({ error: "Too many quotes at once. Try again in a minute." }, { status: 429 });
  try {
    const { data, out } = await loopQuote(give, get, BigInt(amount));
    return NextResponse.json({ data, out: String(out) }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    console.warn("[loop-quote]", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Venus’s test swap service isn’t answering." }, { status: 503 });
  }
}
