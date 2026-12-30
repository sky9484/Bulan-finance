import { isAddress, parseAbi, type Address } from "viem";
import raw from "@/config/private.bscTestnet.json";
import { deployment, fundByKey, LOCAL_PRIVATE } from "./deployment";

/** The encrypted side: sealed USDT, sealed fund units, and the desks that add up sealed orders. Source: /confidential. */
export type PrivateFund = { units: Address; buy: Address; exit: Address };
/** The vault's private side: sealed shares, and one desk where people going in and out meet. Only their difference ever opens. */
export type PrivateVault = { shares: Address; desk: Address };
/** The second dollar, sealed by a contract of its own. The private side of its vault can come later. */
export type SealedUsdc = { money: Address } & Partial<PrivateVault>;
export type PrivateSide = {
  chainId: number; block: number; money: Address; /** Where each wallet keeps the sealed key to its assistant's memory. */ memory?: Address; funds: Record<string, PrivateFund>; vault?: PrivateVault;
  usdc?: SealedUsdc; /** The auditors' book: who may ask to read amounts, and what they asked. See lib/audit. */ book?: Address;
  /** Who somebody is, sealed, in a drawer for each answer. See lib/papers. */ papers?: Address; /** Savings that pay at full moon, and the book of who inherits them. They're made together. See lib/moon and lib/family. */ moon?: Address; family?: Address;
  /** The savings contract from before a correction. It still belongs to whoever saved there, so there's always a way out. */ earlier?: Address;
};

const ZERO = /^0x0+$/i;
const ok = (a: unknown): a is Address => typeof a === "string" && isAddress(a, { strict: false }) && !ZERO.test(a);
/** Anything half filled in counts as not there, so a page never calls an address that isn't a contract of ours. */
export function cleanSide(x: unknown): PrivateSide | null {
  const s = x as Partial<PrivateSide> | null;
  if (!s || !ok(s.money) || typeof s.chainId !== "number" || s.chainId !== deployment.chainId) return null;
  const funds: Record<string, PrivateFund> = {};
  for (const [k, f] of Object.entries(s.funds ?? {})) if (fundByKey(k) && ok(f?.units) && ok(f?.buy) && ok(f?.exit)) funds[k] = { units: f.units, buy: f.buy, exit: f.exit };
  const both = (v: Partial<PrivateVault> | undefined) => (ok(v?.shares) && ok(v.desk) ? { shares: v.shares, desk: v.desk } : null), vault = both(s.vault);
  return { chainId: s.chainId, block: Number(s.block) || 0, money: s.money, ...(ok(s.memory) ? { memory: s.memory } : {}), funds, ...(vault ? { vault } : {}), ...(ok(s.usdc?.money) ? { usdc: { money: s.usdc.money, ...both(s.usdc) } } : {}), ...(ok(s.book) ? { book: s.book } : {}), ...(ok(s.papers) ? { papers: s.papers } : {}), ...(ok(s.moon) && ok(s.family) ? { moon: s.moon, family: s.family } : {}), ...(ok(s.earlier) ? { earlier: s.earlier } : {}) };
}
/** The addresses in the code, the same for every visitor. Null until the contracts are on this network. */
export const PUBLISHED = cleanSide(LOCAL_PRIVATE ?? raw);
/** True once every visitor has private screens. Words like "Coming next" follow it by themselves. */
export const LIVE = PUBLISHED !== null;
/** The same for the vault, which came later. */
export const VAULT_LIVE = !!PUBLISHED?.vault;
/** One vault's private side, and the two sealed balances its desk moves money between. */
export type PrivateAt = PrivateVault & { id: "USDT" | "USDC"; name: string; from: "usdt" | "usdc"; to: "vault" | "usdc-vault" };
export const privateVaults = (s: PrivateSide | null | undefined): PrivateAt[] => [
  ...(s?.vault ? [{ id: "USDT", name: "Stablecoin Vault", from: "usdt", to: "vault", ...s.vault } as const] : []),
  ...(s?.usdc?.shares && s.usdc.desk ? [{ id: "USDC", name: "USDC Vault", from: "usdc", to: "usdc-vault", shares: s.usdc.shares, desk: s.usdc.desk } as const] : []),
];
/** Where a vault's private page is. The first vault needs no name in the link. */
export const privateLink = (id: string, out = false) => `/app/vault?${id === "USDT" ? "" : `v=${id}&`}private${out ? "&do=out" : ""}`;
let here: { vaults: Set<string>; usdc: boolean; book: boolean; papers: boolean; moon: boolean };
/** Our private desks. They pay nobody but the wallet that ordered, so asking one to pay somebody is always safe. */
const desks = new Set<string>();
/** The books that hold no coins, and the savings that pay at full moon. Everything they do is written in lib/plainly. */
const books = new Set<string>();
/** What works here: for everyone, or only on the computer that published it. */
export const noteSide = (s: PrivateSide | null) => {
  here = { vaults: new Set(privateVaults(s).map((v) => v.id)), usdc: !!s?.usdc, book: !!s?.book, papers: !!s?.papers, moon: !!s?.moon };
  for (const a of [...Object.values(s?.funds ?? {}).flatMap((f) => [f.buy, f.exit]), ...privateVaults(s).map((v) => v.desk)]) desks.add(a.toLowerCase());
  for (const a of [s?.book, s?.papers, s?.moon, s?.family, s?.earlier]) if (a) books.add(a.toLowerCase());
};
noteSide(PUBLISHED);
/** Whether a vault has a private side here. */
export const vaultSealed = (id = "USDT") => here.vaults.has(id);
export const usdcSealed = () => here.usdc;
/** Whether auditors can ask here yet. */
export const auditsOn = () => here.book;
export const isBook = (a: string) => books.has(a.toLowerCase());
/** Whether savings pay at full moon here yet, and whether papers can be kept sealed. */
export const moonOn = () => here.moon;
export const papersOn = () => here.papers;
export const isDesk = (a: string) => desks.has(a.toLowerCase());

