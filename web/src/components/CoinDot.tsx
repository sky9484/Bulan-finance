import { LogoPic, type LogoName } from "./Marks";

/** Three coins have a mark we may use as their owners publish it. The rest get a plain disc with their own letters, in the colour of their family. */
const PIC: Record<string, LogoName> = { BNB: "bnb", ETH: "ethereum", SOL: "solana" };
const FACE: Record<string, [letters: string, family: "dollar" | "bnb" | "btc"]> = {
  USDT: ["T", "dollar"], USDC: ["C", "dollar"], USD1: ["1", "dollar"], U: ["U", "dollar"], FDUSD: ["FD", "dollar"], lisUSD: ["li", "dollar"], DAI: ["D", "dollar"], USDD: ["DD", "dollar"], BUSD: ["B", "dollar"],
  slisBNB: ["sl", "bnb"], BTCB: ["B", "btc"], BTC: ["B", "btc"],
};
export function CoinDot({ sym, size = 34 }: { sym: string; size?: number }) {
  const [letters, family] = FACE[sym] ?? [sym.slice(0, 2), "other"];
  return <span className="coindot" data-family={PIC[sym] ? "mark" : family} style={{ width: size, height: size, fontSize: size * (letters.length > 1 ? 0.38 : 0.5) }}>{PIC[sym] ? <LogoPic name={PIC[sym]} size={Math.round(size * 0.64)} /> : letters}</span>;
}
/** Both coins of a pair, overlapping. Their names stand beside it, so it says nothing to a screen reader. */
export const CoinPair = ({ a, b, size = 34 }: { a: string; b: string; size?: number }) => <span className="coinpair" aria-hidden="true"><CoinDot sym={a} size={size} /><CoinDot sym={b} size={size} /></span>;
