import { NextResponse } from "next/server";
import { preview, tokenList } from "@/lib/server/intents";
import { limiter, visitor } from "@/lib/server/limit";
import { findToken, parseQuote, parseQuoteAmount, routeById, type Quote1Click } from "@/lib/quotes";

export const dynamic = "force-dynamic";

const KEEP_MS = 30_000;
const each = limiter(30, 60_000);
const cache = new Map<string, { at: number; quote: Promise<Quote1Click> }>();

/** The three routes on the front page. Any other coin goes through /api/quote-in. */
async function fetchQuote(route: NonNullable<ReturnType<typeof routeById>>, amount: number): Promise<Quote1Click> {
  const miss = (error: string): Quote1Click => ({ status: "unavailable", route: route.id, error });
  try {
    const tokens = await tokenList(), from = findToken(tokens, route.blockchain, route.symbol), to = findToken(tokens, "bsc", "USDT");
    if (!from || !to) return miss("This route isn't listed right now.");
    const r = await preview({ from: from.assetId, to: to.assetId, amount: String(BigInt(amount) * 10n ** BigInt(from.decimals)) });
    return "body" in r ? parseQuote(route.id, r.body, new Date().toISOString(), to.decimals) : miss("No quote for this route right now.");
  } catch (e) {
    console.warn("[quote] failed", route.id, e instanceof Error ? e.message : e);
    return miss("The quote service isn't answering.");
  }
}

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const route = routeById(params.get("route"));
  const amount = parseQuoteAmount(params.get("amount"));
  if (!route || amount === null) return NextResponse.json({ error: "Unknown route or amount." }, { status: 400 });

  const key = `${route.id}:${amount}`;
  const now = Date.now();
  for (const [k, v] of cache) if (now - v.at > KEEP_MS) cache.delete(k);
  let hit = cache.get(key);
  if (!hit) {
    if (!each(visitor(req))) return NextResponse.json({ status: "unavailable", route: route.id, error: "You’re asking very quickly. Try again in a minute." } satisfies Quote1Click);
    hit = { at: now, quote: fetchQuote(route, amount) };
    cache.set(key, hit);
  }
  const quote = await hit.quote;
  if (quote.status !== "live") cache.delete(key); // try again next time instead of repeating a failure
  return NextResponse.json(quote);
}
