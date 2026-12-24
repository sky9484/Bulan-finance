import { ONE_CLICK, type Play, PLAYS, readQuote, sideOf, SWAP_FEE } from "../leverage";
import { getJson } from "./rates";

export const isPlay = (x: string | null): x is Play => PLAYS.includes(x as Play);
/** One signed swap quote from Venus's test service. Only the coins of a loop can be asked for, and one side is always USDC. */
export async function loopQuote(give: Play, get: Play, amount: bigint) {
  const q = new URLSearchParams({
    chainId: "97", tokenInAddress: sideOf(give).underlying, tokenOutAddress: sideOf(get).underlying, exactAmountInMantissa: String(amount), type: "exact-in",
    slippagePercentage: String(SWAP_FEE / 100), recipientAddress: ONE_CLICK, refundAddress: ONE_CLICK, shouldTransferToReceiver: "true", deadlineTimestampSecs: String(Math.floor(Date.now() / 1000) + 1200),
  });
  const quote = readQuote(await getJson(`https://testnetapi.venus.io/find-swap?${q}`, 12_000), amount);
  if (!quote) throw new Error("no usable quote");
  return quote;
}
