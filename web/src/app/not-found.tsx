import "./landing.css";
import type { Metadata } from "next";
import Link from "next/link";
import { Foot } from "@/components/landing/Foot";
import { LandingNav } from "@/components/landing/LandingNav";
import { PlainLook } from "@/components/landing/PlainLook";
import { Art } from "@/lib/art";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `No page here: ${BRAND}` };

/** A wrong or old link. It says so in plain words, and shows the two ways on. */
export default function NotFound() {
  return (
    <div className="landing legal">
      <PlainLook />
      <LandingNav home={false} />
      <main>
        <section className="band white"><div className="wrap lost">
          <span className="lostart" aria-hidden="true" dangerouslySetInnerHTML={{ __html: Art.sign.review() }} />
          <div>
            <h1>There’s no page here</h1>
            <p>The link may be old, or missing a letter. Your money isn’t affected.</p>
            <div className="lostgo"><Link className="btn" href="/app">Open the app</Link><Link className="btn line" href="/">Go to the front page</Link></div>
          </div>
        </div></section>
      </main>
      <div className="dark deep"><Foot /></div>
    </div>
  );
}
