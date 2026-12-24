"use client";
import { useEffect, type RefObject } from "react";

/**
 * One section can hold several parts that used to have an address of their own, like /#prove. A link to one of them opens that
 * part, but only once the section is on screen, so its animation is seen and not missed. `spots` and `go` must not change.
 */
export function useSpots<T>(section: RefObject<HTMLElement | null>, spots: Record<string, T>, go: (to: T) => void) {
  useEffect(() => {
    const el = section.current;
    if (!el) return;
    let want: { to: T } | null = null;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting && want) { const { to } = want; want = null; go(to); } }, { threshold: innerWidth < 1081 ? 0.12 : 0.6 });
    io.observe(el);
    const ask = (hash: string) => {
      const id = decodeURIComponent(hash.slice(1));
      if (!Object.hasOwn(spots, id)) return;
      want = { to: spots[id] };
      const r = el.getBoundingClientRect();
      if (r.top < innerHeight * 0.4 && r.bottom > innerHeight * 0.6) { want = null; go(spots[id]); }
    };
    const click = (e: MouseEvent) => { const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>("a[href*='#']"); if (a && a.pathname === location.pathname) ask(a.hash); };
    const hash = () => ask(location.hash);
    // The first one waits until React has finished putting the page up, because opening a part redraws at once.
    const first = setTimeout(hash);
    document.addEventListener("click", click);
    addEventListener("hashchange", hash);
    return () => { clearTimeout(first); io.disconnect(); document.removeEventListener("click", click); removeEventListener("hashchange", hash); };
  }, [section, spots, go]);
}
