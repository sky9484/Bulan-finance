import { parseAbi, type Address, type Hex, type PublicClient, type WalletClient } from "viem";
import { ACL } from "./sealed";

/**
 * Zama's encryption, loaded only when a private screen needs it. Three jobs:
 *   seal     encrypt an amount in this browser, for one contract and one wallet
 *   open     decrypt what this wallet may read, after it signs a permission. No gas, and it isn't a transaction
 *   total    read a value the contract has made public, with the proof the contract asks for
 */
type Item = { handle: Hex; contract: Address };
export type Clear = bigint | boolean;
type Sdk = import("@zama-fhe/sdk").ZamaSDK;

let made: { key: string; sdk: Promise<Sdk> } | null = null;
async function build(wallet: WalletClient, reads: PublicClient): Promise<Sdk> {
  const [{ ZamaSDK, cleartext }, { createConfig }, chains, { web }] = await Promise.all([import("@zama-fhe/sdk"), import("@zama-fhe/sdk/viem"), import("@zama-fhe/sdk/chains"), import("@zama-fhe/sdk/web")]);
  const common = { publicClient: reads, walletClient: wallet, telemetry: false } as const;
  // Chain 31337 is a throwaway chain for our tests, where Zama's kit only pretends to encrypt. Ask that chain who checks its permissions.
  if (reads.chain?.id === chains.hardhat.id) {
    const h = chains.hardhat, abi = parseAbi(["function eip712Domain() view returns (bytes1, string, string, uint256, address, bytes32, uint256[])"]);
    const [kms, input] = await Promise.all([h.kmsContractAddress, h.inputVerifierContractAddress].map((address) => reads.readContract({ address: address as Address, abi, functionName: "eip712Domain" })));
    const here = { ...h, gatewayChainId: Number(kms[3]), verifyingContractAddressDecryption: kms[4], verifyingContractAddressInputVerification: input[4] };
    return new ZamaSDK(createConfig({ ...common, chains: [here], relayers: { [h.id]: cleartext() } }));
  }
  const { awake } = await import("./wagmi");
  return new ZamaSDK(createConfig({ ...common, chains: [{ ...chains.bscTestnet, network: await awake() }], relayers: { [chains.bscTestnet.id]: web() } }));
}
function sdkFor(wallet: WalletClient, reads: PublicClient): Promise<Sdk> {
  const key = `${wallet.account?.address}:${reads.chain?.id}`;
  if (made?.key !== key) {
    const sdk = build(wallet, reads);
    made = { key, sdk };
    sdk.catch(() => { if (made?.sdk === sdk) made = null; });
  }
  return made.sdk;
}
/** The kit keeps the server it started with. After a failure it starts again, so the next try can use another one. */
const anew = (e: unknown): never => { made = null; throw e; };

/** Amounts are 64 bits. The key to the assistant's private copy is 256. */
export async function seal(wallet: WalletClient, reads: PublicClient, contract: Address, value: bigint, type: "euint64" | "euint256" = "euint64"): Promise<readonly [Hex, Hex]> {
  if (!wallet.account) throw new Error("Sign in first.");
  const sdk = await sdkFor(wallet, reads);
  const { encryptedValues, inputProof } = await sdk.encrypt({ values: [{ value, type }], contractAddress: contract, userAddress: wallet.account.address }).catch(anew);
  return [encryptedValues[0] as Hex, inputProof];
}

/** Several values of different kinds under one proof, such as the answers on a form. */
export async function sealAll(wallet: WalletClient, reads: PublicClient, contract: Address, values: readonly { value: bigint; type: "euint16" | "euint32" | "euint64" | "euint256" }[]): Promise<readonly [Hex[], Hex]> {
  if (!wallet.account) throw new Error("Sign in first.");
  const sdk = await sdkFor(wallet, reads);
  const { encryptedValues, inputProof } = await sdk.encrypt({ values: values.map((v) => ({ ...v })), contractAddress: contract, userAddress: wallet.account.address }).catch(anew);
  return [encryptedValues as Hex[], inputProof];
}

/** The most contracts one signature can cover. It's Zama's rule. */
export const COVERS = 10;
/** What one signature should cover: what has to open now, then whatever is most likely to be next. */
export const covering = (need: readonly Address[], all: readonly Address[]) => [...need, ...all].filter((a, i, x) => x.findIndex((b) => b.toLowerCase() === a.toLowerCase()) === i).slice(0, Math.max(COVERS, need.length));
/**
 * `all` is every contract we may read later, so one signature lasts for the app, for 30 days. It asks for a new one only when something
 * it has to open now isn't covered yet. With `quiet` it never asks, and gives back null instead.
 */
