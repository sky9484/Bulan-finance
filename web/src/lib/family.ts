import { type Address, encodeAbiParameters, type Hex, keccak256, parseAbi, zeroAddress } from "viem";

/**
 * Who gets somebody's savings when they can't open Bulan any more (confidential/contracts/Family.sol). The chain only keeps a
 * fingerprint of each wallet, so the names and addresses somebody typed stay in their own browser. Both sides say yes, and nobody is
 * asked for documents: this is DeFi. A fund's units follow the law through its licensed manager instead.
 */
export const familyAbi = parseAbi([
  "struct Plan { uint48 seenAt; uint8 wait; bool care; uint48 askedAt; address askedBy; address carer; address last; bytes32[] who; uint16[] parts; uint8 taken; uint16 accepted; uint8 later; }",
  "function planOf(address owner) view returns (Plan)",
  "function askFrom(address owner) view returns (uint48)",
  "function handingOut() view returns (address[])",
  "function notice() view returns (uint48)",
  "function moonLength() view returns (uint48)",
  "function name(bytes32[] who, uint16[] parts, uint8 wait, bool care, address last, uint8 later)",
  "function here()",
  "function takeRest()",
  "function accept(address owner, uint256 place)",
  "function lookAfter(address owner, uint256 place)",
  "function ask(address owner, uint256 place)",
  "function collect(address owner, uint256 place)",
  "function sendToLast(address owner)",
  "error BadPlan()",
  "error NotNamed(address owner, address who)",
  "error NotYet(uint48 from)",
  "error AlreadyTaken()",
]);

export const CARE = 3, SOONEST = 6, LATEST = 60, MOST = 8;
/** Who gets it if everybody they named is gone too, and how many quiet moons more that waits. Nothing is chosen for them, and nothing ever comes to us by itself. */
export const LAST = {
  none: { name: "It stays mine", later: 0 }, custodian: { name: "A custodian", later: 6 }, charity: { name: "A charity", later: 12 }, bulan: { name: "Bulan", later: 12 },
} as const;
export type LastKind = keyof typeof LAST;
/** On testnet a quiet moon lasts ten minutes and the notice ten more, so anyone can see it work. With real money it's a real moon and thirty days. */
export const TEST_TIMES = [600, 600] as const, REAL_NOTICE = 30 * 86_400;
export const WAITS = [["6", "6 moons"], ["12", "12 moons"], ["24", "24 moons"]] as const;

export type Plan = { seenAt: number; wait: number; care: boolean; askedAt: number; askedBy: Address; carer: Address; last: Address; who: readonly Hex[]; parts: readonly number[]; taken: number; accepted: number; later: number };
type Raw = { seenAt: number | bigint; wait: number; care: boolean; askedAt: number | bigint; askedBy: Address; carer: Address; last: Address; who: readonly Hex[]; parts: readonly number[]; taken: number; accepted: number; later: number };
export const readPlan = (r: Raw): Plan => ({ ...r, accepted: Number(r.accepted), later: Number(r.later), seenAt: Number(r.seenAt), askedAt: Number(r.askedAt), wait: Number(r.wait), taken: Number(r.taken), parts: r.parts.map(Number) });

/** The same fingerprint the contract makes. */
export const fingerprint = (owner: Address, who: Address): Hex => keccak256(encodeAbiParameters([{ type: "address" }, { type: "address" }], [owner, who]));
/** Which place somebody has in a plan, or -1. */
export const placeOf = (plan: Pick<Plan, "who"> | undefined, owner: Address, who: Address) => (plan ? plan.who.findIndex((f) => f.toLowerCase() === fingerprint(owner, who).toLowerCase()) : -1);
/** Whether somebody said yes with their own wallet. The last place has the ninth seat. */
export const saidYes = (plan: Pick<Plan, "accepted">, place: number) => (plan.accepted & (1 << place)) !== 0;
/** From when anyone may send what's left to the last place. */
export const lastFrom = (p: Pick<Plan, "seenAt" | "wait" | "later">, times: { moon: number; notice: number }) => p.seenAt + (p.wait + p.later) * times.moon + times.notice;
export const collected = (plan: Pick<Plan, "taken">, place: number) => (plan.taken & (1 << place)) !== 0;

/**
 * Where things stand. `quiet` is how many whole moons nobody has heard from the owner.
 *   none    nobody is named
 *   fine    the owner was here lately
 *   care    somebody named may look after the interest
 *   ready   somebody named may ask for the savings
 *   asked   somebody asked, and the owner can still say "I'm here"
 *   open    the notice is over, so everybody named can collect
 */
export type Stand = { at: "none" | "fine" | "care" | "ready" | "asked" | "open"; quiet: number; careFrom: number; askFrom: number; collectFrom: number };
export function stand(p: Plan | undefined, now: number, times: { moon: number; notice: number }): Stand {
  if (!p || !p.who.length) return { at: "none", quiet: 0, careFrom: 0, askFrom: 0, collectFrom: 0 };
  const quiet = Math.max(0, Math.floor((now - p.seenAt) / times.moon)), careFrom = p.seenAt + CARE * times.moon, askFrom = p.seenAt + p.wait * times.moon, collectFrom = p.askedAt ? p.askedAt + times.notice : 0;
  const at = p.askedAt ? (now >= collectFrom ? "open" : "asked") : now >= askFrom ? "ready" : p.care && now >= careFrom ? "care" : "fine";
  return { at, quiet, careFrom, askFrom, collectFrom };
}

/* ---------- what this browser remembers ---------- */
export type Person = { name: string; who: Address; part: number };
const SLOT = "bulan.family.v1", isAddr = (x: unknown): x is Address => typeof x === "string" && /^0x[0-9a-f]{40}$/i.test(x);
export function cleanPeople(x: unknown): Person[] {
  return Array.isArray(x) ? x.filter((p): p is Person => !!p && isAddr(p.who) && typeof p.name === "string" && Number.isInteger(p.part) && p.part > 0 && p.part <= 100).slice(0, MOST).map((p) => ({ name: p.name.slice(0, 40), who: p.who, part: p.part })) : [];
}
const all = (): Record<string, unknown> => { try { const v: unknown = JSON.parse(localStorage.getItem(SLOT) ?? "{}"); return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {}; } catch { return {}; } };
export const peopleKept = (owner: Address) => cleanPeople(all()[owner.toLowerCase()]);
export const keepPeople = (owner: Address, people: Person[]) => { try { localStorage.setItem(SLOT, JSON.stringify({ ...all(), [owner.toLowerCase()]: people })); } catch { /* private window */ } };
/** What's wrong with a list of people, in one sentence, or null. */
export function wrongWith(people: readonly Person[], me?: Address): string | null {
  if (!people.length) return "Add at least one person.";
  if (people.some((p) => !isAddr(p.who) || p.who === zeroAddress)) return "Every person needs a full wallet address.";
  if (me && people.some((p) => p.who.toLowerCase() === me.toLowerCase())) return "This wallet can’t inherit from itself. Use another one, even if it’s yours too.";
  if (new Set(people.map((p) => p.who.toLowerCase())).size < people.length) return "The same wallet is in there twice.";
  const sum = people.reduce((n, p) => n + p.part, 0);
  return sum === 100 ? null : `The parts come to ${sum}%. They need to come to 100%.`;
}
/** Cut into equal parts that always come to 100. The first ones get what's left over. */
export const evenly = (n: number) => Array.from({ length: n }, (_, i) => Math.floor(100 / n) + (i < 100 % n ? 1 : 0));