/** Zama's access list. It decides who may open what. */
export const ACL: Address = deployment.chainId === 31337 ? "0x50157CFfD6bBFA2DECe204a89ec419c23ef5755D" : "0x9Adac873Ae2f737AF011f0778305Cff0B220ac36";
export const aclAbi = parseAbi([
  "function delegateForUserDecryption(address delegate, address contractAddress, uint64 expirationDate)",
  "function revokeDelegationForUserDecryption(address delegate, address contractAddress)",
  "function multicall(bytes[] data) returns (bytes[])",
  "function getUserDecryptionDelegationExpirationDate(address delegator, address delegate, address contractAddress) view returns (uint64)",
  "error ExpirationDateInThePast()",
  "error ExpirationDateAlreadySetToSameValue(address delegator, address delegate, address contractAddress, uint256 oldExpirationDate)",
  "error AlreadyDelegatedOrRevokedInSameBlock(address delegator, address delegate, address contractAddress, uint256 blockNumber)",
  "error NotDelegatedYet(address delegator, address delegate, address contractAddress)",
]);

/** Sealed amounts have six decimals. Plain test USDT and fund units have eighteen, and shares of the vault twenty-four. */
export const SEALED_DECIMALS = 6;
export const toPlain = (sealed: bigint, places = 18) => sealed * 10n ** BigInt(places - SEALED_DECIMALS);
export const toSealed = (plain: bigint, places = 18) => plain / 10n ** BigInt(places - SEALED_DECIMALS);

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
  "function giveBack(uint256 batchId, address account) returns (bytes32)",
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
/** The vault's desk takes orders both ways in one batch, so it says more about each batch than the others do. */
export const vaultDeskAbi = parseAbi([
  "function current() view returns (uint256)",
  "function window() view returns (uint48)",
  "function patience() view returns (uint48)",
  "function minOrders() view returns (uint16)",
  "function minOrder() view returns (uint64)",
  "function priceNow() view returns (uint64)",
  "struct Batch { uint48 firstOrderAt; uint48 closedAt; uint32 wallets; uint32 goingIn; uint32 goingOut; uint8 state; uint64 price; uint64 inPrice; uint64 outPrice; uint64 movedIn; uint64 movedOut; }",
  "function batch(uint256 id) view returns (Batch info, uint48 closesAt)",
  "function orderOf(uint256 id, address who) view returns (bool here, bytes32 money, bytes32 shares)",
  "function toOpen(uint256 id) view returns (bytes32 money, bytes32 shares)",
  "function takeBack()",
  "function close()",
  "function finish(uint256 id, uint64 movedIn, bytes moneyProof, uint64 movedOut, bytes sharesProof)",
  "function claim(uint256 id, address who)",
  "error TooFewOrders(uint256 id, uint32 wallets, uint16 needed)",
  "error StillOpen(uint256 id, uint48 closesAt)",
  "error LastBatchNotDone(uint256 id)",
  "error NotReady(uint256 id, uint8 state)",
  "error NothingHere(uint256 id, address who)",
  "error PriceMoved(uint256 id, uint64 closingPrice, uint64 priceNow)",
]);
/** A price at the vault's desk is sealed USDT for one sealed share, with twelve decimals. Both ways round down, as the contract does. */
export const PRICE_ONE = 10n ** 12n;
export const sharesAt = (usdt: bigint, price: bigint) => (price ? (usdt * PRICE_ONE) / price : 0n);
export const usdtAt = (shares: bigint, price: bigint) => (shares * price) / PRICE_ONE;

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

/** What a private order can use: what's sealed already, and plain coins we can seal on the way. `short` is how much of an amount still needs sealing. Nothing is known until the sealed balance is open. */
export function reach(h: { value?: bigint; plainBalance?: bigint; places: number }, amount: bigint | null | undefined) {
  const plain = h.plainBalance === undefined ? 0n : toSealed(h.plainBalance, h.places), sealed = h.value;
  return { sealed, plain, all: sealed === undefined ? undefined : sealed + plain, short: amount && sealed !== undefined && amount > sealed ? amount - sealed : 0n };
}
