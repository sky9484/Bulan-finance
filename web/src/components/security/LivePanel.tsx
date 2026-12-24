"use client";
import { useWatch } from "@/lib/securityStore";
import { Checks, Verdict } from "./Checks";

/** The same checks as the window in the app, laid out as tiles, asked again every 30 seconds while the page is open. */
export function LivePanel() {
  useWatch();
  return <div className="slab livepanel"><div className="livehead"><h2>Live checks</h2><Verdict /></div><Checks className="tiles" /></div>;
}
