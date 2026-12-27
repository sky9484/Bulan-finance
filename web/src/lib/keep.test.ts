import { describe, expect, it } from "vitest";
import { keep } from "./keep";

function setup(answers: (string | Error)[]) {
  let t = 0, asked = 0;
  const get = keep(async () => { const a = answers[asked++]; if (a instanceof Error) throw a; return a; }, 100, 10, () => t);
  return { get, at: (ms: number) => { t = ms; }, asked: () => asked };
}

describe("keep", () => {
  it("asks once, then again when the time is up", async () => {
    const s = setup(["a", "b"]);
    expect(await Promise.all([s.get(), s.get()])).toEqual(["a", "a"]);
    s.at(99);
    expect(await s.get()).toBe("a");
    expect(s.asked()).toBe(1);
    s.at(100);
    expect(await s.get()).toBe("b");
  });
  it("uses the old answer when a refresh fails, and waits before trying again", async () => {
    const s = setup(["a", new Error("timeout"), "c"]);
    await s.get();
    s.at(100);
    expect(await s.get()).toBe("a");
    s.at(109);
    expect(await s.get()).toBe("a");
    expect(s.asked()).toBe(2);
    s.at(110);
    expect(await s.get()).toBe("c");
  });
  it("passes the failure on when there is nothing to fall back to, and tries again next time", async () => {
    const s = setup([new Error("timeout"), "b"]);
    await expect(s.get()).rejects.toThrow("timeout");
    expect(await s.get()).toBe("b");
  });
  it("stops using an answer that got too old, and works again once a new one comes", async () => {
    const s = setup(["a", new Error("down"), new Error("still down"), "b"]);
    await s.get();
    s.at(6 * 3_600_000);
    expect(await s.get()).toBe("a");
    s.at(6 * 3_600_000 + 10);
    await expect(s.get()).rejects.toThrow("still down");
    expect(await s.get()).toBe("b");
  });
});
