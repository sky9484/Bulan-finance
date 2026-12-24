import { describe, expect, it } from "vitest";
import { cleanProfile } from "./profile";
import { base58, isSolana, signedOnSolana, solBalance, unbase58 } from "./solana";
import { LinkProblem, proveSolana, type SolWallet, usable } from "./solwallets";
import { countDone, type Done, nextStep, STEPS } from "./steps";

const hex = (h: string) => Uint8Array.from(h.match(/../g) ?? [], (x) => parseInt(x, 16));
/** RFC 8032, section 7.1, tests 1 and 2. */
const RFC = [
  ["d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a", "", "e5564300c360ac729086e2cc806e828a84877f1eb8e5d974d873e065224901555fb8821590a33bacc61e39701cf9b46bd25bf5f0595bbe24655141438e7a100b"],
  ["3d4017c3e843895a92b70aa74d1b7ebc9c982ccf2ec4968cc0cd55f12af4660c", "72", "92a009a9f0d4cab8720e820b5f642540a2b27b5416503f8fb3762223ebdb69da085ac1e43e15996e458f3613d0f11d8c387b2eaeb4302aeeb00d291612bb0c00"],
] as const;
/** A wallet the way the standard describes one, with a throwaway key made for this test. */
async function pretend(change: Partial<{ message: (m: Uint8Array) => Uint8Array; signature: (s: Uint8Array) => Uint8Array; address: string; echo: (m: Uint8Array) => Uint8Array }> = {}) {
  const { publicKey, privateKey } = (await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"])) as CryptoKeyPair;
  const address = change.address ?? base58(new Uint8Array(await crypto.subtle.exportKey("raw", publicKey))), account = { address, chains: ["solana:mainnet"], features: ["solana:signMessage"] };
  const wallet = { name: "Pretend", version: "1.0.0", icon: "data:image/svg+xml,x", chains: ["solana:mainnet"], accounts: [], features: { "standard:connect": { connect: async () => ({ accounts: [account] }) }, "solana:signMessage": { signMessage: async ({ message }: { message: Uint8Array }) => { const m = change.message?.(message) ?? message, s = new Uint8Array(await crypto.subtle.sign({ name: "Ed25519" }, privateKey, Uint8Array.from(m))); return [{ signedMessage: change.echo?.(m) ?? m, signature: change.signature?.(s) ?? s }]; } } } };
  return { address, wallet: wallet as unknown as SolWallet };
}

describe("Solana addresses", () => {
  it("reads and writes base58 like everyone else", () => {
    expect(base58(new Uint8Array(32))).toBe("1".repeat(32));
    expect(base58(new TextEncoder().encode("Hello World!"))).toBe("2NEpo7TZRRrLZSi2U");
    expect(base58(hex("0000287fb4cd"))).toBe("11233QC4");
    for (const a of ["EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", "So11111111111111111111111111111111111111112", "1".repeat(32)]) { expect(unbase58(a)).toHaveLength(32); expect(base58(unbase58(a)!)).toBe(a); }
  });
  it("knows an address from anything else", () => {
    for (const no of ["", "0x3E8Eba9933f18077f35A5c60D988AA921c945170", "EPjFWdd5AufqSSqeM2qN1xzybapC8G4w", "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt0v", "l".repeat(44), "z".repeat(9999), null, 7]) expect(isSolana(no)).toBe(false);
    expect(isSolana("EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v")).toBe(true);
  });
  it("checks signatures against the published examples", async () => {
    for (const [key, message, signature] of RFC) {
      const a = base58(hex(key));
      expect(await signedOnSolana(a, hex(message), hex(signature))).toBe(true);
      expect(await signedOnSolana(a, hex("73"), hex(signature))).toBe(false);
      expect(await signedOnSolana(a, hex(message), hex(signature).reverse())).toBe(false);
    }
    expect(await signedOnSolana("not an address", hex(""), hex(RFC[0][2]))).toBe(false);
  });
  it("reads a balance, and never makes one up", async () => {
    const say = (body: unknown, status = 200) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;
    expect(await solBalance("x", say({ result: { value: 1_500_000_000 } }))).toBe(1_500_000_000n);
    for (const bad of [{ error: { code: 1 } }, { result: { value: "12" } }, { result: { value: -1 } }, { result: { value: 1.5 } }, {}]) await expect(solBalance("x", say(bad))).rejects.toThrow();
    await expect(solBalance("x", say({ result: { value: 1 } }, 403))).rejects.toThrow();
  });
});

describe("linking a Solana wallet", () => {
  const words = (a: string) => `These are both mine: ${a}`;
  it("believes a wallet only after checking its signature", async () => {
    const { address, wallet } = await pretend(), p = await proveSolana(wallet, words);
    expect(p).toMatchObject({ address, wallet: "Pretend", text: words(address) });
    expect(await signedOnSolana(address, new TextEncoder().encode(p.text), unbase58(p.signature)!)).toBe(true);
  });
  it("refuses other words, a borrowed address and a broken signature", async () => {
    const other = (m: Uint8Array) => Uint8Array.from([...m, 33]);
    for (const w of [await pretend({ message: other }), await pretend({ message: other, echo: (m) => m.slice(0, -1) }), await pretend({ address: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v" }), await pretend({ signature: (s) => s.map((b) => b ^ 1) }), await pretend({ address: "0x12" })]) await expect(proveSolana(w.wallet, words)).rejects.toBeInstanceOf(LinkProblem);
  });
  it("talks only to wallets that speak Solana and can do what we ask", async () => {
    const { wallet } = await pretend();
    expect(usable(wallet)).toBe(true);
    for (const no of [null, "Phantom", {}, { ...wallet, chains: ["sui:mainnet"] }, { ...wallet, features: { "standard:connect": wallet.features["standard:connect"] } }, { ...wallet, name: 5 }]) expect(usable(no)).toBe(false);
  });
  it("keeps only what makes sense", () => {
    const a = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", sol = { address: a, wallet: "Phantom", text: `mine ${a}`, signature: "abc", at: 5 };
    expect(cleanProfile({ name: "  Sky <b>", sol })).toEqual({ name: "Sky b", sol });
    for (const bad of [{ ...sol, address: "0x1" }, { ...sol, text: "nothing" }, { ...sol, at: "now" }, 7, null]) expect(cleanProfile({ sol: bad }).sol).toBeNull();
    expect(cleanProfile("junk")).toEqual({ name: "", sol: null });
  });
});

describe("the eight first steps", () => {
  it("fills the moon one step at a time, and says what's next", () => {
    const d = Object.fromEntries(STEPS.map((s) => [s.id, false])) as Done;
    expect(STEPS).toHaveLength(8);
    STEPS.forEach((s, i) => { expect(countDone(d)).toBe(i); expect(nextStep(d)?.id).toBe(s.id); d[s.id] = true; });
    expect(countDone(d)).toBe(8); expect(nextStep(d)).toBeNull();
  });
});
