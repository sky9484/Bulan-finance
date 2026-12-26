"use client";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { zeroAddress, zeroHash, type Address, type Hex, type PublicClient } from "viem";
import { useAccount, usePublicClient, useReadContracts, useWalletClient } from "wagmi";
import { erc20Abi, SHARE_DECIMALS } from "./abi";
import { deployment, fundByKey } from "./deployment";
import { useWho } from "./look";
import { usePrivate } from "./private";
import { privateVaults, sealedAbi, type PrivateSide } from "./sealed";
import { PUBLISHED_VAULTS, sharePlaces, vaultBy } from "./vaults";
import { VENUS, VENUS_DECIMALS } from "./venus";
import { CHAIN } from "./wagmi";
import { forget, open as openWith, seal as sealWith, sealAll as sealAllWith, total as totalWith, zamaMessage, type Clear } from "./zama";

/** Everything opened since this page loaded. It lives in memory only and is wiped when the wallet changes. */
let opened: Record<Hex, Clear> = {}, owner = "", unlocked = false;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((f) => f());
const NONE: Record<Hex, Clear> = {};
export const useOpened = () => useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => opened, () => NONE);
export function hideAll() { opened = {}; unlocked = false; tell(); }

export type Book = { id: string; name: string; unit: string; /** The dollar its worth is counted in. */ dollar: "USDT" | "USDC"; token: Address; plain: Address; /** The plain coin's decimals. A sealed one always has six. */ places: number };
/** The kinds of sealed money: two dollars, shares of the vaults that have a private desk, and the units of each fund that has one. */
export function booksOf(side: PrivateSide | null): Book[] {
  if (!side) return [];
  const books: Book[] = [{ id: "usdt", name: "Sealed USDT", unit: "USDT", dollar: "USDT", token: side.money, plain: deployment.stable, places: 18 }];
  if (side.usdc) books.push({ id: "usdc", name: "Sealed USDC", unit: "USDC", dollar: "USDC", token: side.usdc.money, plain: VENUS.USDC.underlying, places: VENUS_DECIMALS });
  if (side.vault) books.push({ id: "vault", name: "Sealed Stablecoin Vault", unit: "shares", dollar: "USDT", token: side.vault.shares, plain: deployment.vault, places: SHARE_DECIMALS });
  if (side.usdc?.shares && PUBLISHED_VAULTS.USDC) books.push({ id: "usdc-vault", name: "Sealed USDC Vault", unit: "shares", dollar: "USDC", token: side.usdc.shares, plain: PUBLISHED_VAULTS.USDC, places: sharePlaces(vaultBy("USDC")!) });
  for (const [k, f] of Object.entries(side.funds)) books.push({ id: k, name: `Sealed ${fundByKey(k)!.name}`, unit: "units", dollar: "USDT", token: f.units, plain: fundByKey(k)!.share, places: 18 });
  return books;
}

/** Everything a wallet may read here, balances first. One signature covers ten contracts, so the desk on screen goes before the others. */
export const readable = (side: PrivateSide | null, first: readonly Address[] = []): Address[] => [...new Set([...first, ...booksOf(side).map((b) => b.token), ...(side?.moon ? [side.moon] : []), ...privateVaults(side).map((v) => v.desk), ...Object.values(side?.funds ?? {}).flatMap((f) => [f.buy, f.exit])])];

export function useZama(first?: Address) {
  const { address } = useAccount(), side = usePrivate();
  const { data: wallet } = useWalletClient({ chainId: CHAIN.id }), reads = usePublicClient({ chainId: CHAIN.id }) as PublicClient | undefined;
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  useEffect(() => { if ((address ?? "") !== owner) { owner = address ?? ""; hideAll(); } }, [address]);
  const all = useMemo(() => readable(side, first ? [first] : []), [side, first]);
  const need = useCallback(() => { if (!wallet || !reads) throw new Error("Your wallet isn’t ready yet. Try again in a moment."); return [wallet, reads] as const; }, [wallet, reads]);

  /** `quiet` is for amounts that open by themselves. It never asks for a signature nobody was expecting. */
  const open = useCallback(async (items: { handle?: Hex; contract: Address }[], { from, quiet = false }: { from?: Address; quiet?: boolean } = {}) => {
    const todo = items.filter((i): i is { handle: Hex; contract: Address } => !!i.handle && i.handle !== zeroHash && opened[i.handle] === undefined);
    if (!todo.length) return true;
    setBusy(true); setError(null);
    try {
      const got = await openWith(...need(), todo, all, { from, quiet });
      if (!got) return false;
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
  const sealAll = useCallback(async (contract: Address, values: Parameters<typeof sealAllWith>[3]) => sealAllWith(...need(), contract, values), [need]);
  const total = useCallback(async (handle: Hex) => totalWith(...need(), handle), [need]);
  // The assistant's private copy has its own permission, so opening it never opens an amount.
  const book = side?.memory;
  const openKey = useCallback(async (handle: Hex) => (await openWith(...need(), [{ handle, contract: book! }], [book!]))![handle] as bigint, [book, need]);
  const sealKey = useCallback(async (key: bigint) => sealWith(...need(), book!, key, "euint256"), [book, need]);
  /** Cover everything again and throw away the reading permission. The next look needs a new signature. */
  const shut = useCallback(async () => { hideAll(); await forget(...need()); }, [need]);
  return { open, seal, sealAll, total, openKey, sealKey, shut, busy, error, ready: !!wallet && !!reads };
}

/**
 * Your own orders at a desk. When the signature that opened your balance covers this desk too, they open by themselves, once each.
 * When it doesn't, `shut` is true and `show` asks for one.
 */
export function useMine(desk: Address | undefined, handles: (Hex | undefined)[]): { shut: boolean; show: () => void } {
  const seen = useOpened(), { open, busy } = useZama(desk), tried = useRef(new Set<Hex>()), [shut, setShut] = useState(false);
  const todo = handles.filter((h): h is Hex => !!h && h !== zeroHash && seen[h] === undefined), key = todo.join();
  useEffect(() => {
    if (!unlocked) { tried.current.clear(); return; }
    const fresh = todo.filter((h) => !tried.current.has(h));
    if (!desk || busy || !fresh.length) return;
    fresh.forEach((h) => tried.current.add(h));
    void open(fresh.map((handle) => ({ handle, contract: desk })), { quiet: true }).then((ok) => setShut(!ok));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [desk, key, seen, busy]);
  return { shut: shut && todo.length > 0, show: () => { if (desk) void open(todo.map((handle) => ({ handle, contract: desk }))).then((ok) => setShut(!ok)); } };
}

export type Held = Book & { handle?: Hex; plainBalance?: bigint; allowance?: bigint; /** Undefined until you open it. Zero when nothing was ever sealed. */ value?: bigint };
/** What you hold, sealed and plain. Once you've opened something, newer balances open by themselves. `first` is a desk on this page, so one signature covers it too. */
export function useSealed(first?: Address) {
  const who = useWho(), side = usePrivate(), me = who ?? zeroAddress, books = useMemo(() => booksOf(side), [side]), seen = useOpened(), zama = useZama(first);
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
  useEffect(() => { if (key && unlocked && !busy && !error) void open(locked.map((h) => ({ handle: h.handle, contract: h.token })), { quiet: true }); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [key]);
  return { side, held, locked: locked.length, openAll: () => open(held.map((h) => ({ handle: h.handle, contract: h.token }))), refetch: q.refetch, isError: q.isError, loading: q.isLoading, zama };
}
