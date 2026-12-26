import { type Address, encodeFunctionData, parseAbi } from "viem";
import { ACL, aclAbi } from "./sealed";
import type { Call } from "./useTx";

/**
 * The auditors' book (confidential/contracts/AuditBook.sol). Only an auditor we accepted can ask, and only the person they asked can
 * say yes. The yes isn't in the book: it's that person's own signature on Zama's access list. Nobody can sign it for them, us included.
 */
export const auditAbi = parseAbi([
  "struct Auditor { address who; string name; bool accepted; }",
  "struct Request { address auditor; address person; uint48 askedAt; uint48 answerBy; uint48 openedAt; uint32 lasts; uint8 why; bool refused; bool closed; address[] coins; }",
  "struct Page { uint256 id; uint8 state; uint64 until; Request request; }",
  "function auditors() view returns (Auditor[])",
  "function isKeeper(address who) view returns (bool)",
  "function requestsFor(address person) view returns (Page[])",
  "function requestsBy(address auditor) view returns (Page[])",
  "function accept(address who, string name)",
  "function drop(address who)",
  "function ask(address person, address[] coins, uint8 why, uint32 lasts, uint32 wait) returns (uint256 id)",
  "function refuse(uint256 id)",
  "function open(uint256 id)",
  "function close(uint256 id)",
  "error NotYourList()",
  "error NotAnAuditor(address who)",
  "error BadRequest()",
  "error StillAsking(uint256 id)",
  "error NotYours(uint256 id)",
  "error AlreadyOver(uint256 id)",
  "error NotShared(uint256 id)",
]);

/** The only reasons there are. A number goes on the chain, never a sentence about somebody. */
export const WHY = ["Yearly audit", "After an exploit", "Checking where money came from", "Tax"] as const;
const STATES = ["waiting", "sharing", "ended", "refused", "silent", "closed"] as const;
export type AskState = (typeof STATES)[number];
/** How a request stands, in the words of the person who was asked. */
export const STANDS: Record<AskState, string> = { waiting: "Waiting for you", sharing: "They can read", ended: "Shared, and over now", refused: "You said no", silent: "Not shared when time was up", closed: "Finished" };
/** And in the words of the auditor who asked. */
export const STANDS_FOR_THEM: Record<AskState, string> = { ...STANDS, waiting: "Waiting for them", sharing: "You can read", refused: "They said no" };

const DAY = 86_400;
/** How long an auditor may look, and how long somebody has to answer. The contract refuses anything over a month. */
export const LASTS = [["1", "1 day"], ["7", "1 week"], ["30", "1 month"]] as const, WAITS = [["1", "1 day"], ["3", "3 days"], ["7", "1 week"]] as const;
export const daysOf = (s: number) => { const d = Math.round(s / DAY); return d === 30 ? "1 month" : d === 7 ? "1 week" : s < DAY ? ((h) => `${h} hour${h === 1 ? "" : "s"}`)(Math.max(1, Math.round(s / 3_600))) : `${d} day${d === 1 ? "" : "s"}`; };

export type Auditor = { who: Address; name: string; accepted: boolean };
export type Asked = { id: bigint; state: AskState; /** When reading ends, in seconds. Zero until they said yes. */ until: number; auditor: Address; person: Address; askedAt: number; answerBy: number; /** When the auditor first looked, in seconds. Zero until they do. */ openedAt: number; lasts: number; why: string; coins: readonly Address[] };
type Page = { id: bigint; state: number; until: bigint; request: { auditor: Address; person: Address; askedAt: number; answerBy: number; openedAt: number; lasts: number; why: number; coins: readonly Address[] } };
export const readPage = ({ id, state, until, request: r }: Page): Asked => ({ id, state: STATES[state] ?? "closed", until: Number(until), auditor: r.auditor, person: r.person, askedAt: Number(r.askedAt), answerBy: Number(r.answerBy), openedAt: Number(r.openedAt), lasts: Number(r.lasts), why: WHY[r.why] ?? "Another reason", coins: r.coins });

const several = (datas: readonly `0x${string}`[]) => ({ address: ACL, abi: aclAbi, functionName: "multicall", args: [datas] }) as unknown as Call;
/** One signature lets one auditor read these balances until a date. It can't move anything, and it can't be made for anybody else. */
export const shareCall = (auditor: Address, coins: readonly Address[], until: number) => several(coins.map((c) => encodeFunctionData({ abi: aclAbi, functionName: "delegateForUserDecryption", args: [auditor, c, BigInt(until)] })));
/** Ends it early, for all of them at once. */
export const stopCall = (who: Address, coins: readonly Address[]) => several(coins.map((c) => encodeFunctionData({ abi: aclAbi, functionName: "revokeDelegationForUserDecryption", args: [who, c] })));
