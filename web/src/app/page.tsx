import "./landing.css";
import { Landing } from "@/components/landing/Landing";
import { structuredData } from "@/lib/faq";

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData()).replace(/</g, "\\u003c") }} />
      <Landing />
    </>
  );
}
