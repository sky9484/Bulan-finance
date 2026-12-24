"use client";
import { useEffect } from "react";

/** A link to one question opens it. */
export function OpenSpot() {
  useEffect(() => {
    const show = () => {
      const spot = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (spot instanceof HTMLDetailsElement) { spot.open = true; spot.scrollIntoView(); }
    };
    show();
    addEventListener("hashchange", show);
    return () => removeEventListener("hashchange", show);
  }, []);
  return null;
}
