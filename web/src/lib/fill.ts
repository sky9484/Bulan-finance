"use client";
import { useEffect, useRef } from "react";

/** Values for a form that the assistant prepared and the person accepted. A page takes them once. Nothing is sent: the person still checks the form and presses its button. */
export type Fill = { act?: string; coin?: string; into?: string; amount?: string; times?: number; /** The DeFi part of a split, in percent. */ split?: number; who?: string; days?: string; hidden?: boolean; /** Which one of yours, when you have several. */ id?: string };
/** Added to a page's address for what you already have there, like a range, instead of the form for a new one. */
export const MINE = "#mine";
let next: { path: string; fill: Fill } | null = null;
const listeners = new Set<() => void>();
export const sendFill = (path: string, fill: Fill) => { next = { path, fill }; listeners.forEach((f) => f()); };
const bare = (path: string) => path.split(/[?#]/)[0].replace(/(.)\/$/, "$1");
/**
 * After `sendFill`, does the page still have to be opened? Not when it's open already. It has just put what was picked in its own address,
 * and opening it again would wipe that and keep the amount: "take 30 out in private" would turn into "put 30 in, for all to see".
 */
export const stillToOpen = (href: string, here: string) => href.includes("?") || bare(href) !== bare(here);

/** Brings it into view as soon as it's there. A range or a loop is read from the chain first, so its panel can take a moment. Scrolling, or leaving the page, ends the wait. */
export function bring(at: string) {
  let left = 100, off = false;
  const here = location.pathname, stop = () => { off = true; };
  addEventListener("wheel", stop, { once: true, passive: true });
  addEventListener("touchmove", stop, { once: true, passive: true });
  const look = () => {
    off ||= location.pathname !== here;
    const form = off ? null : document.querySelector<HTMLElement>(at);
    if (!form && !off && left-- > 0) return void setTimeout(look, 120);
    removeEventListener("wheel", stop);
    removeEventListener("touchmove", stop);
    if (!form) return;
    form.scrollIntoView({ block: form.offsetHeight < innerHeight * 0.8 ? "center" : "start" });
    form.classList.remove("filled");
    void form.offsetWidth;
    form.classList.add("filled");
  };
  setTimeout(look, 80);
}
/** If the form isn't on the page yet, because the wallet isn't connected, the values wait for it. `apply` can say what to bring into view; otherwise it's the page's form. */
export function useFill(path: string, apply: (f: Fill) => string | void) {
  const latest = useRef(apply);
  latest.current = apply;
  useEffect(() => {
    const take = () => {
      if (next?.path !== path) return;
      const { fill } = next;
      next = null;
      bring(latest.current(fill) || "[data-form]");
    };
    take();
    listeners.add(take);
    return () => { listeners.delete(take); };
  }, [path]);
}
