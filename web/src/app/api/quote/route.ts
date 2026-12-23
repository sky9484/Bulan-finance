import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { keep } from "@/lib/keep";
import { findToken, parseQuote, parseQuoteAmount, routeById, type Quote1Click } from "@/lib/quotes";

export const dynamic = "force-dynamic";

const API = "https://1click.chaindefuser.com/v0";
/** Previews need a valid address, not the visitor's. We never send a wallet address to a third party for a price.
    Random, because 1Click refuses well-known burn addresses. Nothing is ever sent here: every quote is a dry run. */
const NOBODY = `0x${randomBytes(20).toString("hex")}`;
const KEEP_MS = 30_000;
/** The coins NEAR Intents lists. Their ids don't change, so an old list still works while the service is down. */
const coins = keep(async () => {
  const r = await fetch(`${API}/tokens`, { cache: "no-store", signal: AbortSignal.timeout(5000) });
  if (!r.ok) throw new Error(`token list HTTP ${r.status}`);
  return (await r.json()) as unknown;
}, 3_600_000, 300_000);
const cache = new Map<string, { at: number; quote: Promise<Quote1Click> }>();

async function fetchQuote(route: NonNullable<ReturnType<typeof routeById>>, amount: number): Promise<Quote1Click> {
  const miss = (error: string): Quote1Click => ({ status: "unavailable", route: route.id, error });
  try {
    const tokens = await coins();
    const from = findToken(tokens, route.blockchain, route.symbol);
    const to = findToken(tokens, "bsc", "USDT");
    if (!from || !to) return miss("This route isn't listed right now.");
    const res = await fetch(`${API}/quote`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        dry: true, // preview only: never creates a deposit address
        swapType: "EXACT_INPUT",
        slippageTolerance: 100,
        originAsset: from.assetId,
        depositType: "ORIGIN_CHAIN",
        destinationAsset: to.assetId,
        amount: String(BigInt(amount) * 10n ** BigInt(from.decimals)),
        refundTo: route.refundTo ?? NOBODY,
        refundType: "ORIGIN_CHAIN",
        recipient: NOBODY,
        recipientType: "DESTINATION_CHAIN",
        deadline: new Date(Date.now() + 3_600_000).toISOString(),
      }),
    });
    if (!res.ok) {
      console.warn("[quote] 1Click HTTP", res.status, route.id);
      return miss("No quote for this route right now.");
    }
    return parseQuote(route.id, await res.json(), new Date().toISOString(), to.decimals);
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
    hit = { at: now, quote: fetchQuote(route, amount) };
    cache.set(key, hit);
  }
  const quote = await hit.quote;
  if (quote.status !== "live") cache.delete(key); // try again next time instead of repeating a failure
  return NextResponse.json(quote);
}
