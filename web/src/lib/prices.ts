import { type Address, encodeFunctionData, type Hex, keccak256, parseAbi, toBytes } from "viem";
import { bsc, bscTestnet } from "viem/chains";
import { oracleAbi } from "./abi";
import { fmtAmount, parseAmount } from "./format";

/**
 * Posting a fund's unit price. The manager's own wallet signs the price, and the price contract checks who signed it, that it's
 * new, and that it hasn't moved too far. So nobody has to keep a key in a file, and anyone may carry the signed price to the chain.
 */
export const MANAGER_ROLE = keccak256(toBytes("MANAGER_ROLE"));
export type Update = { nav: bigint; asOf: bigint; nonce: bigint };
export type Signed = { oracle: Address; update: Update; signature: Hex };

/** The name a price is signed under. A contract keeps the one it was published with, so the set from November still has the old one. */
export const PRICE_NAME = "Bulan fund price", PRICE_NAMES = [PRICE_NAME, "SplashzNavOracle"];
const types = { NavUpdate: [{ name: "nav", type: "uint256" }, { name: "asOf", type: "uint64" }, { name: "nonce", type: "uint64" }] } as const;
/** The message a manager signs for one fund. */
export const priceMessage = (chainId: number, oracle: Address, message: Update, name = PRICE_NAME) => ({ domain: { name, version: "1", chainId, verifyingContract: oracle }, types, primaryType: "NavUpdate" as const, message });

/** A public contract that carries several calls in one transaction. It's the same one on nearly every chain. */
export const BUNDLER: Address = bscTestnet.contracts.multicall3.address;
/** Where it exists. A throwaway chain on this computer has none, so each price goes out on its own there. */
export const bundles = (chainId: number) => chainId === bscTestnet.id || chainId === bsc.id;
export const bundlerAbi = parseAbi(["struct Call3 { address target; bool allowFailure; bytes callData; }", "struct Result { bool success; bytes returnData; }", "function aggregate3(Call3[] calls) payable returns (Result[])"]);
export const submitCall = (s: Signed) => ({ address: s.oracle, abi: oracleAbi, functionName: "submit", args: [s.update, s.signature] }) as const;
/** Every price in one transaction. If one is refused, none is posted. */
export const together = (all: readonly Signed[]) => ({ address: BUNDLER, abi: bundlerAbi, functionName: "aggregate3", args: [all.map((s) => ({ target: s.oracle, allowFailure: false, callData: encodeFunctionData(submitCall(s)) }))] }) as const;

/** Prices are shown with four figures after the dot everywhere, so that's how they're typed too. */
export const PLACES = 4;
export const showPrice = (v: bigint) => fmtAmount(v, 18, PLACES);
/** What someone typed, checked the way the contract will check it. `most` is the biggest move it takes, in hundredths of a percent. */
export function readPrice(text: string, now: bigint | undefined, most: number): { value: bigint; change: number } | { why: string } {
  const value = parseAmount(text);
  if (!value) return { why: "Type a price, like 1.0254." };
  if ((text.trim().split(".")[1] ?? "").length > PLACES) return { why: `Use ${PLACES} figures after the dot, at most.` };
  if (!now) return { value, change: 0 };
  const moved = value > now ? value - now : now - value;
  if (moved * 10_000n > now * BigInt(most)) return { why: `One price can move ${most / 100}% at most. The last one was ${showPrice(now)}.` };
  return { value, change: Number(((value - now) * 1_000_000n) / now) / 10_000 };
}
export const showChange = (c: number) => (c === 0 ? "Same as before" : `${c > 0 ? "+" : "−"}${Math.abs(c).toFixed(2)}%`);
