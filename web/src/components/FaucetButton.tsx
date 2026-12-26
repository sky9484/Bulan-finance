"use client";
import { useAccount, useReadContract } from "wagmi";
import { mockUsdtAbi } from "@/lib/abi";
import { deployment, isDeployed } from "@/lib/deployment";
import { useTx } from "@/lib/useTx";
import { Icon } from "./icons";
import { TxNote } from "./TxNote";

/** Test USDT for the funds and the vault. A different test token from Venus's own. */
export function FaucetButton({ onDone }: { onDone?: () => void }) {
  const { address } = useAccount();
  const last = useReadContract({ address: deployment.stable, abi: mockUsdtAbi, functionName: "lastFaucetAt", args: [address ?? "0x0000000000000000000000000000000000000000"], query: { enabled: isDeployed && !!address } });
  const tx = useTx();
  const next = last.data && last.data > 0n ? Number(last.data) + 86_400 : 0;
  const wait = Math.max(0, Math.ceil((next - Date.now() / 1000) / 3600));
  return (
    <div className="gap s" data-guide={address && wait === 0 ? "free-usdt" : undefined}>
      <button className="btn line sm full" disabled={!isDeployed || wait > 0 || tx.busy} onClick={async () => {
        if (await tx.run({ address: deployment.stable, abi: mockUsdtAbi, functionName: "faucet" }, "Get free test USDT", { done: "Test USDT is in your wallet." })) { await last.refetch(); onDone?.(); }
      }}><Icon name="Drop" />{wait > 0 ? `More test USDT in ${wait} hour${wait === 1 ? "" : "s"}` : "Get 10,000 test USDT"}</button>
      <TxNote state={tx.state} success="10,000 test USDT is in your wallet." />
    </div>
  );
}
