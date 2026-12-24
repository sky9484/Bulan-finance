"use client";
import type { TxState } from "@/lib/useTx";
import { explorer } from "@/lib/deployment";
import { useFlow } from "@/lib/flow";
import { useAsk } from "@/lib/useDoor";
import { useWallet } from "@/lib/useWallet";
import { Msg } from "./ui";

export function TxNote({ state, success }: { state: TxState; success?: string }) {
  // The signing window says all of this already. This line takes over once it’s closed.
  const open = useFlow(), { inside, name } = useWallet(), ask = useAsk();
  if (state.status === "idle" || open) return null;
  const link = state.hash ? <a href={`${explorer}/tx/${state.hash}`} target="_blank" rel="noreferrer">See it on BscScan</a> : null;
  const step = state.step && state.step.of > 1 ? <b>Step {state.step.at} of {state.step.of}. {state.step.label}. </b> : null;
  return (
    <div role="status" aria-live="polite">
      {state.status === "signing" && <Msg>{step}{!inside ? `Confirm it in ${name}.` : ask ? "Waiting for your answer." : "Getting it ready."}</Msg>}
      {state.status === "pending" && <Msg>{step}Waiting for BNB Chain. {link}</Msg>}
      {state.status === "success" && <Msg kind="ok">{success ?? "Done."} {link}</Msg>}
      {state.status === "error" && (
        <Msg kind="err">
          {step}{state.message} {state.step && state.step.at > 1 ? "The steps before this one did go through. " : ""}{link}
          {state.release && <button className="btn line sm" onClick={state.release}>It’s not there any more</button>}
        </Msg>
      )}
    </div>
  );
}
