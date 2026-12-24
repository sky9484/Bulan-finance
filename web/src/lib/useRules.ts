"use client";
import { useCallback } from "react";
import { useAccount } from "wagmi";
import { askSignIn } from "./look";
import { type Safety, getSafety, setSafety, useSafety, weaker } from "./safety";
import { askTwice } from "./twice";

/** Asks here and in the wallet before anything gets less safe. True when both said yes. */
export const askWeaker = (lines: string[]) => askTwice({
  title: "Make this less safe?", text: `${lines.join(" ")} Say yes here, then once more in your wallet, so nobody else can change it.`,
  yes: "Yes, change it", no: "Keep it", kind: "safety", lines,
});
/** Their own rules, and the only way to change them. */
export function useRules(): [Safety, (change: Partial<Safety>) => Promise<boolean>] {
  const rules = useSafety(), { address } = useAccount();
  return [rules, useCallback(async (change) => {
    if (!address) { askSignIn(); return false; }
    const now = { ...getSafety(address), ...change }, lines = weaker(getSafety(address), now);
    if (lines.length && !(await askWeaker(lines))) return false;
    setSafety(address, now);
    return true;
  }, [address])];
}
