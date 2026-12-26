"use client";
import { useEffect, type RefObject } from "react";

/** Marks something with data-seen while a good part of it is on screen, so a picture that plays by itself waits until someone can see it. */
export function useSeen(ref: RefObject<HTMLElement | null>, part = 0.35) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => el.toggleAttribute("data-seen", e.isIntersecting), { threshold: part });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, part]);
}
