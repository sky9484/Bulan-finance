import { Art } from "@/lib/art";

/** Small pictures that say what a product is at a glance. */
export type EmblemName = keyof typeof Art.emblem;
export const Emblem = ({ name, size = 44 }: { name: EmblemName; size?: number }) => <span className="emblem" aria-hidden="true" style={{ width: size, height: size }} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: Art.emblem[name]() }} />;

/**
 * Logos of the technology we use, exactly as their owners publish them: no recolouring, stretching or effects.
 * They say what the app is built with. They never sit under a word like "partner".
 */
const LOGOS = {
  bnb: ["BNB", "bnb.svg"],
  venus: ["Venus", "venus.svg"],
  near: ["NEAR Intents", "near-intents.png"],
  zama: ["Zama", "zama.svg"],
  pancake: ["PancakeSwap", "pancakeswap.png"],
  solana: ["Solana", "solana.svg"],
  ethereum: ["Ethereum", "ethereum.svg"],
  tron: ["Tron", "tron.svg"],
} as const;
export type LogoName = keyof typeof LOGOS;
// eslint-disable-next-line @next/next/no-img-element
export const LogoPic = ({ name, size = 28 }: { name: LogoName; size?: number }) => <img className="logopic" src={`/brand/${LOGOS[name][1]}`} alt="" width={size} height={size} />;
export const Tech = ({ name }: { name: LogoName }) => <span className="tech"><LogoPic name={name} />{LOGOS[name][0]}</span>;
