"use client";
import { useSyncExternalStore } from "react";
import type { Candle, Interval } from "./candles";
import type { Shape } from "./draw";

/** The chart on screen, so the reading beside it and the assistant look at the same bars as you. */
export type OpenChart = { ticker: string; name: string; interval: Interval; candles: Candle[]; drawings: Shape[] };
let now: OpenChart | null = null;
const listeners = new Set<() => void>();
export const openChart = () => now;
export function setOpenChart(c: OpenChart | null) { now = c; listeners.forEach((f) => f()); }
export const useOpenChart = () => useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f); }, openChart, () => null);

/** Marks for the open chart, from our own reading or from the AI. They sit on their own layer until you keep them. */
export const MARKS_EVENT = "bulan:marks";
export const sendMarks = (marks: Shape[]) => dispatchEvent(new CustomEvent<Shape[]>(MARKS_EVENT, { detail: marks }));
