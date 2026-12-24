"use client";
import { useSyncExternalStore } from "react";
import type { Hash } from "viem";
import type { Does } from "./plainly";

/**
 * One window for everything you sign. A page starts a request; this says what's about to happen, waits for a yes, and then
 * follows it to the end. There is only ever one, because only one request may be open at a time.
 */
/** The note a step gets when there's nothing more to say about it. */
export const PLAIN = "This is the step that does it.";
/** `does` is read from the request itself. A private step only has it once it's made, just before it's signed. */
/** `free` marks a step that's only a signature, so it leaves nothing behind if a later one fails. */
export type FlowStep = { label: string; note: string; does?: Does; free?: boolean };
export type Flow = {
  phase: "review" | "sealing" | "checking" | "signing" | "pending" | "success" | "error";
  title: string;
  steps: FlowStep[];
  at: number;
  hash?: Hash;
  message?: string;
  done?: string;
  /** Set when an earlier request may still be open in MetaMask. */
  release?: () => void;
  since: number;
};
let flow: Flow | null = null;
let answer: ((yes: boolean) => void) | null = null;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((f) => f());

export const useFlow = () => useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => flow, () => null);
export function startFlow(f: Pick<Flow, "title" | "steps" | "done">, ask: boolean): Promise<boolean> {
  answer?.(false);
  flow = { ...f, at: 0, phase: ask ? "review" : "checking", since: Date.now() };
  tell();
  return ask ? new Promise((r) => { answer = r; }) : Promise.resolve(true);
}
export function moveFlow(change: Partial<Flow>) {
  if (!flow) return;
  flow = { ...flow, ...change, since: change.phase && change.phase !== flow.phase ? Date.now() : flow.since };
  tell();
}
/** Fills in what a step does, once it's known. */
export function knowStep(at: number, does: Does | undefined) {
  if (flow && does) moveFlow({ steps: flow.steps.map((s, i) => (i === at ? { ...s, does } : s)) });
}
export function answerFlow(yes: boolean) {
  const a = answer;
  answer = null;
  if (yes) moveFlow({ phase: "checking" }); else closeFlow();
  a?.(yes);
}
/** Hides the window. A request that's already with MetaMask or the chain carries on. */
export function closeFlow() {
  if (answer) { const a = answer; answer = null; a(false); }
  flow = null;
  tell();
}

/* ---------- short notes, and the screen you see while signing in or out ---------- */
/** A note with a `go` waits longer, and has a button that opens a page. */
export type Note = { id: number; text: string; kind: "good" | "warn"; go?: { name: string; href: string; key: string } };
let notes: Note[] = [], count = 0;
const noteListeners = new Set<() => void>();
export const useNotes = () => useSyncExternalStore((f) => { noteListeners.add(f); return () => { noteListeners.delete(f); }; }, () => notes, () => notes);
export function dropNote(id: number) { notes = notes.filter((n) => n.id !== id); noteListeners.forEach((f) => f()); }
export function say(text: string, kind: Note["kind"] = "good", go?: Note["go"]) {
  const id = ++count;
  // News about the same thing takes the place of the older news.
  notes = [...notes.filter((n) => !go || n.go?.key !== go.key).slice(-2), { id, text, kind, ...(go && { go }) }];
  noteListeners.forEach((f) => f());
  // News waits under an open window, where it could cover a button, and is still there when the window closes.
  const over = (): unknown => (go && document.querySelector(".scrim") ? setTimeout(over, 10_000) : dropNote(id));
  setTimeout(over, go ? 45_000 : 4200);
}
export type Splash = "in" | "out" | null;
let splash: Splash = null;
const splashListeners = new Set<() => void>();
export const useSplash = () => useSyncExternalStore((f) => { splashListeners.add(f); return () => { splashListeners.delete(f); }; }, () => splash, () => null);
export const setSplash = (s: Splash) => { splash = s; splashListeners.forEach((f) => f()); };
