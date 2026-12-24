import { type Address, createPublicClient, getAddress, type Hash, type Hex, hexToBigInt, hexToString, isAddressEqual, keccak256, numberToHex, parseTransaction, type PublicClient, recoverTransactionAddress, type TransactionSerializedLegacy } from "viem";
import { createConnector } from "wagmi";
import { DOOR_OPEN } from "./door";
import { freeFor, sendFree } from "./free";
import { isKnown, madeBy, type Plain, plainCall, plainTyped, type Typed } from "./plainly";
import { readText, signedBy } from "./signText";

/**
 * The wallet inside Bulan, opened with Google or an email.
 *
 * Privy makes the key and keeps it in its own locked window, so Bulan never sees it. This file is the only way to reach that
 * key, and it has one rule: nothing is signed until the person presses Approve in our window, for that exact request.
 * There's no setting that skips it, and the assistant has no way to press it.
 */
export const INAPP = "bulan.inapp";

/** One ordinary transfer or call, with nothing left for the signer to fill in. */
export type Exact = { chainId: number; nonce: number; gas: bigint; gasPrice: bigint; to?: Address; data: Hex; value: bigint };
/** What the wallet service gives us once someone is signed in. It signs whatever it's told and shows nothing, so only this file may call it. */
export type Signer = { address: Address; who: string; signTransaction(tx: Exact): Promise<Hex>; signTyped(d: Typed): Promise<Hex>; signText(text: string): Promise<Hex>; backUp(): Promise<void> };
export type Keys = { google(): Promise<void>; sendCode(email: string): Promise<void>; enterCode(code: string): Promise<void>; leave(): Promise<void> };
/** out: ready, nobody signed in. making: signed in, wallet on its way. broken: the wallet service didn't load. */
export type Door = { wanted: boolean; at: "shut" | "loading" | "out" | "making" | "in" | "broken"; keys: Keys | null; signer: Signer | null; error: string };

export const SHUT: Door = { wanted: false, at: "shut", keys: null, signer: null, error: "" };
let door: Door = SHUT;
const ears = new Set<() => void>();
export const hearDoor = (f: () => void) => { ears.add(f); return () => { ears.delete(f); }; };
export function setDoor(change: Partial<Door>) {
  if (Object.entries(change).every(([k, v]) => door[k as keyof Door] === v)) return;
  door = { ...door, ...change };
  ears.forEach((f) => f());
}
export const getDoor = () => door;
/** Starts loading the wallet service. It's big, so it only loads for people who use it. */
export const openDoor = () => { if (!door.wanted || door.at === "broken") setDoor({ wanted: true, at: "loading", error: "" }); };

/** Waits for something about the door to become true. `stop` can say why it never will. */
function until<T>(get: (d: Door) => T | null, ms: number, stop: (d: Door) => string | null = (d) => (d.at === "broken" ? d.error : null)): Promise<T> {
  return new Promise((yes, no) => {
    const look = () => {
      const got = get(door), why = got ? null : stop(door);
      if (got) { end(); yes(got); } else if (why) { end(); no(new Error(why)); }
    };
    const off = hearDoor(look), late = setTimeout(() => { end(); no(new Error("The wallet service is taking too long. Check your connection and try again.")); }, ms);
    const end = () => { off(); clearTimeout(late); };
    look();
  });
}
export const getKeys = () => { openDoor(); return until((d) => d.keys, 25_000); };

/** Remembers, on this device, that this wallet was the one in use. It holds no email and no address. */
const SLOT = "bulan.door";
export const wasInside = () => { try { return localStorage.getItem(SLOT) === "1"; } catch { return false; } };
const remember = (on: boolean) => { try { if (on) localStorage.setItem(SLOT, "1"); else localStorage.removeItem(SLOT); } catch { /* private window: they sign in again next time */ } };

