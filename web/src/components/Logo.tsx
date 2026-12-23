import { Art } from "@/lib/art";
import { BRAND } from "@/lib/brand";

/** The Bulan moon: a coin at an angle, lit on one side. The tab icon in app/icon.svg is the same drawing. */
export const Mark = ({ size = 32 }: { size?: number }) => <span className="moonmark" aria-hidden="true" style={{ width: size, height: size }} dangerouslySetInnerHTML={{ __html: Art.moon(size) }} />;
export const Wordmark = ({ size = 34 }: { size?: number }) => <><Mark size={size} /><span className="wordmark"><b>{BRAND}</b><small>by Move Labs</small></span></>;
