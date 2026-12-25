"use client";
import { useState } from "react";
import { fmtAmount, parseAmount } from "./format";
import { type Coin3, isBnb, type Pair, type Side, which } from "./pool3";
import { beside, sqrtAt } from "./range";
import { FEE_ROOM } from "./swap";

/** For a box people can type in: no commas, and no more figures than asked for. */
export const plain = (v: bigint, c: Coin3, most = c.decimals) => fmtAmount(v, c.decimals, most).replace(/,/g, "").replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");

/** Two amounts that go into a range together. Type one, and the other follows from the price and the range. */
export function useTwoCoins({ pair, sqrt, ticks, have }: { pair: Pair; /** The pool's own price. */ sqrt: bigint | null; ticks: readonly [number, number]; have?: { a: bigint; b: bigint } }) {
  const [typed, setTyped] = useState<{ coin: Side; text: string }>({ coin: "a", text: "" });
  const lo = sqrtAt(ticks[0]), hi = sqrtAt(ticks[1]), next = (amount: bigint, side: Side) => (sqrt ? beside(amount, which(pair, side), sqrt, lo, hi) : null);
  const uses = { a: next(10n ** BigInt(pair.a.decimals), "a") !== null, b: next(10n ** BigInt(pair.b.decimals), "b") !== null };
  // If the range has no use for the coin that was typed, the other one takes over.
  const side: Side = uses[typed.coin] ? typed.coin : typed.coin === "a" ? "b" : "a", text = side === typed.coin ? typed.text : "";
  const amount = parseAmount(text, pair[side].decimals), other = amount ? next(amount, side) : null, put = side === "a" ? { a: amount ?? 0n, b: other ?? 0n } : { a: other ?? 0n, b: amount ?? 0n };
  /** What may go in. A little test BNB always stays behind for the network fee. */
  const may = (x: Side) => { const v = have?.[x] ?? 0n; return isBnb(pair[x]) ? (v > FEE_ROOM ? v - FEE_ROOM : 0n) : v; };
  return {
    amount, put, uses, may, set: setTyped, lo, hi,
    lack: !have || !amount ? undefined : (["a", "b"] as const).find((x) => put[x] > may(x)),
    clear: () => setTyped({ coin: side, text: "" }),
    shown: (x: Side) => (x === side ? text : amount && other !== null ? plain(put[x], pair[x], put[x] < 10n ** BigInt(pair[x].decimals - 2) ? Math.min(pair[x].decimals, 10) : 4) : ""),
    /** This many percent of the most both coins allow, whichever button was pressed. */
    part: (percent: number) => {
      const b = may("a") > 0n && uses.a ? next(may("a"), "a") : null, of = (v: bigint) => (v * BigInt(percent)) / 100n;
      if (b !== null && b <= may("b")) return setTyped({ coin: "a", text: plain(of(may("a")), pair.a) });
      setTyped({ coin: "b", text: plain(of(may("b")), pair.b) });
    },
  };
}
