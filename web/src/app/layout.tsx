import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Albert_Sans, Bodoni_Moda } from "next/font/google";
import { headers } from "next/headers";
import { cookieToInitialState } from "wagmi";
import { BRAND } from "@/lib/brand";
import { OVERVIEW } from "@/lib/faq";
import { wagmiConfig } from "@/lib/wagmi";
import { Providers } from "./providers";

const serif = Bodoni_Moda({ subsets: ["latin"], axes: ["opsz"], variable: "--font-serif", display: "swap" });
const sans = Albert_Sans({ subsets: ["latin"], variable: "--font-sans", display: "swap" });

export const metadata: Metadata = { title: `${BRAND}: a security you can hold`, description: OVERVIEW };
export const viewport: Viewport = { themeColor: "#0c3229" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const initialState = cookieToInitialState(wagmiConfig, (await headers()).get("cookie"));
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable}`}>
      <body>
        {/* The engraved shading used by every drawing */}
        <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true"><defs><pattern id="hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(-30)"><path d="M0 2H4" stroke="var(--sh)" strokeWidth=".6" strokeOpacity=".28" /></pattern></defs></svg>
        <Providers initialState={initialState}>{children}</Providers>
      </body>
    </html>
  );
}
