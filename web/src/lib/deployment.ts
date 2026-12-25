import raw from "@/config/deployment.bscTestnet.json";
import type { Address } from "viem";

export type FundDeployment = {
  key: string;
  name: string;
  symbol: string;
  market: string;
  ccy: string;
  share: Address;
  oracle: Address;
  router: Address;
};

export type Deployment = {
  chainId: number;
  deployBlock: number;
  stable: Address;
  registry: Address;
  vault: Address;
  funds: FundDeployment[];
  /** Who was given what when the funds were published. */
  roles?: { deployer?: Address; manager: Address; trustee?: Address; /** Only a set that can note its interest in one go has this. */ keeper?: Address };
  /** What BscScan needs to show each contract’s source. */
  verify?: { name: string; address: string; args: unknown[] }[];
};

const ZERO = "0x0000000000000000000000000000000000000000";

/** For our own tests only: the addresses of a throwaway chain on this computer. Never set on a real build. */
const local = process.env.NEXT_PUBLIC_LOCAL_STACK ? (JSON.parse(process.env.NEXT_PUBLIC_LOCAL_STACK) as { deployment: unknown; private: unknown }) : null;
export const LOCAL_PRIVATE = local?.private ?? null;
export const deployment = (local?.deployment ?? raw) as unknown as Deployment;
export const isDeployed = deployment.stable !== ZERO && deployment.funds.length > 0;
export const fundByKey = (key: string) => deployment.funds.find((f) => f.key === key);
export const explorer = process.env.NEXT_PUBLIC_EXPLORER || "https://testnet.bscscan.com";
