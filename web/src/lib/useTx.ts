"use client";
import { useCallback, useRef, useState } from "react";
import { BaseError, ContractFunctionRevertedError, toEventSelector, type Hash, type TransactionReceipt } from "viem";
import { useAccount, usePublicClient, useWriteContract } from "wagmi";
import { CHAIN } from "./wagmi";
import { venusMessage } from "./venus";

export type TxState = {
  status: "idle" | "signing" | "pending" | "success" | "error";
  hash?: Hash;
  message?: string;
  /** Where we are when one action needs several signatures. */
  step?: { at: number; of: number; label: string };
};
type Call = Parameters<ReturnType<typeof useWriteContract>["writeContractAsync"]>[0];
/** `venus` marks calls that report failure with a return code instead of reverting. */
export type Step = { label: string; call: Call; venus?: boolean };

const FRIENDLY: Record<string, string> = {
  NotEligible: "This wallet isn't approved for the fund yet. Confirm eligibility first.",
  OrderReused: "This order was already sent. Check Activity before you try again.",
  Slippage: "The unit price moved while you were confirming. Check the new figures and try again.",
  StaleNav: "The fund's unit price is out of date, so orders are paused until the manager posts a new one.",
  NoNav: "The fund has no unit price yet.",
  FaucetCooldown: "You already claimed test USDT in the last 24 hours.",
  ZeroAmount: "Enter an amount above zero.",
  NotPending: "This withdrawal is no longer waiting. It was paid or cancelled.",
  SelfCertifyDisabled: "You can't approve yourself here. The fund's compliance team does it.",
  ERC20InsufficientBalance: "Your wallet doesn't have enough of this token.",
  UseRequestRedeem: "Fund units can't be sent to the fund contract. Use Withdraw instead.",
};

class Refused extends Error {}
const VENUS_FAILURE = toEventSelector("Failure(uint256,uint256,uint256)");

export function explain(e: unknown): string {
  if (e instanceof BaseError) {
    const revert = e.walk((x) => x instanceof ContractFunctionRevertedError);
    if (revert instanceof ContractFunctionRevertedError && revert.data?.errorName) {
      return FRIENDLY[revert.data.errorName] ?? `BNB Chain refused this: ${revert.data.errorName}.`;
    }
    if (/rejected|denied/i.test(e.shortMessage)) return "You declined the request in MetaMask. Nothing was sent.";
    if (/insufficient funds/i.test(e.shortMessage)) return "You need a little tBNB for network fees. Get some free from the BNB Chain testnet faucet.";
    if (/chain/i.test(e.name) && /match/i.test(e.shortMessage + e.name)) return "Your wallet is on another network. Switch to BNB Chain testnet and try again.";
    return e.shortMessage;
  }
  return e instanceof Error ? e.message : "Something went wrong.";
}

/** Did Venus say no? Checks a dry run's return value, which is a code or a list of codes. */
export function venusRefusal(result: unknown): string {
  const codes = Array.isArray(result) ? result : [result];
  for (const c of codes) if (typeof c === "bigint" && c !== 0n) return venusMessage(c);
  return "";
}

/** Try the call without sending it, so a doomed transaction never reaches the wallet or costs a fee. */
export function useTx() {
  const { address } = useAccount();
  const { writeContractAsync } = useWriteContract();
  const client = usePublicClient({ chainId: CHAIN.id });
  const [state, setState] = useState<TxState>({ status: "idle" });
  const busy = useRef(false);

  const runAll = useCallback(
    async (steps: Step[]): Promise<TransactionReceipt | null> => {
      if (busy.current || steps.length === 0 || !client) return null;
      busy.current = true;
      let last: TransactionReceipt | null = null;
      try {
        for (const [i, s] of steps.entries()) {
          const step = { at: i + 1, of: steps.length, label: s.label };
          setState({ status: "signing", step });
          const dryRun = async () => {
            const { result } = await client.simulateContract({ ...s.call, account: address } as Parameters<typeof client.simulateContract>[0]);
            const no = s.venus ? venusRefusal(result) : "";
            if (no) throw new Refused(no);
          };
          // A public RPC node can lag a block or two behind the step we just waited for, so later steps get retries.
          for (let tries = i === 0 ? 0 : 4; ; tries--) {
            try {
              await dryRun();
              break;
            } catch (e) {
              if (tries <= 0) throw e;
              await new Promise((r) => setTimeout(r, 1500));
            }
          }
          const hash = await writeContractAsync({ ...s.call, chainId: CHAIN.id } as Call);
          setState({ status: "pending", hash, step });
          last = await client.waitForTransactionReceipt({ hash });
          if (last.status !== "success") throw new Refused("The transaction failed on BNB Chain. Nothing moved except the network fee.");
          if (s.venus && last.logs.some((l) => l.topics[0] === VENUS_FAILURE)) throw new Refused(venusMessage(1n));
        }
        setState({ status: "success", hash: last?.transactionHash });
        return last;
      } catch (e) {
        setState((s) => ({ status: "error", hash: s.status === "pending" ? s.hash : undefined, message: explain(e), step: s.step }));
        return null;
      } finally {
        busy.current = false;
      }
    },
    [address, client, writeContractAsync],
  );
  const run = useCallback((call: Call, label = "") => runAll([{ label, call }]), [runAll]);
  const reset = useCallback(() => setState({ status: "idle" }), []);
  return { state, run, runAll, reset, busy: state.status === "signing" || state.status === "pending" };
}
