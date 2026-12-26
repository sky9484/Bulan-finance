"use client";
import { zeroHash } from "viem";
import { useAccount, useReadContracts } from "wagmi";
import { useProfile } from "./profile";
import { useSafety } from "./safety";
import { sealedAbi } from "./sealed";
import { countDone, type Done, nextStep } from "./steps";
import { useAgreed } from "./terms";
import { useFunds } from "./useFunds";
import { useMyRanges } from "./usePool3";
import { useSealed } from "./useSealed";
import { useVault } from "./useVault";
import { useVaults } from "./useVaults";
import { useVenus } from "./useVenus";

/** Which of the eight first steps are done, read from BNB Chain and from this device. `ready` is false until everything has answered, or said it can’t. */
export function useFirstSteps() {
  const { address } = useAccount(), agreed = useAgreed(address), { word } = useSafety(), { sol } = useProfile();
  const vault = useVault(), vaults = useVaults(), funds = useFunds(), venus = useVenus(), ranges = useMyRanges(), sealed = useSealed();
  const papers = useReadContracts({ contracts: sealed.held.map((b) => ({ address: b.token, abi: sealedAbi, functionName: "certificatesBy", args: [address ?? "0x0000000000000000000000000000000000000000"] }) as const), query: { enabled: !!address && sealed.held.length > 0, staleTime: 30_000 } });
  const fund = funds.funds.some((f) => (f.units ?? 0n) > 0n), defi = vaults.all.some((x) => (x.position ?? 0n) > 0n) || (venus.ready && venus.savedUsd > 0n) || (ranges.data?.all.length ?? 0) > 0;
  const seal = sealed.held.some((h) => !!h.handle && h.handle !== zeroHash), proof = (papers.data ?? []).some((r) => ((r.result as readonly bigint[] | undefined)?.length ?? 0) > 0);
  const done: Done = { terms: !!agreed, word: !!word, link: !!sol, coins: (vault.wallet ?? 0n) > 0n || fund || defi || seal, defi, fund, seal, proof };
  const ready = !address || ((vault.ready || vault.isError) && !funds.isLoading && (venus.ready || venus.isError) && (ranges.data !== undefined || ranges.isError) && !sealed.loading && !papers.isLoading);
  /** Buying waits while every price is too old. It opens again when a manager posts the next one. */
  const waiting = funds.funds.length > 0 && !funds.isLoading && funds.funds.every((f) => f.stale);
  return { done, count: countDone(done), next: nextStep(done), ready, waiting };
}
