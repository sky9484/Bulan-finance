import { memo } from "react";
import { Art, type IsoName } from "@/lib/art";

/** Isometric icons: one drawing per product and screen, used small in the menu and large on cards. */
export const Iso = memo(function Iso({ name, size = 48 }: { name: IsoName; size?: number }) {
  return <span className="iso" aria-hidden="true" style={{ width: size, height: size }} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: Art.iso[name]() }} />;
});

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