/* ---------- the question ---------- */
export type Ask = Plain & { kind: "send" | "read" | "say"; from: Address; /** The whole message, when that's what gets signed. */ text?: string; fee?: { most: bigint } | { paidBy: string } };
let asking: Ask | null = null, reply: ((yes: boolean) => void) | null = null;
const askEars = new Set<() => void>();
export const hearAsk = (f: () => void) => { askEars.add(f); return () => { askEars.delete(f); }; };
export const getAsk = () => asking;
export const isAsking = () => asking !== null;
const refuse = (code: number, why: string) => Object.assign(new Error(why), { code });
export function answerAsk(yes: boolean) {
  const r = reply;
  asking = null; reply = null;
  askEars.forEach((f) => f());
  r?.(yes);
}
async function approve(a: Ask): Promise<void> {
  if (asking) throw refuse(-32002, "Another request is waiting for your answer.");
  const yes = await new Promise<boolean>((r) => { asking = a; reply = r; askEars.forEach((f) => f()); });
  if (!yes) throw refuse(4001, "User rejected the request.");
}

/* ---------- the wallet itself ---------- */
type Raw = { from?: Address; to?: Address | null; data?: Hex; input?: Hex; value?: Hex; gas?: Hex; chainId?: Hex | number };
type Request = { method: string; params?: unknown };
const READS = new Set(["eth_call", "eth_estimateGas", "eth_getBalance", "eth_getCode", "eth_getTransactionCount", "eth_getTransactionReceipt", "eth_getTransactionByHash", "eth_getBlockByNumber", "eth_getBlockByHash", "eth_getLogs", "eth_blockNumber", "eth_gasPrice", "eth_feeHistory", "eth_maxPriorityFeePerGas"]);
const same = (a?: string | null, b?: string | null) => (a ?? "").toLowerCase() === (b ?? "").toLowerCase();

async function send(client: PublicClient, raw: Raw): Promise<Hash> {
  const s = await until((d) => d.signer, 20_000), chainId = client.chain!.id;
  if (raw.from && !isAddressEqual(raw.from, s.address)) throw refuse(4100, "That isn’t the wallet you’re signed in with.");
  if (raw.chainId !== undefined && Number(raw.chainId) !== chainId) throw refuse(4901, "This wallet only works on BNB testnet.");
  const from = s.address, to = raw.to ? getAddress(raw.to) : undefined, data = raw.data ?? raw.input ?? "0x", value = raw.value ? hexToBigInt(raw.value) : 0n;
  const [need, price, has] = await Promise.all([raw.gas ? hexToBigInt(raw.gas) : client.estimateGas({ account: from, to, data, value }).then((g) => (g * 125n) / 100n), client.getGasPrice(), client.getBalance({ address: from })]);
  const most = need * price, mine = to && !isKnown(to) ? madeBy(from, await client.getTransactionCount({ address: from })) : undefined;
  let paidBy = await freeFor({ from, to, data, value, gas: need }), place: number | undefined;
  for (;;) {
    if (!paidBy && has < value + most) throw new Error("insufficient funds for gas * price + value");
    await approve({ kind: "send", from, ...plainCall({ from, to, data, value }, mine), fee: paidBy ? { paidBy } : { most } });
    // Counted after the yes, because another tab may have sent something while the window was open.
    const tx: Exact = { chainId, nonce: place ?? await client.getTransactionCount({ address: from, blockTag: "pending" }), gas: need, gasPrice: paidBy ? 0n : price, to, data, value };
    const signed = await s.signTransaction(tx), b = parseTransaction(signed as TransactionSerializedLegacy);
    // What comes back must be the very thing that was approved, signed by this wallet. Anything else is thrown away.
    // The kind matters too: a newer kind keeps its fee in another field, where it would look like no fee.
    const exact = b.type === "legacy" && b.chainId === tx.chainId && (b.nonce ?? 0) === tx.nonce && b.gas === tx.gas && (b.gasPrice ?? 0n) === tx.gasPrice && (b.value ?? 0n) === value && same(b.to, to) && same(b.data ?? "0x", data);
    if (!exact || !isAddressEqual(await recoverTransactionAddress({ serializedTransaction: signed as TransactionSerializedLegacy }), from)) throw new Error("The wallet signed something other than what you approved, so nothing was sent.");
    if (!paidBy) return client.sendRawTransaction({ serializedTransaction: signed });
    try { return await sendFree(signed); } catch {
      // It may have gone out although the answer got lost. Then it's done, and asking again would pay twice.
      const hash = keccak256(signed);
      if (await client.getTransaction({ hash }).then(() => true, () => false)) return hash;
      // Otherwise the payer changed its mind. Ask again, with the fee shown. It keeps its place in line, so only one of the two can ever count.
      paidBy = null; place = tx.nonce;
    }
  }
}

