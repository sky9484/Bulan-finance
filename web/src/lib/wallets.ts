/**
 * The wallets people can bring. Each one is found by the name it announces itself with (EIP-6963), never through window.ethereum,
 * so a wallet that only pretends to be another isn't offered. To let another one in, add a line.
 *
 * `testnet`: can it send on BNB's test network? Phantom added BNB Chain in October 2026, but BNB's test network isn't among the ones
 * it can use (docs.phantom.com, read 25 Dec 2026). So while Bulan runs on testnet, someone with Phantom can sign in, look around and
 * link their wallets. On mainnet it does everything MetaMask does.
 */
export const WALLETS = [
  { id: "io.metamask", name: "MetaMask", get: "https://metamask.io/download/", testnet: true },
  { id: "app.phantom", name: "Phantom", get: "https://phantom.com/download", testnet: false },
] as const;
export type WalletInfo = (typeof WALLETS)[number];
export const walletById = (id: string | undefined): WalletInfo | undefined => WALLETS.find((w) => w.id === id);
/** On a phone a wallet lives in its own app, with a browser inside. These links open a page there (docs.metamask.io and docs.phantom.com, 25 Dec 2026). */
const IN_APP: Record<WalletInfo["id"], (u: URL) => string> = {
  "io.metamask": (u) => `https://link.metamask.io/dapp/${u.host}${u.pathname}${u.search}`,
  "app.phantom": (u) => `https://phantom.com/ul/browse/${encodeURIComponent(u.href)}?ref=${encodeURIComponent(u.origin)}`,
};
/** This page, opened inside the wallet's own app. Nothing for localhost, which only this computer can open. */
export function inItsApp(w: WalletInfo, page: string): string | null {
  const u = new URL(page);
  u.hash = "";
  return u.protocol === "https:" ? IN_APP[w.id](u) : null;
}
/** BNB Chain itself, where every wallet on the list works. */
const MAINNET = 56;
export const canSendWith = (id: string | undefined, chainId: number) => chainId === MAINNET || (walletById(id)?.testnet ?? true);
export const cantSend = (name: string) => `${name} works on BNB, but not on its test network yet, so it can’t send this. Use MetaMask to try it with test coins.`;
