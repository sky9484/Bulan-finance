import { NextResponse } from "next/server";
import { allCoinsIn, askable, isArrive, type QuoteIn, readQuoteIn, routeOf, whyNot } from "@/lib/coinsIn";
import { preview, tokenList } from "@/lib/server/intents";
import { lifiQuote } from "@/lib/server/lifi";
import { limiter, visitor } from "@/lib/server/limit";
import { findToken } from "@/lib/quotes";

export const dynamic = "force-dynamic";

const KEEP_MS = 30_000, MOST_KEPT = 500;
const each = limiter(30, 60_000);
const cache = new Map<string, { at: number; quote: Promise<QuoteIn> }>();
const no = (error: string): QuoteIn => ({ status: "unavailable", error });

/** What a coin on another chain would become on BNB Chain, right now. */
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams, to = p.get("to"), list = await tokenList().catch(() => null);
  if (!list) return NextResponse.json(no("The price service isn’t answering."));
  const coin = allCoinsIn(list).find((c) => c.id === p.get("coin")), arrives = isArrive(to) ? findToken(list, "bsc", to) : null;
  if (!coin || !isArrive(to) || !arrives) return NextResponse.json({ error: "Unknown coin." }, { status: 400 });
  const amount = askable(coin, (p.get("amount") ?? "").slice(0, 60));
  if ("why" in amount) return NextResponse.json(no(amount.why));

  const key = `${coin.id}|${to}|${amount.units}`, now = Date.now();
  for (const [k, v] of cache) if (now - v.at > KEEP_MS || cache.size > MOST_KEPT) cache.delete(k);
  let hit = cache.get(key);
  if (!hit) {
    if (!each(visitor(req))) return NextResponse.json(no("You’re asking very quickly. Try again in a minute."));
    hit = { at: now, quote: routeOf(coin) === "LI.FI" ? lifiQuote(coin, to, amount.units).catch(() => no("The price service isn’t answering.")) : preview({ from: coin.id, to: arrives.assetId, amount: String(amount.units), memo: coin.chain === "stellar" }).then(
      (r) => ("body" in r ? readQuoteIn(r.body, to, arrives.decimals, new Date().toISOString()) : no(r.message === "busy" ? "Many people are asking at once. We’ll try again in a moment." : whyNot(r.message, coin))),
      () => no("The price service isn’t answering."),
    ) };
    cache.set(key, hit);
  }
  const quote = await hit.quote;
  if (quote.status !== "live") cache.delete(key); // try again next time instead of repeating a failure
  return NextResponse.json(quote);
}
