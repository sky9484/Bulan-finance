import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BLOCKED, lockedWindow } from "./locked";

const says = (data: unknown) => new MessageEvent("message", { data });
const READY = { event: "privy:iframe:ready", id: "1" };

describe("the wallet's locked window", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it("holds a request until the window has opened, and a moment longer", async () => {
    const page = new EventTarget(), whenOpen = lockedWindow(page), went = vi.fn();
    void whenOpen().then(went);
    await vi.advanceTimersByTimeAsync(3_000);
    expect(went).not.toHaveBeenCalled();
    page.dispatchEvent(says(READY));
    await vi.advanceTimersByTimeAsync(50);
    expect(went).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(60);
    expect(went).toHaveBeenCalledOnce();
  });

  it("doesn't hold anything back once the window is open, even if it opened before anyone asked", async () => {
    const page = new EventTarget(), whenOpen = lockedWindow(page);
    page.dispatchEvent(says(READY));
    await vi.advanceTimersByTimeAsync(100);
    await expect(whenOpen()).resolves.toBeUndefined();
    await expect(whenOpen()).resolves.toBeUndefined();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("takes no notice of other messages, and says so when the window never opens", async () => {
    const page = new EventTarget(), said = expect(lockedWindow(page)()).rejects.toThrow(BLOCKED);
    for (const other of [null, "privy:iframe:ready", { event: "something else" }, {}]) page.dispatchEvent(says(other));
    await vi.advanceTimersByTimeAsync(20_000);
    await said;
  });
});
