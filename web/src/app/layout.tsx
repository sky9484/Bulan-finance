import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Albert_Sans, Bodoni_Moda } from "next/font/google";
import { headers } from "next/headers";
import { cookieToInitialState, type State } from "wagmi";
import { ToTop } from "@/components/ToTop";
import { BRAND } from "@/lib/brand";
import { OVERVIEW } from "@/lib/faq";
import { BOOT } from "@/lib/boot";
import { wagmiConfig } from "@/lib/wagmi";
import { Providers } from "./providers";

const serif = Bodoni_Moda({ subsets: ["latin"], axes: ["opsz"], variable: "--font-serif", display: "swap" });
const sans = Albert_Sans({ subsets: ["latin"], variable: "--font-sans", display: "swap" });

export const metadata: Metadata = { title: `${BRAND}: earn on both sides`, description: OVERVIEW };
export const viewport: Viewport = { themeColor: "#0c3229" };

/** What this visitor's own cookie says about their wallet. A broken cookie means we start without one. */
function fromCookie(cookie: string | null): State | undefined { try { const s = cookieToInitialState(wagmiConfig, cookie); return s?.connections instanceof Map ? s : undefined; } catch { return undefined; } }

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const initialState = fromCookie((await headers()).get("cookie"));
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: BOOT }} /></head>
      <body>
        {/* The engraved shading used by every drawing */}
        <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true"><defs><pattern id="hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(-30)"><path d="M0 2H4" stroke="var(--sh)" strokeWidth=".6" strokeOpacity=".28" /></pattern><radialGradient id="moonlight"><stop offset=".6" stopColor="#ecd8b5" stopOpacity=".42" /><stop offset="1" stopColor="#ecd8b5" stopOpacity="0" /></radialGradient><radialGradient id="moonshade"><stop offset=".55" stopColor="#04140f" stopOpacity=".5" /><stop offset="1" stopColor="#04140f" stopOpacity="0" /></radialGradient></defs></svg>
        <ToTop />
        <Providers initialState={initialState}>{children}</Providers>
      </body>
    </html>
  );
}
