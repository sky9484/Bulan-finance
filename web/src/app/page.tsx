import { CertificateLanding } from "@/components/landing/Certificate";
import { OriginalLanding } from "@/components/landing/Original";
import { structuredData } from "@/lib/faq";
import { currentLook } from "@/lib/look.server";

export default function Landing() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData()).replace(/</g, "\\u003c") }} />
      {currentLook() === "original" ? <OriginalLanding /> : <CertificateLanding />}
    </>
  );
}
