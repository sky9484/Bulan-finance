import { randomBytes } from "node:crypto";
import { keep } from "../keep";

/** Server only: the one place that talks to NEAR Intents. It can only ask for previews. */
const API = "https://1click.chaindefuser.com/v0";
/** Previews need a valid address, not the visitor's. We never send a wallet address to a third party for a price.
    Random, because 1Click refuses well-known burn addresses. Nothing is ever sent here: every quote is a dry run. */
const NOBODY = `0x${randomBytes(20).toString("hex")}`;

/** The coins NEAR Intents lists. Their ids don't change, so an old list still works while the service is down. */
export const tokenList = keep(async () => {
  const r = await fetch(`${API}/tokens`, { cache: "no-store", signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error(`token list HTTP ${r.status}`);
  return (await r.json()) as unknown;
}, 3_600_000, 300_000);

/** At most this many previews a minute, whoever is asking, so one visitor can't use up everyone's share. */
const MOST = 120, MINUTE = 60_000;
let asked: number[] = [];

/** One preview. `dry` is always true: it never creates a deposit address. */
export async function preview(p: { from: string; to: string; amount: string; memo?: boolean }): Promise<{ body: unknown } | { message: string }> {
  const now = Date.now();
  asked = asked.filter((t) => now - t < MINUTE);
  if (asked.length >= MOST) return { message: "busy" };
  asked.push(now);
  const r = await fetch(`${API}/quote`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(9000),
    body: JSON.stringify({
      dry: true,
      swapType: "EXACT_INPUT",
      slippageTolerance: 100,
      originAsset: p.from,
      depositType: "ORIGIN_CHAIN",
      ...(p.memo ? { depositMode: "MEMO" } : {}),
      destinationAsset: p.to,
      amount: p.amount,
      refundTo: NOBODY,
      refundType: "INTENTS",
      recipient: NOBODY,
      recipientType: "DESTINATION_CHAIN",
      deadline: new Date(now + 3_600_000).toISOString(),
    }),
  });
  const body = (await r.json().catch(() => null)) as { message?: unknown } | null;
  if (r.ok) return { body };
  console.warn("[intents] HTTP", r.status, String(body?.message ?? "").slice(0, 120));
  return { message: typeof body?.message === "string" ? body.message : "" };
}
