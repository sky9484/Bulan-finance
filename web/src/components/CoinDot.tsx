import { picOf } from "@/lib/coinPics";

/** A coin's own logo, round. Its name always stands beside it, so it says nothing to a screen reader. The style is here because the front page has a stylesheet of its own. */
export function CoinPic({ sym, size = 22, known }: { sym: string; size?: number; known?: boolean }) {
  const src = picOf(sym, known);
  // eslint-disable-next-line @next/next/no-img-element
  return src && <img src={src} alt="" width={size} height={size} loading="lazy" decoding="async" style={{ flex: "none", display: "block", width: size, height: size, borderRadius: "50%", background: "#fff" }} />;
}
/** The same, with something to show for every coin: one without a logo we could confirm gets a plain disc with its letters. */
export function CoinDot({ sym, size = 34, known }: { sym: string; size?: number; /** False for a coin someone pasted. */ known?: boolean }) {
  const pic = picOf(sym, known), letters = sym.slice(0, 2);
  return <span className="coindot" style={{ width: size, height: size, fontSize: size * 0.38 }}>{pic ? <CoinPic sym={sym} size={size} known={known} /> : letters}</span>;
}
/** Both coins of a pair, overlapping. Their names stand beside it, so it says nothing to a screen reader. */
export const CoinPair = ({ a, b, size = 34, known = [true, true] }: { a: string; b: string; size?: number; known?: readonly [boolean, boolean] }) => <span className="coinpair" aria-hidden="true"><CoinDot sym={a} size={size} known={known[0]} /><CoinDot sym={b} size={size} known={known[1]} /></span>;
/** A coin's name with its logo in front. */
export const CoinName = ({ sym, size = 28, children }: { sym: string; size?: number; children?: React.ReactNode }) => <span className="coinname"><CoinDot sym={sym} size={size} />{children ?? sym}</span>;
