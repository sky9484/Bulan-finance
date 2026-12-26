"use client";
import { type Address, parseUnits } from "viem";
import { useAccount, usePublicClient } from "wagmi";
import { fmtAmount } from "@/lib/format";
import { askSignIn } from "@/lib/look";
import { atLeast, ROUTER, routerAbi, WBNB } from "@/lib/swap";
import { type Call, useTx } from "@/lib/useTx";
import { freeAbi, type VaultSpec } from "@/lib/vaults";
import { testTokenAbi } from "@/lib/venus";
import { CHAIN } from "@/lib/wagmi";
import { FaucetButton } from "../FaucetButton";
import { Icon } from "../icons";
import { TxNote } from "../TxNote";

/** How many places a person wants to see. Bitcoin needs more of them than a dollar does. */
export const placesFor = (v: VaultSpec) => (v.dollar ? 2 : v.id === "BTC" ? 6 : 4);
/** Venus rounds every deposit down by a hair. This is how much of a hair nobody should have to look at: a thousandth of the last figure shown. */
export const hairOf = (v: VaultSpec) => 10n ** BigInt(v.places - placesFor(v)) / 1_000n;
/** 249.999999 reads as 250.00. Anything further off than a hair is shown as it is, never rounded up. */
export function neat(n: bigint | undefined, places: number, show: number) {
  if (n === undefined) return fmtAmount(n);
  const step = 10n ** BigInt(places - show), next = ((n + step - 1n) / step) * step;
  return fmtAmount(next - n <= step / 1_000n ? next : n, places, show);
}
export const coinsOf = (n: bigint | undefined, v: VaultSpec) => neat(n, v.places, placesFor(v));
/** The whole figure for an input box, never rounded. */
export const wholeOf = (n: bigint, places: number) => { const t = fmtAmount(n, places, places).replace(/,/g, ""); return t.includes(".") ? t.replace(/\.?0+$/, "") : t; };

/** Test coins for one vault. Each coin gives itself away in its own way, and one of them has to be bought with a little test BNB. */
export function FreeCoins({ v, onDone }: { v: VaultSpec; onDone: () => void }) {
  const { address } = useAccount(), chain = usePublicClient({ chainId: CHAIN.id }), tx = useTx(), free = v.free;
  if (v.id === "USDT") return <FaucetButton onDone={onDone} />;
  if (!free) return <a className="btn line full" href="https://www.bnbchain.org/en/testnet-faucet" target="_blank" rel="noreferrer"><Icon name="Drop" />Get free test BNB</a>;
  const swap = free.by === "swap", what = swap ? `Swap ${free.some} test BNB for test ${v.sym}` : `Get ${Number(free.some).toLocaleString("en-US")} test ${v.sym}`, done = `Test ${v.sym} is in your wallet.`;
  const go = async (me: Address) => {
    const some = parseUnits(free.some, swap ? 18 : v.places);
    const ok = await tx.runAll([{
      label: what, note: swap ? "One trade in PancakeSwap’s test pool. Its price isn’t the real one." : "Free. The test coin’s own contract gives it out.", wait: swap ? "Asking the pool for today’s price…" : "",
      call: async (): Promise<Call> => {
        if (free.by === "faucet") return { address: v.coin, abi: freeAbi, functionName: "faucet", args: [some] } as Call;
        if (free.by === "allocateTo") return { address: v.coin, abi: testTokenAbi, functionName: "allocateTo", args: [me, some] } as Call;
        const path = [WBNB, v.coin] as const, out = await chain!.readContract({ address: ROUTER, abi: routerAbi, functionName: "getAmountsOut", args: [some, path] });
        return { address: ROUTER, abi: routerAbi, functionName: "swapExactETHForTokens", args: [atLeast(out[1], 500), path, me, BigInt(Math.floor(Date.now() / 1000) + 1200)], value: some } as unknown as Call;
      },
    }], { title: what, done });
    if (ok) onDone();
  };
  return <div className="gap s"><button className="btn line full" disabled={tx.busy} onClick={() => (address ? void go(address) : askSignIn())}><Icon name={swap ? "Swap" : "Drop"} />{what}</button><TxNote state={tx.state} success={done} /></div>;
}
