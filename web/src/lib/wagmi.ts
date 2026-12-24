import { http, fallback, createConfig, cookieStorage, createStorage } from "wagmi";
import { bscTestnet, hardhat } from "wagmi/chains";
import { inApp } from "./inapp";

/**
 * Two ways in: MetaMask, and the wallet inside Bulan that Google or an email opens (lib/inapp.ts).
 * EIP-6963 discovery finds every injected wallet; the UI offers only the one announcing rdns "io.metamask",
 * so wallets that spoof window.ethereum.isMetaMask are not offered.
 */
export const METAMASK_RDNS = "io.metamask";

/**
 * Browser-safe BSC testnet RPCs. The official data-seed endpoints (viem's default) reject browser
 * requests (no CORS), so reads would silently fail. These two were verified from a browser on 26 Nov 2026.
 */
export const BSC_TESTNET_RPCS = [
  process.env.NEXT_PUBLIC_BSC_TESTNET_RPC,
  "https://bsc-testnet-rpc.publicnode.com",
  "https://bsc-testnet.drpc.org",
].filter((u): u is string => !!u);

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
  transports: { [bscTestnet.id]: fallback(BSC_TESTNET_RPCS.map((u) => http(u))), [hardhat.id]: http("http://127.0.0.1:8545") },
});
/** The browser needs only one. On the server this is never used to draw a page. */
export const wagmiConfig = makeConfig();

