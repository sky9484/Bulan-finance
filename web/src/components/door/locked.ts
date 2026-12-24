/**
 * Privy keeps the key in a locked window of its own, which opens a moment after the page. If we ask for something just before
 * it's open, the library misses the news and sits still for 30 seconds. So every request waits for the window here first.
 */
export const BLOCKED = "The wallet’s own window didn’t open. Turn off blockers for this page, or use MetaMask.";

export function lockedWindow(page: Pick<EventTarget, "addEventListener"> | undefined = typeof window === "undefined" ? undefined : window) {
  const open = new Promise<void>((yes) => {
    page?.addEventListener("message", (e) => {
      // It only ends a wait, so it doesn't matter who says it. A tenth of a second more, so the library has taken it in too.
      if (((e as MessageEvent).data as { event?: string } | null)?.event === "privy:iframe:ready") setTimeout(yes, 100);
    });
  });
  return function whenOpen(patience = 20_000): Promise<void> {
    let late: ReturnType<typeof setTimeout>;
    const tooLate = new Promise<never>((_, no) => { late = setTimeout(() => no(new Error(BLOCKED)), patience); });
    return Promise.race([open, tooLate]).finally(() => clearTimeout(late));
  };
}
