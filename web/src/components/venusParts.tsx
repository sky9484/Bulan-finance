"use client";
import { useAccount } from "wagmi";
import { erc20Abi } from "@/lib/abi";
import { fmtAmount } from "@/lib/format";
import { askSignIn } from "@/lib/look";
import { useTx, type Step } from "@/lib/useTx";
import { testTokenAbi, VENUS, VENUS_DECIMALS, vTokenAbi, type VenusAsset } from "@/lib/venus";
import type { VenusMarket } from "@/lib/useVenus";
import { Icon } from "./icons";
import { TxNote } from "./TxNote";
import { Msg } from "./ui";

export const units = (v: bigint, d = 2) => fmtAmount(v, VENUS_DECIMALS, d);
/** A plain number for an input box, never rounded up. */
export const plain = (v: bigint) => fmtAmount(v, VENUS_DECIMALS, VENUS_DECIMALS).replace(/,/g, "").replace(/\.?0+$/, "");
export const usd = (v: bigint) => `$${fmtAmount(v)}`;
export const ASSET_OPTIONS = [["USDC", "USDC"], ["USDT", "USDT"]] as const;

/** Approve the exact amount and nothing more. Skipped when enough is already approved. */
export const approveStep = (m: VenusMarket, amount: bigint): Step[] =>
  m.allowance >= amount ? [] : [{ label: `Approve ${units(amount)} ${m.asset}`, call: { address: VENUS[m.asset].underlying, abi: erc20Abi, functionName: "approve", args: [VENUS[m.asset].vToken, amount] } }];
export const venusStep = (asset: VenusAsset, label: string, functionName: "mint" | "redeem" | "redeemUnderlying" | "borrow" | "repayBorrow", amount: bigint): Step => ({
  label,
  venus: true,
  call: { address: VENUS[asset].vToken, abi: vTokenAbi, functionName, args: [amount] },
});

export const InterestNote = () => (
  <Msg icon={<Icon name="Info" />}>This is interest. In our assessment it isn’t Shariah compliant.</Msg>
);
/** On testnet, Venus's own price feed can be far from $1. Say so, because it changes every limit on the screen. */
export function PriceNote({ markets }: { markets: VenusMarket[] }) {
  const odd = markets.filter((m) => m.price > 0n && (m.price < 98n * 10n ** 28n || m.price > 102n * 10n ** 28n));
  if (!odd.length) return null;
  return <p className="note">Venus’s testnet values {odd.map((m) => `${m.asset} at $${fmtAmount(m.price, 30)}`).join(" and ")}. Limits here follow that price.</p>;
}

/** Venus's own test tokens. Anyone can mint them, and they have no value. */
export function TestTokenButton({ asset, onDone }: { asset: VenusAsset; onDone?: () => void }) {
  const { address } = useAccount();
  const tx = useTx();
  const amount = 1_000n * 10n ** BigInt(VENUS_DECIMALS);
  return (
    <div className="gap s">
      <button className="btn line full" disabled={tx.busy} onClick={async () => {
        if (!address) return askSignIn();
        if (await tx.run({ address: VENUS[asset].underlying, abi: testTokenAbi, functionName: "allocateTo", args: [address, amount] }, `Get 1,000 test ${asset}`, { done: `1,000 test ${asset} is in your wallet.` })) onDone?.();
      }}><Icon name="Drop" />Get 1,000 test {asset}</button>
      <TxNote state={tx.state} success={`1,000 test ${asset} is in your wallet.`} />
    </div>
  );
}
