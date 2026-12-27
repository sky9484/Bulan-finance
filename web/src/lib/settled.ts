import type { Hash, PublicClient, ReplacementReason, TransactionReceipt } from "viem";

/** Your wallet can cancel a waiting transaction, or put another one in its place. Then the chain has a receipt, but not for what you asked. */
export class NotWhatYouSent extends Error {
  constructor(why: Exclude<ReplacementReason, "repriced">) {
    super(why === "cancelled" ? "You cancelled it in your wallet, so nothing moved. It only cost the network fee." : "Your wallet sent something else in its place. Check your balance before you try again.");
  }
}

/** Waits until it's on the chain. A higher network fee for the same transaction is fine. Anything else in its place isn't. */
export async function settled(client: Pick<PublicClient, "waitForTransactionReceipt">, hash: Hash): Promise<TransactionReceipt> {
  let why: ReplacementReason | undefined;
  const receipt = await client.waitForTransactionReceipt({ hash, onReplaced: (r) => { why = r.reason; } });
  if (why && why !== "repriced") throw new NotWhatYouSent(why);
  return receipt;
}
