"use client";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { zeroAddress, zeroHash, type Address, type Hex, type PublicClient } from "viem";
import { useAccount, usePublicClient, useReadContracts, useWalletClient } from "wagmi";
import { erc20Abi, SHARE_DECIMALS } from "./abi";
import { deployment, fundByKey } from "./deployment";
import { useWho } from "./look";
import { usePrivate } from "./private";
import { sealedAbi, type PrivateSide } from "./sealed";
import { CHAIN } from "./wagmi";
import { forget, open as openWith, seal as sealWith, total as totalWith, zamaMessage, type Clear } from "./zama";

/** Everything opened since this page loaded. It lives in memory only and is wiped when the wallet changes. */
let opened: Record<Hex, Clear> = {}, owner = "", unlocked = false;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((f) => f());
const NONE: Record<Hex, Clear> = {};
export const useOpened = () => useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => opened, () => NONE);
export function hideAll() { opened = {}; unlocked = false; tell(); }

export type Book = { id: string; name: string; unit: string; token: Address; plain: Address; /** The plain coin's decimals. A sealed one always has six. */ places: number };
/** The kinds of sealed money: USDT, shares of the vault, and the units of each fund that has a private desk. */
export const booksOf = (side: PrivateSide | null): Book[] => !side ? [] : [
  { id: "usdt", name: "Sealed USDT", unit: "USDT", token: side.money, plain: deployment.stable, places: 18 },
  ...(side.vault ? [{ id: "vault", name: "Sealed Stablecoin Vault", unit: "shares", token: side.vault.shares, plain: deployment.vault, places: SHARE_DECIMALS }] : []),
  ...Object.entries(side.funds).map(([k, f]) => ({ id: k, name: `Sealed ${fundByKey(k)!.name}`, unit: "units", token: f.units, plain: fundByKey(k)!.share, places: 18 })),
];

export function useZama() {
  const { address } = useAccount(), side = usePrivate();
  const { data: wallet } = useWalletClient({ chainId: CHAIN.id }), reads = usePublicClient({ chainId: CHAIN.id }) as PublicClient | undefined;
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  useEffect(() => { if ((address ?? "") !== owner) { owner = address ?? ""; hideAll(); } }, [address]);
  const all = useMemo(() => (side ? [side.money, ...(side.vault ? [side.vault.shares, side.vault.desk] : []), ...Object.values(side.funds).flatMap((f) => [f.units, f.buy, f.exit])] : []), [side]);
  const need = useCallback(() => { if (!wallet || !reads) throw new Error("Your wallet isn’t ready yet. Try again in a moment."); return [wallet, reads] as const; }, [wallet, reads]);

  const open = useCallback(async (items: { handle?: Hex; contract: Address }[], from?: Address) => {
    const todo = items.filter((i): i is { handle: Hex; contract: Address } => !!i.handle && i.handle !== zeroHash && opened[i.handle] === undefined);
    if (!todo.length) return true;
    setBusy(true); setError(null);
    try {
      const got = await openWith(...need(), todo, all, from);
      opened = { ...opened, ...got };
      if (!from) unlocked = true;
      tell();
      return true;
    } catch (e) {
      setError(zamaMessage(e) ?? (e instanceof Error ? e.message.split("\n")[0] : "Couldn’t open it."));
      return false;
    } finally { setBusy(false); }
  }, [all, need]);
  const seal = useCallback(async (contract: Address, value: bigint) => sealWith(...need(), contract, value), [need]);
  const total = useCallback(async (handle: Hex) => totalWith(...need(), handle), [need]);
  // The assistant's private copy has its own permission. One covers ten contracts at most, and Zama's kit asks for a second when there are more.
  const book = side?.memory;
  const openKey = useCallback(async (handle: Hex) => (await openWith(...need(), [{ handle, contract: book! }], [book!]))[handle] as bigint, [book, need]);
  const sealKey = useCallback(async (key: bigint) => sealWith(...need(), book!, key, "euint256"), [book, need]);
  /** Cover everything again and throw away the reading permission. The next look needs a new signature. */
  const shut = useCallback(async () => { hideAll(); await forget(...need()); }, [need]);
  return { open, seal, total, openKey, sealKey, shut, busy, error, ready: !!wallet && !!reads };
}

/** Your own orders at a desk. The signature that opened your balance covers them too, so they open by themselves, once each. */
export function useMine(desk: Address | undefined, handles: (Hex | undefined)[]) {
  const seen = useOpened(), { open, busy } = useZama(), tried = useRef(new Set<Hex>());
  const todo = handles.filter((h): h is Hex => !!h && h !== zeroHash && seen[h] === undefined), key = todo.join();
  useEffect(() => {
    if (!unlocked) { tried.current.clear(); return; }
    const fresh = todo.filter((h) => !tried.current.has(h));
    if (!desk || busy || !fresh.length) return;
    fresh.forEach((h) => tried.current.add(h));
    void open(fresh.map((handle) => ({ handle, contract: desk })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [desk, key, seen, busy]);
}

export type Held = Book & { handle?: Hex; plainBalance?: bigint; allowance?: bigint; /** Undefined until you open it. Zero when nothing was ever sealed. */ value?: bigint };
/** What you hold, sealed and plain. Once you've opened something, newer balances open by themselves. */
export function useSealed() {
  const who = useWho(), side = usePrivate(), me = who ?? zeroAddress, books = useMemo(() => booksOf(side), [side]), seen = useOpened(), zama = useZama();
  const q = useReadContracts({
    contracts: books.flatMap((b) => [
      { address: b.token, abi: sealedAbi, functionName: "confidentialBalanceOf", args: [me] } as const,
      { address: b.plain, abi: erc20Abi, functionName: "balanceOf", args: [me] } as const,
      { address: b.plain, abi: erc20Abi, functionName: "allowance", args: [me, b.token] } as const,
    ]),
    query: { enabled: !!who && books.length > 0, refetchInterval: 15_000 },
  });
  const held: Held[] = books.map((b, i) => {
    const handle = q.data?.[i * 3]?.result as Hex | undefined;
    return { ...b, handle, plainBalance: q.data?.[i * 3 + 1]?.result as bigint | undefined, allowance: q.data?.[i * 3 + 2]?.result as bigint | undefined, value: !handle ? undefined : handle === zeroHash ? 0n : (seen[handle] as bigint | undefined) };
  });
  const locked = held.filter((h) => h.handle && h.value === undefined), key = locked.map((h) => h.handle).join();
  const { open, busy, error } = zama;
  useEffect(() => { if (key && unlocked && !busy && !error) void open(locked.map((h) => ({ handle: h.handle, contract: h.token }))); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [key]);
  return { side, held, locked: locked.length, openAll: () => open(held.map((h) => ({ handle: h.handle, contract: h.token }))), refetch: q.refetch, isError: q.isError, loading: q.isLoading, zama };
}
