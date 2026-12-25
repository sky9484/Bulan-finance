"use client";
import { useEffect, useLayoutEffect } from "react";
import { clearMarks } from "@/lib/prefs";

const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;
/** The front pages are always light. A wrong link inside the app opens one with the app's own colours still on, so this takes them off before anything is drawn. */
export function PlainLook() {
  useBeforePaint(clearMarks, []);
  return <script dangerouslySetInnerHTML={{ __html: `(function(d){delete d.theme;delete d.menu;delete d.hide})(document.documentElement.dataset)` }} />;
}
