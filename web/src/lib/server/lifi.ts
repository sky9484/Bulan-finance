import { randomBytes } from "node:crypto";
import { type Arrive, BY_LIFI, type CoinIn, type QuoteIn, readLifi } from "../coinsIn";

/** Server only. LI.FI is asked for a price and nothing else: what comes back is never signed or sent. */
const API = "https://li.quest/v1/quote", BNB = "56";
/** What each coin is on BNB: its address, and how many decimals it has there. */
const LANDS: Record<Arrive, { at: string; decimals: number }> = { USDT: { at: "0x55d398326f99059fF775485246999027B3197955", decimals: 18 }, USDC: { at: "0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d", decimals: 18 }, BNB: { at: "0x0000000000000000000000000000000000000000", decimals: 18 } };
/** A price needs valid addresses, not the visitor's, so nobody's wallet is ever sent along. */
const NOBODY = `0x${randomBytes(20).toString("hex")}`, NOBODY_SOL = "11111111111111111111111111111112";
const MOST = 40, MINUTE = 60_000;
let asked: number[] = [];

export async function lifiQuote(coin: CoinIn, to: Arrive, units: bigint): Promise<QuoteIn> {
  const x = BY_LIFI.find((y) => coin.id === `lifi:${y.chain}`), now = Date.now();
  asked = asked.filter((t) => now - t < MINUTE);
  if (!x) return { status: "unavailable", error: "Unknown coin." };
  if (asked.length >= MOST) return { status: "unavailable", error: "Many people are asking at once. We’ll try again in a moment." };
  asked.push(now);
  const q = new URLSearchParams({ fromChain: x.lifi, toChain: BNB, fromToken: x.at, toToken: LANDS[to].at, fromAmount: String(units), fromAddress: x.chain === "sol" ? NOBODY_SOL : NOBODY, toAddress: NOBODY });
  const r = await fetch(`${API}?${q}`, { cache: "no-store", signal: AbortSignal.timeout(12_000) });
  if (r.status === 404 || r.status === 422) return { status: "unavailable", error: `Nobody offers a price for that right now. Try another amount, or another coin.` };
  if (!r.ok) throw new Error(`LI.FI HTTP ${r.status}`);
  return readLifi(await r.json(), to, LANDS[to].decimals, new Date().toISOString());
}
