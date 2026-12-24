import { isAddress, parseAbi, type Address } from "viem";
import raw from "@/config/private.bscTestnet.json";
import { deployment, fundByKey, LOCAL_PRIVATE } from "./deployment";

/** The encrypted side: sealed USDT, sealed fund units, and the desks that add up sealed orders. Source: /confidential. */
export type PrivateFund = { units: Address; buy: Address; exit: Address };
export type PrivateSide = { chainId: number; block: number; money: Address; /** Where each wallet keeps the sealed key to its assistant's memory. */ memory?: Address; funds: Record<string, PrivateFund> };

const ZERO = /^0x0+$/i;
const ok = (a: unknown): a is Address => typeof a === "string" && isAddress(a, { strict: false }) && !ZERO.test(a);
/** Anything half filled in counts as not there, so a page never calls an address that isn't a contract of ours. */
export function cleanSide(x: unknown): PrivateSide | null {
  const s = x as Partial<PrivateSide> | null;
  if (!s || !ok(s.money) || typeof s.chainId !== "number" || s.chainId !== deployment.chainId) return null;
  const funds: Record<string, PrivateFund> = {};
  for (const [k, f] of Object.entries(s.funds ?? {})) if (fundByKey(k) && ok(f?.units) && ok(f?.buy) && ok(f?.exit)) funds[k] = { units: f.units, buy: f.buy, exit: f.exit };
  return { chainId: s.chainId, block: Number(s.block) || 0, money: s.money, ...(ok(s.memory) ? { memory: s.memory } : {}), funds };
}
/** The addresses in the code, the same for every visitor. Null until the contracts are on this network. */
export const PUBLISHED = cleanSide(LOCAL_PRIVATE ?? raw);
/** True once every visitor has private screens. Words like "Coming next" follow it by themselves. */
export const LIVE = PUBLISHED !== null;

/** Zama's access list. It decides who may open what. */
export const ACL: Address = deployment.chainId === 31337 ? "0x50157CFfD6bBFA2DECe204a89ec419c23ef5755D" : "0x9Adac873Ae2f737AF011f0778305Cff0B220ac36";
export const aclAbi = parseAbi([
  "function delegateForUserDecryption(address delegate, address contractAddress, uint64 expirationDate)",
  "function revokeDelegationForUserDecryption(address delegate, address contractAddress)",
  "function getUserDecryptionDelegationExpirationDate(address delegator, address delegate, address contractAddress) view returns (uint64)",
]);

/** Sealed amounts have six decimals. Plain test USDT and fund units have eighteen. */
export const SEALED_DECIMALS = 6;
export const toPlain = (sealed: bigint) => sealed * 10n ** 12n;
export const toSealed = (plain: bigint) => plain / 10n ** 12n;

export const sealedAbi = parseAbi([
  "function confidentialBalanceOf(address account) view returns (bytes32)",
  "function wrap(address to, uint256 amount) returns (bytes32)",
  "function unwrap(address from, address to, bytes32 encryptedAmount, bytes inputProof) returns (bytes32)",
  "function finalizeUnwrap(bytes32 unwrapRequestId, uint64 unwrapAmountCleartext, bytes decryptionProof)",
  "function unwrapAmount(bytes32 unwrapRequestId) view returns (bytes32)",
  "function unwrapRequester(bytes32 unwrapRequestId) view returns (address)",
  "function confidentialTransfer(address to, bytes32 encryptedAmount, bytes inputProof) returns (bytes32)",
  "function confidentialTransferAndCall(address to, bytes32 encryptedAmount, bytes inputProof, bytes data) returns (bytes32)",
  "function issueCertificate(address reader, bytes32 figure, bytes proof) returns (uint256)",
  "function certificatesBy(address holder) view returns (uint256[])",
  "function certificatesFor(address reader) view returns (uint256[])",
  "struct Certificate { address holder; address reader; uint48 issuedAt; uint64 price; bytes32 figure; bytes32 answer; }",
  "function certificate(uint256 id) view returns (Certificate)",
  "event UnwrapRequested(address indexed receiver, bytes32 indexed unwrapRequestId, bytes32 amount)",
  "error BadReader(address reader)",
  "error NotEligible(address account)",
  "error StaleNav(uint64 asOf, uint64 maxAge)",
  "error InvalidUnwrapRequest(bytes32 unwrapRequestId)",
]);
export const deskAbi = parseAbi([
  "function currentBatchId() view returns (uint256)",
  "function window() view returns (uint48)",
  "function patience() view returns (uint48)",
  "function minOrders() view returns (uint16)",
  "function minOrder() view returns (uint64)",
  "struct Info { uint48 firstOrderAt; uint48 closedAt; uint32 wallets; uint64 openedTotal; }",
  "function batchInfo(uint256 batchId) view returns (uint8 state, Info info, uint48 closesAt)",
  "function isIn(uint256 batchId, address account) view returns (bool)",
  "function deposits(uint256 batchId, address account) view returns (bytes32)",
  "function unwrapRequestId(uint256 batchId) view returns (bytes32)",
  "function dispatchBatch()",
  "function dispatchBatchCallback(uint256 batchId, uint64 unwrapAmountCleartext, bytes decryptionProof)",
  "function redemptionOf(uint256 batchId) view returns (bytes32)",
  "function claim(uint256 batchId, address account) returns (bytes32)",
  "function quit(uint256 batchId) returns (bytes32)",
  "error TooFewOrders(uint256 batchId, uint32 wallets, uint16 needed)",
  "error StillOpen(uint256 batchId, uint48 closesAt)",
  "error LastBatchNotDone(uint256 batchId)",
  "error NothingToReturn(uint256 batchId, address account)",
  "error WaitingForTrustee(uint256 batchId, bytes32 orderId)",
  "error BatchUnexpectedState(uint256 batchId, uint8 current, bytes32 expectedStates)",
  "error StaleNav(uint64 asOf, uint64 maxAge)",
  "error NotEligible(address account)",
]);
export const BATCH = ["open", "closing", "done", "off"] as const;
export type BatchState = (typeof BATCH)[number];

/** Which storage network has a file. The contract stores the number, so the app can move later without a new contract. */
export const PLACE = { walrus: 1, greenfield: 2 } as const;
export const memoryAbi = parseAbi([
  "function save(uint8 place, bytes32 file, bytes32 key, bytes proof, uint32 basedOn)",
  "function forget()",
  "struct Memory { bytes32 key; bytes32 file; uint48 savedAt; uint32 version; uint8 place; }",
  "function memoryOf(address owner) view returns (Memory)",
  "event MemorySaved(address indexed owner, uint32 version, uint8 place, bytes32 file)",
  "event MemoryForgotten(address indexed owner, uint32 version)",
  "error NewerCopyExists(uint32 version)",
  "error NoFile()",
  "error NothingSaved()",
]);
