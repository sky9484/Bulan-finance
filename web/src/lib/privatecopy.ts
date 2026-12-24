import { bytesToHex, hexToBytes, numberToHex, type Address, type Hex } from "viem";
import { cleanMemory, type Memory } from "./memory";

/**
 * A private copy of the assistant's memory, for another device.
 *   1. This browser makes a new random key and encrypts the chat and notes with it.
 *   2. The encrypted file goes to Walrus, a public storage network. It can't be read there.
 *   3. Zama seals the key, and the MemoryBook contract keeps it for the wallet that saved it. Only that wallet can open it.
 * We never hold the file's key, so we couldn't read a copy even if we were asked to.
 */
const SAVE = "https://publisher.walrus-testnet.walrus.space/v1/blobs", READ = ["https://aggregator.walrus-testnet.walrus.space/v1/blobs", "https://wal-aggregator-testnet.staketab.org/v1/blobs"];
/** The longest Walrus's test network keeps a file. */
export const KEEP_DAYS = 53;
/** Files are padded to whole blocks, so their size doesn't tell how much was written. */
const BLOCK = 4096;

const bytes = (s: string) => new TextEncoder().encode(s);
/** The file only opens for the wallet, network and contract it was made for. */
export const labelFor = (chainId: number, book: Address, owner: Address) => bytes(`bulan.memory.v1|${chainId}|${book}|${owner}`.toLowerCase());
export const newKey = (): bigint => BigInt(bytesToHex(crypto.getRandomValues(new Uint8Array(32))));
const cipher = (key: bigint, use: "encrypt" | "decrypt") => crypto.subtle.importKey("raw", hexToBytes(numberToHex(key, { size: 32 })) as Uint8Array, "AES-GCM", false, [use]);

export async function lock(m: Memory, key: bigint, label: Uint8Array): Promise<Uint8Array> {
  const text = bytes(JSON.stringify({ lines: m.lines, facts: m.facts, gone: m.gone }));
  const body = new Uint8Array(Math.ceil((text.length + 4) / BLOCK) * BLOCK), iv = crypto.getRandomValues(new Uint8Array(12));
  new DataView(body.buffer).setUint32(0, text.length);
  body.set(text, 4);
  const shut = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: label as Uint8Array }, await cipher(key, "encrypt"), body));
  const out = new Uint8Array(iv.length + shut.length);
  out.set(iv);
  out.set(shut, iv.length);
  return out;
}
export async function unlock(file: Uint8Array, key: bigint, label: Uint8Array): Promise<Memory> {
  let body: Uint8Array;
  try { body = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: file.slice(0, 12), additionalData: label as Uint8Array }, await cipher(key, "decrypt"), file.slice(12))); }
  catch { throw new Error("This copy doesn’t open with your wallet’s key. It may have been damaged."); }
  const size = new DataView(body.buffer).getUint32(0);
  return cleanMemory(JSON.parse(new TextDecoder().decode(body.slice(4, 4 + size))));
}

/** Walrus names a file with 32 bytes, written as short text. The contract keeps the bytes. */
export const idToHex = (id: string): Hex => {
  if (!/^[A-Za-z0-9_-]{43}$/.test(id)) throw new Error("Walrus gave back an address we don’t understand.");
  return bytesToHex(Uint8Array.from(atob(id.replace(/-/g, "+").replace(/_/g, "/") + "="), (c) => c.charCodeAt(0)));
};
export const hexToId = (h: Hex) => btoa(String.fromCharCode(...hexToBytes(h))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
export async function store(file: Uint8Array): Promise<Hex> {
  for (let left = 1; ; left--) {
    try {
      const r = await fetch(`${SAVE}?epochs=${KEEP_DAYS}&permanent=true`, { method: "PUT", body: file, signal: AbortSignal.timeout(60_000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const b = (await r.json()) as { newlyCreated?: { blobObject?: { blobId?: string } }; alreadyCertified?: { blobId?: string } };
      return idToHex(b.newlyCreated?.blobObject?.blobId ?? b.alreadyCertified?.blobId ?? "");
    } catch (e) {
      if (left <= 0) { console.warn("[copy] Walrus:", e instanceof Error ? e.message : "error"); throw new Error("Walrus, the storage network, isn’t answering. Nothing was saved. Try again in a minute."); }
      await wait(1500);
    }
  }
}
export async function fetchCopy(file: Hex): Promise<Uint8Array> {
  const id = hexToId(file);
  let missing = true;
  // A file can take a few seconds to show up everywhere after it's saved.
  for (const pause of [0, 2000, 4000]) {
    if (pause) await wait(pause);
    for (const from of READ) {
      try {
        const r = await fetch(`${from}/${id}`, { signal: AbortSignal.timeout(20_000) });
        if (r.ok) return new Uint8Array(await r.arrayBuffer());
        if (r.status !== 404) missing = false;
      } catch { missing = false; }
    }
  }
  throw new Error(missing ? `That copy has run out. The test network keeps files for about ${KEEP_DAYS} days. Save a new one from a device that still has your notes.` : "Walrus, the storage network, isn’t answering. Try again in a minute.");
}
