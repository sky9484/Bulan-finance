"use client";
import { useEffect, useRef } from "react";

/** Values for a form that the assistant prepared and the person accepted. A page takes them once. Nothing is sent: the person still checks the form and presses its button. */
export type Fill = { act?: string; coin?: string; into?: string; amount?: string; times?: number; who?: string; days?: string; hidden?: boolean };
let next: { path: string; fill: Fill } | null = null;
const listeners = new Set<() => void>();
export const sendFill = (path: string, fill: Fill) => { next = { path, fill }; listeners.forEach((f) => f()); };

/** If the form isn't on the page yet, because the wallet isn't connected, the values wait for it. */
export function useFill(path: string, apply: (f: Fill) => void) {
  const latest = useRef(apply);
  latest.current = apply;
  useEffect(() => {
    const take = () => {
      if (next?.path !== path) return;
      const { fill } = next;
      next = null;
      latest.current(fill);
      setTimeout(() => {
        const form = document.querySelector<HTMLElement>("[data-form]");
        if (!form) return;
        form.scrollIntoView({ block: "center" });
        form.classList.remove("filled");
        void form.offsetWidth;
        form.classList.add("filled");
      }, 80);
    };
    take();
    listeners.add(take);
    return () => { listeners.delete(take); };
  }, [path]);
}
