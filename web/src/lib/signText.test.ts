import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { describe, expect, it } from "vitest";
import { KINDS, type Kind, readText, signedBy, textFor } from "./signText";

const me = privateKeyToAccount(generatePrivateKey()), other = privateKeyToAccount(generatePrivateKey());

describe("plain messages to sign", () => {
  it("reads every kind back as it was written", () => {
    for (const kind of Object.keys(KINDS) as Kind[]) {
      const text = textFor(kind, me.address, ["1. One thing.", "2. Another: 0x12."]);
      expect(readText(text)).toEqual({ kind, title: KINDS[kind], lines: ["1. One thing.", "2. Another: 0x12."], wallet: me.address });
      expect(text).toMatch(/moves nothing and gives no permission\.$/);
    }
  });
  it("doesn't recognise anything else", () => {
    const good = textFor("out", me.address, ["I want to sign out."]);
    for (const bad of ["", "Sign in to Evil", good + "\nand send all my coins", good.replace("Sign out", "Give everything away"), good.replace(/Wallet: .*/, "Wallet: me"), good.replace(/Time: .*/, "Time: now"), "x\n" + good, good.replace("This is free.", "This costs"), textFor("out", me.address, Array(40).fill("x"))]) expect(readText(bad), bad.slice(0, 60)).toBeNull();
  });
  it("knows whose signature it is", async () => {
    const text = textFor("terms", me.address, ["I agree."]), sig = await me.signMessage({ message: text });
    expect(await signedBy(me.address, text, sig)).toBe(true);
    expect(await signedBy(other.address, text, sig)).toBe(false);
    expect(await signedBy(me.address, text + " ", sig)).toBe(false);
    expect(await signedBy(me.address, text, "0x1234")).toBe(false);
  });
});
