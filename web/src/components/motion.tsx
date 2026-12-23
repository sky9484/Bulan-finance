"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Motion primitives. Rule: motion only explains something — arrival, change, cause, state.
 * Durations: 120 ms (feedback), 200 ms (state), 320 ms (arrival). One easing family.
 * Everything is disabled by prefers-reduced-motion in globals.css.
 */

/** Briefly tints a number green or red when its value moves, so live updates are noticed, not missed. */
export function Flash({ value, children, className = "" }: { value: number | null | undefined; children: ReactNode; className?: string }) {
  const prev = useRef(value);
  const [dir, setDir] = useState<"" | "up" | "down">("");
  useEffect(() => {
    const p = prev.current;
    prev.current = value;
    if (p == null || value == null || p === value) return;
    setDir(value > p ? "up" : "down");
    const t = setTimeout(() => setDir(""), 900);
    return () => clearTimeout(t);
  }, [value]);
  return <span className={`flash ${dir ? `flash-${dir}` : ""} ${className}`}>{children}</span>;
}
