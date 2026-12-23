"use client";
import { useEffect } from "react";
import { finishJump, settleTo } from "@/lib/settle";

/** Applies the scroll rule on a computer. Phones scroll freely, and so does anyone who asked for less motion. */
export function Settle() {
  useEffect(() => {
    const fits = matchMedia("(min-width:1081px) and (min-height:600px) and (prefers-reduced-motion:no-preference)");
    let last = scrollY, down = true, timer = 0;
    let aim: HTMLElement | null = null; // where a clicked link is taking the page
    const stop = () => {
      if (!fits.matches || document.querySelector("dialog[open],.scrim")) return;
      if (aim) {
        const top = aim.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(aim).scrollMarginTop) || 0);
        const to = finishJump(scrollY, top, document.documentElement.scrollHeight - innerHeight);
        if (to === null) aim = null;
        else scrollTo({ top: to, behavior: "smooth" });
        return;
      }
      const sections = [...document.querySelectorAll<HTMLElement>(".landing :is(.hero,.band,.last)")].map((e) => ({ top: e.offsetTop, height: e.offsetHeight }));
      const to = settleTo(scrollY, innerHeight, sections, down);
      if (to !== null) scrollTo({ top: to, behavior: "smooth" });
    };
    const ends = "onscrollend" in window;
    // A "scrolling stopped" signal can arrive late, after the next move has begun. Any movement cancels it.
    const move = () => {
      if (scrollY !== last) down = scrollY > last;
      last = scrollY;
      clearTimeout(timer);
      if (!ends) timer = window.setTimeout(stop, 140);
    };
    const ended = () => { clearTimeout(timer); timer = window.setTimeout(stop, 60); };
    const follow = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>("a[href*='#']");
      if (a && a.pathname === location.pathname) aim = document.getElementById(decodeURIComponent(a.hash.slice(1)));
    };
    const takeOver = () => { aim = null; };
    addEventListener("scroll", move, { passive: true });
    if (ends) document.addEventListener("scrollend", ended);
    document.addEventListener("click", follow, true);
    const hands = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
    for (const h of hands) addEventListener(h, takeOver, { passive: true });
    return () => {
      clearTimeout(timer);
      removeEventListener("scroll", move);
      document.removeEventListener("scrollend", ended);
      document.removeEventListener("click", follow, true);
      for (const h of hands) removeEventListener(h, takeOver);
    };
  }, []);
  return null;
}
