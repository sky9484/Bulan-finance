import { NextResponse } from "next/server";
import { parseFixedQuote, parseSize, PAY_WITH, type FixedMarket, type FixedQuote } from "@/lib/fixed";
import { limiter, visitor } from "@/lib/server/limit";
import { fixedMarkets, getJson, PENDLE } from "@/lib/server/rates";

export const dynamic = "force-dynamic";
/** A price needs some address to pay out to. We use a neutral one, never the visitor's, and nothing is ever sent. */
const NOBODY = "0x000000000000000000000000000000000000dEaD";
const KEEP_MS = 60_000;
const cache = new Map<string, { at: number; quote: Promise<FixedQuote> }>();
const mayAsk = limiter(15, 60_000), each = limiter(8, 60_000);

async function load(m: FixedMarket, size: number, who: string): Promise<FixedQuote> {
  const pay = PAY_WITH[m.chainId];
  const miss = (error: string): FixedQuote => ({ status: "unavailable", id: m.id, error });
  if (!pay) return miss(`We can’t quote ${m.chain} yet.`);
  if (!each(who) || !mayAsk()) return miss("Too many quotes at once. Try again in a minute.");
  try {
    const q = new URLSearchParams({ receiver: NOBODY, slippage: "0.005", enableAggregator: "true", tokensIn: pay.address, amountsIn: String(BigInt(size) * 10n ** BigInt(pay.decimals)), tokensOut: m.pt, additionalData: "impliedApy,effectiveApy" });
    const [market, body] = await Promise.all([getJson(`${PENDLE}/v1/${m.chainId}/markets/${m.address}`, 10_000), getJson(`${PENDLE}/v2/sdk/${m.chainId}/convert?${q}`, 15_000)]);
    return parseFixedQuote(m.id, size, pay.symbol, market, body, new Date().toISOString());
  } catch (e) {
    console.warn("[fixed-quote]", m.id, e instanceof Error ? e.message : e);
    return miss("No quote for this market right now.");
  }
}

export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const size = parseSize(p.get("amount"));
  const list = await fixedMarkets().catch(() => null);
  const m = list?.markets.find((x) => x.id === p.get("id"));
  if (list && (!m || size === null)) return NextResponse.json({ error: "Unknown market or amount." }, { status: 400 });
  if (!m || size === null) return NextResponse.json({ status: "unavailable", id: "", error: "The market isn’t answering." } satisfies FixedQuote);
  const key = `${m.id}:${size}`, now = Date.now();
  for (const [k, v] of cache) if (now - v.at > KEEP_MS) cache.delete(k);
  const hit = cache.get(key) ?? { at: now, quote: load(m, size, visitor(req)) };
  cache.set(key, hit);
  const quote = await hit.quote;
  if (quote.status !== "live") cache.delete(key);
  return NextResponse.json(quote);
}
