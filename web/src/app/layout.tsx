import "./globals.css";
import "./original.css";
import type { Metadata, Viewport } from "next";
import { Albert_Sans, Bodoni_Moda } from "next/font/google";
import { headers } from "next/headers";
import { cookieToInitialState } from "wagmi";
import { OVERVIEW } from "@/lib/faq";
import { LookProvider } from "@/lib/look";
import { currentLook } from "@/lib/look.server";
import { wagmiConfig } from "@/lib/wagmi";
import { Providers } from "./providers";

const serif = Bodoni_Moda({ subsets: ["latin"], axes: ["opsz"], variable: "--font-serif", display: "swap" });
const sans = Albert_Sans({ subsets: ["latin"], variable: "--font-sans", display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const look = currentLook();
  return {
    title: look === "original" ? "Splashz Treasury: put idle stablecoins to work" : "Splashz Treasury: a security you can hold",
    description: OVERVIEW,
    icons: { icon: `/icon-${look}.svg` },
  };
}
export const generateViewport = (): Viewport => ({ themeColor: currentLook() === "original" ? "#f3f2ee" : "#0f3a30" });

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const initialState = cookieToInitialState(wagmiConfig, (await headers()).get("cookie"));
  const look = currentLook();
  return (
    <html lang="en" data-look={look} className={`${serif.variable} ${sans.variable}`}>
      <head>
        <noscript><style>{`.reveal{opacity:1!important;transform:none!important}`}</style></noscript>
        {/* Cabinet Grotesk and Satoshi, free from Indian Type Foundry. Two requests on purpose: asked for together, Fontshare drops Satoshi. */}
        {look === "original" && <link rel="preconnect" href="https://api.fontshare.com" />}
        {look === "original" && <link rel="stylesheet" href="https://api.fontshare.com/v2/css?f[]=cabinet-grotesk@500,700,800&display=swap" />}
        {look === "original" && <link rel="stylesheet" href="https://api.fontshare.com/v2/css?f[]=satoshi@400,500,700&display=swap" />}
      </head>
      <body>
        {/* The engraved shading used by every drawing */}
        <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true"><defs><pattern id="hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(-30)"><path d="M0 2H4" stroke="var(--sh)" strokeWidth=".6" strokeOpacity=".28" /></pattern></defs></svg>
        <LookProvider look={look}><Providers initialState={initialState}>{children}</Providers></LookProvider>
      </body>
    </html>
  );
}
