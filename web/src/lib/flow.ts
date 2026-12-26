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
/** `free` marks a step that's only a signature, so it leaves nothing behind if a later one fails. `part` names a step's line when several steps each move money. */
export type FlowStep = { label: string; note: string; does?: Does; free?: boolean; part?: string };
/** What the whole job does. Usually that's what its main step says. When several steps each move money, every one of them gets a line. */
export function wholeOf(steps: readonly FlowStep[], main: number): Does | undefined {
  const parts = steps.flatMap((s) => (s.part && s.does ? [{ part: s.part, does: s.does }] : []));
  if (parts.length < 2) return steps[main]?.does;
  return { action: steps[main]?.does?.action ?? parts[0].does.action, place: `${parts.length} contracts`, lines: parts.map(({ part, does }): [string, string] => [part, does.lines[0]?.[1] ?? ""]), known: parts.every((p) => p.does.known), warn: parts.find((p) => p.does.warn)?.does.warn };
}
/** What it says on the track, and what that means in a line or two. */
export type Words = readonly [track: string, means: string];
/** What a choice adds. `steps` come last when it's on. `first` goes before the rest when it's on, and `without` when it's off. */
type Adds<S> = { steps: S[]; first?: S[]; without?: S[] };
/** Something the window asks before anything is signed, with a swipe. */
export type FlowChoice = { on: boolean; name: string; yes: Words; no: Words } & Adds<FlowStep>;
export type Flow = {
  phase: "review" | "sealing" | "checking" | "signing" | "pending" | "success" | "error";
  title: string;
  steps: FlowStep[];
  /** The steps that are there whatever they choose. */
  base: FlowStep[];
  at: number;
  /** Which step is the one all this is about. Those after it only follow from it. */
  main: number;
  choice?: FlowChoice;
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
/** Every step in the order it runs, and which one is the main one. */
export function laid<S>(base: S[], c?: { on: boolean } & Adds<S>): { steps: S[]; main: number } {
  const before = (c && (c.on ? c.first : c.without)) ?? [];
  return { steps: [...before, ...base, ...(c?.on ? c.steps : [])], main: before.length + base.length - 1 };
}
export function startFlow(f: Pick<Flow, "title" | "steps" | "done" | "choice">, ask: boolean): Promise<boolean> {
  answer?.(false);
  flow = { ...f, base: f.steps, ...laid(f.steps, f.choice), at: 0, phase: ask ? "review" : "checking", since: Date.now() };
  tell();
  return ask ? new Promise((r) => { answer = r; }) : Promise.resolve(true);
}
export function moveFlow(change: Partial<Flow>) {
  if (!flow) return;
  flow = { ...flow, ...change, since: change.phase && change.phase !== flow.phase ? Date.now() : flow.since };
  tell();
}
/** They swiped. The list of steps follows. */
export function chooseFlow(on: boolean) {
  if (!flow?.choice || flow.phase !== "review") return;
  const choice = { ...flow.choice, on };
  moveFlow({ choice, ...laid(flow.base, choice) });
}
/** What they left the swipe on. */
export const flowChose = () => !!flow?.choice?.on;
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
  setTimeout(over, go ? 45_000 : Math.max(4200, text.length * 80));
}
export type Splash = "in" | "out" | null;
let splash: Splash = null;
const splashListeners = new Set<() => void>();
export const useSplash = () => useSyncExternalStore((f) => { splashListeners.add(f); return () => { splashListeners.delete(f); }; }, () => splash, () => null);
export const setSplash = (s: Splash) => { splash = s; splashListeners.forEach((f) => f()); };
