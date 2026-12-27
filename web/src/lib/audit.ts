import { type Address, encodeFunctionData, type Hex, hexToString, parseAbi, stringToHex } from "viem";
import { ACL, aclAbi } from "./sealed";
import type { Call } from "./useTx";

/**
 * The auditors' book (confidential/contracts/AuditBook.sol). Everybody gets on the list the same way: they apply for one country, the
 * auditor that country already has is told, and then we decide. Only an accepted auditor can ask, and only the person they asked can
 * say yes. The yes isn't in the book: it's that person's own signature on Zama's access list. Nobody can sign it for them, us included.
 */
export const auditAbi = parseAbi([
  "struct Auditor { address who; bool accepted; bytes2 country; uint48 since; string name; string licence; }",
  "struct Remark { address by; uint8 says; }",
  "struct Application { address who; bytes2 country; uint8 stage; uint48 at; uint48 decideFrom; string name; string licence; Remark[] remarks; }",
  "struct Request { address auditor; address person; uint48 askedAt; uint48 answerBy; uint48 openedAt; uint32 lasts; uint8 why; bool refused; bool closed; address[] coins; }",
  "struct Page { uint256 id; uint8 state; uint64 until; Request request; }",
  "function auditors() view returns (Auditor[])",
  "function isKeeper(address who) view returns (bool)",
  "function requestsFor(address person) view returns (Page[])",
  "function requestsBy(address auditor) view returns (Page[])",
  "function earlierFor(address person, uint256 skip) view returns (Page[])",
  "function earlierBy(address auditor, uint256 skip) view returns (Page[])",
  "function applications(uint256 before) view returns (uint256[] ids, Application[] page)",
  "function auditorsIn(bytes2 country) view returns (uint256)",
  "function notice() view returns (uint48)",
  "function applyFor(bytes2 country, string name, string licence) returns (uint256 id)",
  "function remark(uint256 id, uint8 says)",
  "function decide(uint256 id, bool yes)",
  "function takeBack(uint256 id)",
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
  "error TellThemFirst(uint48 until)",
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

/* ---------- becoming an auditor ---------- */
/** What an auditor can say about somebody who applies for their country. A number goes on the chain, never a sentence about a firm. */
export const REMARKS = ["No concerns", "We know this firm", "Please check their licence again", "We think you should say no"] as const;
const STAGES = ["open", "accepted", "turned down", "taken back"] as const;
/** On testnet the country's own auditor has ten minutes to say something, so anyone can try the whole way. With real money it's a week. */
export const TEST_NOTICE = 600, REAL_NOTICE = 7 * 86_400;
/** Where most people who use Bulan first are, then every other country by name. */
const NEAR = ["MY", "ID", "PH", "TH", "SG"], REST = "AD AG DM ER FM GD GQ GW KI KM KN LC LI MC MH NR PW SB SM SR SS ST TO TV VC VU WS AE AF AL AM AO AR AT AU AZ BA BB BD BE BF BG BH BI BJ BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CY CZ DE DJ DK DO DZ EC EE EG ES ET FI FJ FR GA GB GE GH GM GN GR GT GY HK HN HR HT HU IE IL IN IQ IR IS IT JM JO JP KE KG KH KR KW KZ LA LB LK LR LS LT LU LV LY MA MD ME MG MK ML MM MN MO MR MT MU MV MW MX MZ NA NE NG NI NL NO NP NZ OM PA PE PG PK PL PS PT PY QA RO RS RU RW SA SC SD SE SI SK SL SN SO SV SY SZ TD TG TJ TL TM TN TR TT TW TZ UA UG US UY UZ VE VN YE ZA ZM ZW".split(" ");
let names: Intl.DisplayNames | null = null;
/** "MY" to "Malaysia". */
export const countryName = (code: string) => { try { return (names ??= new Intl.DisplayNames(["en"], { type: "region" })).of(code) ?? code; } catch { return code; } };
export const COUNTRIES = (): (readonly [string, string])[] => [...NEAR.map((c) => [c, countryName(c)] as const), ...REST.map((c) => [c, countryName(c)] as const).sort((a, b) => a[1].localeCompare(b[1]))];
export const toCode = (h: Hex) => hexToString(h, { size: 2 }), fromCode = (c: string): Hex => stringToHex(c, { size: 2 });
/** A place where a licence can be checked has to be a web address, because people will press it. */
export const goodLink = (s: string) => { try { const u = new URL(s.trim()); return u.protocol === "https:" && u.hostname.includes(".") && s.trim().length <= 160; } catch { return false; } };

export type Applied = { id: number; who: Address; country: string; stage: (typeof STAGES)[number]; at: number; /** From when we may say yes, unless their auditors have all said something. */ decideFrom: number; name: string; licence: string; remarks: { by: Address; says: string }[] };
type RawApplied = { who: Address; country: Hex; stage: number; at: number; decideFrom: number; name: string; licence: string; remarks: readonly { by: Address; says: number }[] };
export const readApplied = (id: bigint, a: RawApplied): Applied => ({ id: Number(id), who: a.who, country: toCode(a.country), stage: STAGES[a.stage] ?? "taken back", at: Number(a.at), decideFrom: Number(a.decideFrom), name: a.name, licence: a.licence, remarks: a.remarks.map((r) => ({ by: r.by, says: REMARKS[r.says] ?? "Something we don’t know" })) });
/** Whether we may say yes yet: the time is over, or every auditor of that country has spoken. */
export const mayAccept = (a: Pick<Applied, "decideFrom" | "remarks">, inCountry: number, now: number) => now >= a.decideFrom || a.remarks.length >= inCountry;

export type Auditor = { who: Address; name: string; accepted: boolean; /** Two capital letters. */ country: string; /** Where anyone can check their licence. Empty for our own demo auditor. */ licence: string; since: number };
type RawAuditor = { who: Address; name: string; accepted: boolean; country: Hex; licence: string; since: number };
export const readAuditor = (a: RawAuditor): Auditor => ({ who: a.who, name: a.name, accepted: a.accepted, country: toCode(a.country), licence: a.licence, since: Number(a.since) });
export type Asked = { id: bigint; state: AskState; /** When reading ends, in seconds. Zero until they said yes. */ until: number; auditor: Address; person: Address; askedAt: number; answerBy: number; /** When the auditor first looked, in seconds. Zero until they do. */ openedAt: number; lasts: number; why: string; coins: readonly Address[] };
type Page = { id: bigint; state: number; until: bigint; request: { auditor: Address; person: Address; askedAt: number; answerBy: number; openedAt: number; lasts: number; why: number; coins: readonly Address[] } };
export const readPage = ({ id, state, until, request: r }: Page): Asked => ({ id, state: STATES[state] ?? "closed", until: Number(until), auditor: r.auditor, person: r.person, askedAt: Number(r.askedAt), answerBy: Number(r.answerBy), openedAt: Number(r.openedAt), lasts: Number(r.lasts), why: WHY[r.why] ?? "Another reason", coins: r.coins });

const several = (datas: readonly `0x${string}`[]) => ({ address: ACL, abi: aclAbi, functionName: "multicall", args: [datas] }) as unknown as Call;
/** One signature lets one auditor read these balances until a date. It can't move anything, and it can't be made for anybody else. */
export const shareCall = (auditor: Address, coins: readonly Address[], until: number) => several(coins.map((c) => encodeFunctionData({ abi: aclAbi, functionName: "delegateForUserDecryption", args: [auditor, c, BigInt(until)] })));
/** Ends it early, for all of them at once. */
export const stopCall = (who: Address, coins: readonly Address[]) => several(coins.map((c) => encodeFunctionData({ abi: aclAbi, functionName: "revokeDelegationForUserDecryption", args: [who, c] })));
