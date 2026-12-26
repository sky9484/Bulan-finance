import { http, fallback, createConfig, cookieStorage, createStorage } from "wagmi";
import { bscTestnet, hardhat } from "wagmi/chains";
import { inApp } from "./inapp";

/**
 * Two ways in: a wallet of your own (lib/wallets.ts), and the wallet inside Bulan that Google or an email opens (lib/inapp.ts).
 * EIP-6963 discovery finds every injected wallet; the UI offers only the ones on our list, by the name they announce.
 */

/**
 * Public servers for BNB testnet, from four different companies, so one that's down never stops the app. All of them let a
 * browser ask, and each answered eight questions at once on 26 Dec 2026. drpc is last because its free plan sometimes gives up.
 */
export const BSC_TESTNET_RPCS = [
  process.env.NEXT_PUBLIC_BSC_TESTNET_RPC,
  "https://bsc-testnet-rpc.publicnode.com",
  "https://bsc-testnet.bnbchain.org",
  "https://97.rpc.thirdweb.com",
  "https://data-seed-prebsc-2-s1.bnbchain.org:8545",
  "https://bsc-testnet.drpc.org",
].filter((u): u is string => !!u);
/** Asks the next server as soon as one fails. A server that hangs gets six seconds, and then the whole list is tried once more. */
/** The first server that answers right now, for a tool that only takes one address. */
export async function awake(urls: readonly string[] = BSC_TESTNET_RPCS): Promise<string> {
  const ask = async (url: string) => {
    const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: '{"jsonrpc":"2.0","id":1,"method":"eth_blockNumber","params":[]}', signal: AbortSignal.timeout(4_000) });
    if (!r.ok || !((await r.json()) as { result?: string }).result) throw new Error("No answer");
    return url;
  };
  // The last one on the list gives up under load, so it's only asked when none of the others answer.
  const [last, ...others] = [...urls].reverse();
  return Promise.any(others.map(ask)).catch(() => ask(last)).catch(() => urls[0]);
}
export const testnetReads = (ms = 6_000) => fallback(BSC_TESTNET_RPCS.map((u) => http(u, { timeout: ms, retryCount: 0 })), { retryCount: 1, retryDelay: 400 });

/** Our own tests can point the whole app at a throwaway chain on this computer, where encryption is simulated. */
const LOCAL = !!process.env.NEXT_PUBLIC_LOCAL_STACK;
export const CHAIN = LOCAL ? hardhat : bscTestnet;

/** The server makes a new one for every page it draws, so nothing about one visitor can ever be left over for the next. */
export const makeConfig = () => createConfig({
  chains: [CHAIN],
  multiInjectedProviderDiscovery: true,
  connectors: [inApp()],
  ssr: true,
  storage: createStorage({ storage: cookieStorage }),
  transports: { [bscTestnet.id]: testnetReads(), [hardhat.id]: http("http://127.0.0.1:8545") },
});
/** The browser needs only one. On the server this is never used to draw a page. */
export const wagmiConfig = makeConfig();

