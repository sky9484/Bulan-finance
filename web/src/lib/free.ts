import { type Address, type Hash, type Hex, numberToHex } from "viem";

/**
 * Network fees paid by someone else, the way BNB Chain does it for ordinary wallets (BEP-414).
 * We ask the fee payer about one exact transaction. If it says yes, the person signs that transaction with a fee of zero
 * and the fee payer sends it. It never holds a key and can't change what was signed.
 * Off until NEXT_PUBLIC_FREE_FEES_URL is set, because asking shows the fee payer the request before it's sent.
 */
const URL = process.env.NEXT_PUBLIC_FREE_FEES_URL ?? "";
export const FREE_FEES = !!URL;

async function ask<T>(method: string, params: unknown[]): Promise<T> {
  const r = await fetch(URL, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(8_000) });
  const j = (await r.json()) as { result?: T; error?: { message?: string } };
  if (j.error || j.result === undefined) throw new Error(j.error?.message ?? "The fee payer didn’t answer.");
  return j.result;
}

/** The fee payer's name when it will pay for this exact transaction, or null. A slow or broken fee payer counts as a no. */
export async function freeFor(tx: { from: Address; to?: Address; data: Hex; value: bigint; gas: bigint }): Promise<string | null> {
  if (!URL || !tx.to) return null;
  try {
    const r = await ask<{ sponsorable?: boolean; sponsorName?: string; policyName?: string }>("pm_isSponsorable", [{ from: tx.from, to: tx.to, value: numberToHex(tx.value), data: tx.data, gas: numberToHex(tx.gas) }]);
    return r.sponsorable === true ? (r.sponsorName || "a sponsor").slice(0, 40) : null;
  } catch {
    return null;
  }
}
export const sendFree = (signed: Hex) => ask<Hash>("eth_sendRawTransaction", [signed]);
