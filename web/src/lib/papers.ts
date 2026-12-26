import { type Address, bytesToHex, encodeAbiParameters, type Hex, hexToBytes, keccak256, numberToHex, parseAbi, stringToHex } from "viem";

/**
 * Who somebody is, sealed (confidential/contracts/Papers.sol). Each answer lies in a drawer of its own, and Zama's list works per
 * drawer, so sharing one never shares the others. Only its owner has the key. We don't, and there's no copy anywhere else.
 *
 * On testnet this only ever takes made-up people. What's sealed on a chain stays on it, so real papers have to wait for lawyers and auditors.
 */
export const papersAbi = parseAbi([
  "struct File { uint48 putAt; uint48 lookedAt; uint48 checkedUntil; address checker; bytes32 seal; }",
  "function drawers() view returns (address[5])",
  "function valueOf(address who, uint8 kind) view returns (bytes32)",
  "function fileOf(address who) view returns (File)",
  "function isChecker(address who) view returns (bool)",
  "function askedOf(address checker) view returns (address[])",
  "function sealOf(address who) view returns (bytes32)",
  "function checkedUntil(address who) view returns (uint48)",
  "function put(bytes32 name, bytes32 birthday, bytes32 country, bytes32 number, bytes proof, address checker)",
  "function empty()",
  "function look(address who)",
  "function confirm(address who, bytes32 seal, uint48 until)",
  "function turnDown(address who)",
  "error NotAChecker(address who)",
  "error NotAsked(address who)",
  "error OnlyOnce(address who)",
  "error Changed(address who)",
  "error BadDate(uint48 until)",
]);

/** Each drawer is a small contract of its own, and it only answers for one kind. */
export const drawerAbi = parseAbi(["function valueOf(address who) view returns (bytes32)"]);

export const DRAWERS = [
  { id: "name", label: "Name", what: "Your name" },
  { id: "born", label: "Birthday", what: "Your birthday" },
  { id: "country", label: "Country", what: "Your country" },
  { id: "number", label: "Paper number", what: "The number on your paper" },
  { id: "adult", label: "Over 18", what: "Over 18, yes or no" },
] as const;
export type DrawerId = (typeof DRAWERS)[number]["id"];
/** The checker gets a day to look, and a yes lasts a year. */
export const LOOK_FOR = 86_400, CHECK_FOR = 365 * 86_400;

/** Nobody here exists. The screen fills one in, and never takes what somebody types. */
export type Made = { name: string; born: string; country: string; number: string };
export const MADE_UP: readonly Made[] = [
  { name: "Aminah binti Contoh", born: "1992-04-17", country: "MY", number: "SAMPLE-0001" },
  { name: "Budi Percontohan", born: "1985-11-02", country: "ID", number: "SAMPLE-0002" },
  { name: "Maria Halimbawa", born: "1999-07-23", country: "PH", number: "SAMPLE-0003" },
  { name: "Somchai Tuayang", born: "1978-01-30", country: "TH", number: "SAMPLE-0004" },
  { name: "Sofia Beispiel", born: "2010-09-09", country: "DE", number: "SAMPLE-0005" },
];

const DAY = 86_400_000, EPOCH = 25_567;
/** Birthdays go in as days since 1 January 1900, so the contract can compare them while they're sealed. */
export const toDays = (iso: string) => Math.floor(Date.parse(`${iso}T00:00:00Z`) / DAY) + EPOCH;
export const fromDays = (n: number) => new Date((n - EPOCH) * DAY).toISOString().slice(0, 10);
/** Up to 32 bytes of text in one sealed number. Longer text is cut at a whole letter. */
export function toWord(s: string): bigint {
  const all = new TextEncoder().encode(s.trim());
  let end = Math.min(all.length, 32);
  while (end > 0 && end < all.length && (all[end] & 0xc0) === 0x80) end--;
  const out = new Uint8Array(32);
  out.set(all.slice(0, end));
  return BigInt(bytesToHex(out));
}
export const fromWord = (n: bigint) => new TextDecoder().decode(hexToBytes(numberToHex(n, { size: 32 }))).replace(/\0+$/, "");
export const codeToNumber = (c: string) => Number(BigInt(stringToHex(c, { size: 2 })));
export const numberToCode = (n: number) => String.fromCharCode((n >> 8) & 255, n & 255);
/** The four answers in the order and kinds the contract takes. The fifth, "over 18", is worked out there. */
export const answers = (m: Made) => [{ value: toWord(m.name), type: "euint256" }, { value: BigInt(toDays(m.born)), type: "euint32" }, { value: BigInt(codeToNumber(m.country)), type: "euint16" }, { value: toWord(m.number), type: "euint256" }] as const;
/** An opened answer in words. */
export function said(id: DrawerId, v: bigint | boolean, country: (code: string) => string = (c) => c): string {
  if (id === "adult") return v === true || v === 1n ? "Yes" : "No";
  if (typeof v !== "bigint") return "—";
  if (id === "born") return new Date(`${fromDays(Number(v))}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return id === "country" ? country(numberToCode(Number(v))) : fromWord(v);
}

/** The fingerprint of five sealed answers, the same one the contract makes. A yes only counts for the papers the checker really saw. */
export const sealOf = (values: readonly Hex[]): Hex => keccak256(encodeAbiParameters([{ type: "bytes32[5]" }], [values as unknown as [Hex, Hex, Hex, Hex, Hex]]));

/** Where somebody's papers stand, in the order it happens. */
export type PaperState = "empty" | "waiting" | "looked" | "checked" | "over";
export type File = { putAt: number; lookedAt: number; checkedUntil: number; checker: Address; seal: Hex };
export const readFile = (f: { putAt: number | bigint; lookedAt: number | bigint; checkedUntil: number | bigint; checker: Address; seal: Hex }): File => ({ ...f, putAt: Number(f.putAt), lookedAt: Number(f.lookedAt), checkedUntil: Number(f.checkedUntil) });
/** `until` is what the contract says counts right now, which is zero as soon as a paper changes. */
export const paperState = (f: File | undefined, until: number, now: number): PaperState => (!f?.putAt ? "empty" : until > now ? "checked" : f.checkedUntil ? "over" : f.lookedAt ? "looked" : "waiting");
