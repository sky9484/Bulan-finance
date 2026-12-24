import { memo } from "react";
import { Art } from "@/lib/art";
import { BRAND } from "@/lib/brand";

/** The Bulan logo: a full moon crossed by two rivers. It takes its colour from --mark: sand on green, green on light. */
export const Mark = memo(function Mark({ size = 32 }: { size?: number }) {
  return <span className="moonmark" aria-hidden="true" style={{ width: size, height: size }} dangerouslySetInnerHTML={{ __html: Art.moon(size) }} />;
});
export const Wordmark = ({ size = 34 }: { size?: number }) => <><Mark size={size} /><span className="wordmark"><b>{BRAND}</b><small>by Move Labs</small></span></>;