export async function open(wallet: WalletClient, reads: PublicClient, items: Item[], all: Address[], { from, quiet = false }: { from?: Address; quiet?: boolean } = {}): Promise<Record<Hex, Clear> | null> {
  const sdk = await sdkFor(wallet, reads);
  const ask = items.map((i) => ({ encryptedValue: i.handle, contractAddress: i.contract }));
  if (from) return (await sdk.decryption.delegatedDecryptValues(ask, from)) as Record<Hex, Clear>;
  const need = [...new Set(items.map((i) => i.contract))];
  if (!(await sdk.permits.hasPermit(need))) {
    if (quiet) return null;
    await sdk.permits.grantPermit(covering(need, all));
  }
  return (await sdk.decryption.decryptValues(ask).catch(anew)) as Record<Hex, Clear>;
}

/** Zama needs a moment to see a new block, so a fresh total may take a few tries. A kit that failed twice is started again: it can remember the "not yet" it got first. */
export async function total(wallet: WalletClient, reads: PublicClient, handle: Hex): Promise<{ value: bigint; proof: Hex }> {
  for (let left = 12; ; left--) {
    try {
      const r = await (await sdkFor(wallet, reads)).decryption.decryptPublicValues([handle]);
      return { value: r.clearValues[handle] as bigint, proof: r.decryptionProof };
    } catch (e) {
      if (left <= 0) throw e;
      if (left % 2) made = null;
      await new Promise((r) => setTimeout(r, left > 10 ? 2_000 : 5_000));
    }
  }
}

/** Load the kit before anybody presses a button. */
export const warm = async (wallet: WalletClient, reads: PublicClient) => { await sdkFor(wallet, reads); };

/** For anybody: the number when a contract has made it public, and null when Zama's access list says it's still sealed. */
export async function peek(wallet: WalletClient, reads: PublicClient, handle: Hex): Promise<bigint | null> {
  const open = await reads.readContract({ address: ACL, abi: parseAbi(["function isAllowedForDecryption(bytes32 handle) view returns (bool)"]), functionName: "isAllowedForDecryption", args: [handle] });
  if (!open) return null;
  return (await (await sdkFor(wallet, reads)).decryption.decryptPublicValues([handle]).catch(anew)).clearValues[handle] as bigint;
}

/** Throw away the reading permission kept in this browser. */
export async function forget(wallet: WalletClient, reads: PublicClient) {
  await (await sdkFor(wallet, reads)).permits.clear();
}

/**
 * The same when you sign out, for every wallet that used this browser, and without loading Zama's kit for it. The kit keeps its permissions
 * in the browser's own database under this name. If it can't be reached there's nothing we can clear, and signing out goes on.
 */
export async function forgetAll(): Promise<void> {
  made = null;
  try {
    const name = "CredentialStore", all = await indexedDB.databases?.();
    if (all && !all.some((d) => d.name === name)) return;
    const db = await new Promise<IDBDatabase>((yes, no) => { const r = indexedDB.open(name); r.onsuccess = () => yes(r.result); r.onerror = r.onblocked = () => no(r.error); });
    const stores = [...db.objectStoreNames];
    if (stores.length) await new Promise<void>((yes, no) => { const t = db.transaction(stores, "readwrite"); t.oncomplete = () => yes(); t.onerror = t.onabort = () => no(t.error); for (const s of stores) t.objectStore(s).clear(); });
    db.close();
  } catch { /* no database here, or a private window */ }
}

const WORDS: Record<string, string> = {
  SIGNING_REJECTED: "You declined it. Nothing was opened or sent.",
  ENCRYPTION_FAILED: "Your browser couldn’t seal the amount. Reload the page and try again.",
  ENCRYPT_OFFLOAD_UNAVAILABLE: "Your browser couldn’t seal the amount. Reload the page and try again.",
  RELAYER_REQUEST_FAILED: "Zama’s test service isn’t answering right now. Nothing is lost. Try again in a minute.",
  DECRYPTION_FAILED: "Zama couldn’t open this yet. New amounts can take a minute. Try again.",
  NO_CIPHERTEXT: "Zama hasn’t seen this amount yet. It can take a minute after a transaction. Try again.",
  NOT_ENTITLED: "This wallet isn’t allowed to open that.",
  DELEGATION_NOT_FOUND: "That person hasn’t given this wallet access.",
  DELEGATION_EXPIRED: "That access has ended. Ask them to give it again.",
  DELEGATION_NOT_PROPAGATED: "The access is new, and Zama needs a minute to see it. Try again soon.",
  RPC_RATE_LIMITED: "BNB Chain’s public server is busy. Try again in a minute.",
  WALLET_ACCOUNT_CHANGED: "Your wallet switched to another account. Try again.",
};
/** A plain sentence for errors that come from Zama's kit, or null when it isn't one. */
export function zamaMessage(e: unknown): string | null {
  for (let x = e as { code?: unknown; cause?: unknown } | null | undefined, i = 0; x && typeof x === "object" && i < 6; x = x.cause as typeof x, i++) if (typeof x.code === "string" && WORDS[x.code]) return WORDS[x.code];
  return null;
}