/** The text inside a signing request, or null when it isn't text at all. */
const readable = (x: unknown): string | null => { try { return typeof x === "string" && /^0x([0-9a-f]{2})*$/i.test(x) ? hexToString(x as Hex) : null; } catch { return null; } };

function wallet(client: PublicClient) {
  const request = async ({ method, params }: Request): Promise<unknown> => {
    const p = (params ?? []) as unknown[];
    switch (method) {
      case "eth_chainId": return numberToHex(client.chain!.id);
      case "eth_accounts": case "eth_requestAccounts": return door.signer ? [door.signer.address] : [];
      case "eth_sendTransaction": return send(client, p[0] as Raw);
      case "eth_signTypedData_v4": {
        const s = await until((d) => d.signer, 20_000), d = (typeof p[1] === "string" ? JSON.parse(p[1]) : p[1]) as Typed;
        if (!same(p[0] as string, s.address)) throw refuse(4100, "That isn’t the wallet you’re signed in with.");
        const words = plainTyped(d);
        if (!words) throw refuse(4200, "This wallet doesn’t sign messages that Bulan can’t explain.");
        await approve({ kind: "read", from: s.address, ...words });
        return s.signTyped(d);
      }
      case "personal_sign": {
        // Only Bulan's own messages. A free text could hide anything, so nothing else is ever signed.
        const s = await until((d) => d.signer, 20_000), text = readable(p[0]), ours = text === null ? null : readText(text);
        if (!same(p[1] as string, s.address)) throw refuse(4100, "That isn’t the wallet you’re signed in with.");
        if (!ours || !same(ours.wallet, s.address)) throw refuse(4200, "This wallet doesn’t sign messages that Bulan can’t explain.");
        await approve({ kind: "say", from: s.address, action: ours.title, place: "A message to Bulan. Nothing moves.", lines: [], text: ours.lines.join("\n") });
        const signature = await s.signText(text!);
        if (!(await signedBy(s.address, text!, signature))) throw new Error("The wallet signed something other than what you approved, so we threw it away.");
        return signature;
      }
    }
    if (READS.has(method)) return client.request({ method, params: p } as Parameters<typeof client.request>[0]);
    throw refuse(4200, `This wallet doesn’t support ${method}.`);
  };
  return { request, on() { return this; }, removeListener() { return this; } };
}

/** How the rest of the app sees it: one more wallet, next to MetaMask. */
export const inApp = () => createConnector<ReturnType<typeof wallet>>((config) => {
  const chain = config.chains[0], client = createPublicClient({ chain, transport: config.transports![chain.id] }) as PublicClient, provider = wallet(client);
  return {
    id: INAPP,
    name: "Bulan wallet",
    type: "inapp",
    async setup() {
      // If the sign-in runs out, or someone signs out in another tab, the app follows.
      let was = false;
      hearDoor(() => { if (was && !door.signer && door.at === "out") { remember(false); config.emitter.emit("disconnect"); } was = !!door.signer; });
    },
    async connect({ isReconnecting, withCapabilities }: { isReconnecting?: boolean; withCapabilities?: boolean } = {}) {
      openDoor();
      const s = await until((d) => d.signer, isReconnecting ? 20_000 : 60_000, (d) => (d.at === "broken" ? d.error : d.at === "out" ? d.error || "Nobody is signed in." : null)).catch((e) => { if (door.at === "out") remember(false); throw e; });
      remember(true);
      return { accounts: (withCapabilities ? [{ address: s.address, capabilities: {} }] : [s.address]) as never, chainId: chain.id };
    },
    async disconnect() {
      remember(false);
      if (asking) answerAsk(false);
      await door.keys?.leave();
    },
    getAccounts: async () => (door.signer ? [door.signer.address] : []),
    getChainId: async () => chain.id,
    getProvider: async () => provider,
    // The front page doesn't need a wallet, so it never loads one. The app picks it up again when you go in.
    isAuthorized: async () => DOOR_OPEN && wasInside() && location.pathname.startsWith("/app"),
    async switchChain({ chainId }: { chainId: number }) {
      if (chainId !== chain.id) throw refuse(4902, "This wallet only works on BNB testnet.");
      return chain;
    },
    onAccountsChanged() {},
    onChainChanged() {},
    onDisconnect() { config.emitter.emit("disconnect"); },
  };
});
