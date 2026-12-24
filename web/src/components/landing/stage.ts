/**
 * The motion between the three steps. It runs on the browser's own animation engine and never holds a final state,
 * so a fast click or a closed tab can't leave anything half-way: cancel it all and the page is simply on its step.
 */
export type Step = 1 | 2 | 3;
/** A rounded box inside the section, measured from the section's own corner. */
export type Cut = { x: number; y: number; w: number; h: number; r: number };

const px = (n: number) => `${Math.round(Math.max(0, n) * 10) / 10}px`;
/** The jade layer cut down to that box, in a section W wide and H tall. */
export const cutTo = (c: Cut, W: number, H: number) => `inset(${px(c.y)} ${px(W - c.x - c.w)} ${px(H - c.y - c.h)} ${px(c.x)} round ${px(c.r)})`;
const WHOLE = "inset(0px 0px 0px 0px round 0px)";

/** Anyone who asked for less motion, or pressed "Pause motion", just gets the next step. */
export const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("paused") || "calm" in document.documentElement.dataset || !Element.prototype.animate;

const leg = (el: HTMLElement, n: Step) => el.querySelector<HTMLElement>(`[data-n="${n}"]`)!;
/** What the jade grows out of: the container on step 2, and the vault on step 1. */
export function boxOf(section: HTMLElement, n: Step): Cut {
  const o = section.getBoundingClientRect(), e = leg(section, n).querySelector(n === 2 ? ".board" : ".vault-art") ?? section, b = e.getBoundingClientRect();
  return { x: b.left - o.left, y: b.top - o.top, w: b.width, h: b.height, r: n === 2 ? 26 : 60 };
}

const EASE = "cubic-bezier(.2,.85,.25,1)", POP = "cubic-bezier(.25,1.45,.45,1)", GROW = "cubic-bezier(.7,0,.2,1)";
/** How long the old step stays while it leaves, in milliseconds. */
export const LEAVING = 300;

export function move(section: HTMLElement, jade: HTMLElement, from: Step, to: Step, before: Cut): Animation[] {
  const all: Animation[] = [], old = leg(section, from), now = leg(section, to), { width: W, height: H } = section.getBoundingClientRect();
  const far = W < 621 ? 22 : 90, hush = { opacity: 0 };
  /** Come in from `start`, one after another. */
  const bring = (what: string, start: Keyframe, at: number, gap = 0, duration = 460, easing = EASE) => now.querySelectorAll(what).forEach((e, i) => all.push(e.animate([{ ...hush, ...start }, {}], { duration, easing, delay: at + i * gap, fill: "backwards" })));
  /** Go away to `end`, and stay away until the old step is taken off the page. */
  const send = (what: string, end: Keyframe, duration = 220, gap = 0) => old.querySelectorAll(what).forEach((e, i) => all.push(e.animate([{}, { ...hush, ...end }], { duration, easing: "ease-in", delay: i * gap, fill: "forwards" })));

  send(".head,.route,.wires,.rider,figcaption,.net h3", {}, 160);
  if (from === 1) {
    send(".from .node", { transform: `translateX(${-far / 2}px)` }, 200, 18);
    send(".to .node", { transform: `translateX(${far / 2}px)` }, 200, 18);
    send(".vault-art", { transform: "scale(.72)" }, 260);
  } else if (from === 2) {
    send(".mine", { transform: `translateX(${-far / 2}px) scale(.94)` });
    send(".theirs", { transform: `translateX(${far / 2}px) scale(.94)` });
    send(".hub,.flip", { transform: "translateY(-26px) scale(.92)" });
    // The jade is already behind the container in the same colour, so the container seems to grow by itself.
    const board = old.querySelector(".board");
    if (board && to === 3) all.push(board.animate([{}, hush], { duration: 200, delay: 90, fill: "forwards", pseudoElement: "::before" }));
    if (to === 1) send(".board", { transform: "scale(.84)" }, 260);
  } else send(".pressrow,.steps", { transform: "translateY(14px)" }, 200);

  const seen = { opacity: 1 };
  if (to === 3) all.push(jade.animate([{ ...seen, clipPath: cutTo(before, W, H) }, { ...seen, clipPath: WHOLE }], { duration: 820, delay: 90, easing: GROW, fill: "backwards" }));
  if (from === 3) all.push(jade.animate([{ ...seen, clipPath: WHOLE }, { ...seen, clipPath: cutTo(boxOf(section, to), W, H), offset: 0.9 }, { ...seen, opacity: to === 2 ? 1 : 0, clipPath: cutTo(boxOf(section, to), W, H) }], { duration: 640, easing: GROW }));

  const late = from === 3 ? 440 : 140;
  if (to === 1) {
    bring(".head", { transform: "translateY(14px)" }, late);
    bring(".vault-art", { transform: "scale(.7)" }, late, 0, 560, POP);
    bring(".from .node", { transform: `translateX(${far}px) scale(.9)` }, late + 120, 40, 460);
    bring(".to .node", { transform: `translateX(${-far}px) scale(.9)` }, late + 120, 40, 460);
    bring(".net h3,figcaption,.wires", {}, late + 380);
    bring(".route", { transform: "translateY(26px)" }, late + 260);
  } else if (to === 2) {
    bring(".head", { transform: "translateY(14px)" }, late);
    if (from === 3) bring(".board", {}, 560, 0, 80);
    else bring(".board", { transform: "translateY(34px) scale(.78)" }, 110, 0, 620, POP);
    const then = from === 3 ? 600 : 330;
    bring(".hub .sealer", { transform: "translateY(-40px) scale(.78)" }, then - 60, 0, 560, POP);
    bring(".mine", { transform: `translateX(${far}px) scale(.84)` }, then, 0, 520, POP);
    bring(".theirs", { transform: `translateX(${-far}px) scale(.84)` }, then + 90, 0, 520, POP);
    bring(".flip,.hub p,.hub .btn", { transform: "translateY(12px)" }, then + 200, 60);
  } else {
    bring(".presstxt>h2,.presstxt>.lead", { transform: "translateY(20px)" }, 520, 90);
    bring(".total", { transform: "translateY(34px) scale(.92)" }, 680, 0, 560, POP);
    bring(".steps li", { transform: "translateY(16px)" }, 1000, 80);
  }
  return all;
}
