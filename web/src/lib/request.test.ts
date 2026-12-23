import { describe, expect, it } from "vitest";
import { UnknownRpcError, UserRejectedRequestError } from "viem";
import { clearRequest, noteRequest, openRequest, REQUEST_KEPT_MS, walletAnswered } from "./request";

const ME = "0xAbC0000000000000000000000000000000000001";
function memory() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
}

describe("one wallet request at a time", () => {
  it("remembers a request until it's cleared, however the address is written", () => {
    const s = memory();
    expect(openRequest(ME, 1000, s)).toBeNull();
    const id = noteRequest(ME, 7, 1000, s);
    expect(openRequest(ME.toLowerCase(), 1500, s)).toEqual({ id, nonce: 7, at: 1000 });
    clearRequest(ME, id, s);
    expect(openRequest(ME, 1500, s)).toBeNull();
  });
  it("doesn't let one tab clear another tab's request", () => {
    const s = memory();
    const old = noteRequest(ME, 7, 1000, s);
    const newer = noteRequest(ME, 8, 1000, s);
    clearRequest(ME, old, s);
    expect(openRequest(ME, 1500, s)?.id).toBe(newer);
  });
  it("keeps wallets apart", () => {
    const s = memory();
    noteRequest(ME, 7, 1000, s);
    expect(openRequest("0x0000000000000000000000000000000000000002", 1500, s)).toBeNull();
  });
  it("gives up after ten minutes, so nobody stays locked out", () => {
    const s = memory();
    noteRequest(ME, 7, 1000, s);
    expect(openRequest(ME, 1000 + REQUEST_KEPT_MS - 1, s)).not.toBeNull();
    expect(openRequest(ME, 1000 + REQUEST_KEPT_MS, s)).toBeNull();
  });
  it("knows a declined request from a lost connection", () => {
    expect(walletAnswered(new UserRejectedRequestError(new Error("User rejected the request.")))).toBe(true);
    expect(walletAnswered({ cause: { cause: { code: 4001 } } })).toBe(true);
    expect(walletAnswered({ code: -32000 })).toBe(true);
    expect(walletAnswered(new UnknownRpcError(new TypeError("Failed to fetch")))).toBe(false);
    expect(walletAnswered({ code: 4900 })).toBe(false);
    expect(walletAnswered(null)).toBe(false);
  });
  it("ignores broken notes and a browser without storage", () => {
    const s = memory();
    for (const bad of ["{", "5", '{"id":1}', '{"id":"a","nonce":"7","at":1}']) {
      s.setItem(`bulan.request.${ME}`.toLowerCase(), bad);
      expect(openRequest(ME, 1500, s)).toBeNull();
    }
    const id = noteRequest(ME, 7, 1000, null);
    clearRequest(ME, id, null);
    expect(openRequest(ME, 1500, null)).toBeNull();
  });
});
