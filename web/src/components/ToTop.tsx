"use client";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";

/**
 * A new screen starts at its top. Next only does this when the new screen isn't in view yet, and our loading picture
 * comes first and counts as in view, so people kept the old screen's place. Going back still keeps your place.
 */
export function ToTop() {
  const path = usePathname(), last = useRef(path), back = useRef(false);
  useEffect(() => {
    const popped = () => { back.current = location.pathname !== last.current; };
    addEventListener("popstate", popped);
    return () => removeEventListener("popstate", popped);
  }, []);
  useLayoutEffect(() => {
    if (last.current === path) return;
    last.current = path;
    if (!back.current && !location.hash) scrollTo({ top: 0, behavior: "instant" });
    back.current = false;
  }, [path]);
  return null;
}
