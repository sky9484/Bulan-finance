import { type Address, getAddress, parseAbi, parseEventLogs, type TransactionReceipt } from "viem";
import raw from "@/config/deployment.bscTestnet.json";
import { showPrice } from "./prices";

/**
 * A fresh set, published from the owner's own wallet: the investor list, the vault and every fund, in one transaction.
 * The test USDT and the sealed money stay as they are. Neither has anyone who can touch what's in a wallet.
 */
export const TERMS = { feeBps: 25, maxAge: 604_800n, maxDeltaBps: 500, selfCertify: true } as const;
export const launchEvents = parseAbi([
  "event Launched(address registry, address vault)",
  "event FundLaunched(uint256 indexed index, string name, address share, address oracle, address router)",
]);

/** The rate the vault opens with, and where it came from. Nought means there was none to be had. */
export type Rate = { bps: number; source: string };
export type Opening = { key: string; name: string; symbol: string; market: string; ccy: string; nav: bigint };
type Parts = Record<"share" | "oracle" | "router", Address>;
/** What we keep in this browser once it's published. Prices are words, because big numbers don't survive being saved. */
export type OwnSet = {
  chainId: number; by: Address; block: number; at: string; launch: Address; registry: Address; vault: Address; rate: Rate;
  funds: (Omit<Opening, "nav"> & { nav: string } & Parts)[];
  /** Private orders for one fund, step by step. `linked` is the last one. */
  side: { key: string; units?: Address; buy?: Address; exit?: Address; linked?: boolean };
};

/** What the launch is told, in the contract's own order. One wallet does every job, which suits a testnet demo. */
export const launchArgs = (me: Address, stable: Address, rate: Rate, funds: readonly Opening[]) => [
  { stable, owner: me, manager: me, trustee: me, feeRecipient: me, keeper: me, ...TERMS, vaultApyBps: BigInt(rate.bps), vaultSource: rate.source },
  funds.map((f) => ({ name: f.name, symbol: f.symbol, openingNav: f.nav })),
] as const;

/** Reads what a launch made from its own receipt. Null when any part is missing, so half a set is never taken for a whole one. */
export function readLaunch(r: Pick<TransactionReceipt, "logs" | "contractAddress">, funds: readonly Opening[]): { launch: Address; registry: Address; vault: Address; parts: Parts[] } | null {
  const mine = r.logs.filter((l) => l.address.toLowerCase() === r.contractAddress?.toLowerCase()), logs = parseEventLogs({ abi: launchEvents, logs: mine });
  const whole = logs.find((l) => l.eventName === "Launched"), parts = funds.map((f, i) => { const l = logs.find((x) => x.eventName === "FundLaunched" && x.args.index === BigInt(i) && x.args.name === f.name); return l?.eventName === "FundLaunched" ? { share: l.args.share, oracle: l.args.oracle, router: l.args.router } : null; });
  return r.contractAddress && whole?.eventName === "Launched" && parts.every((p) => p !== null) ? { launch: getAddress(r.contractAddress), registry: whole.args.registry, vault: whole.args.vault, parts } : null;
}

/** The two files these addresses go into. The first one is what `scripts/deploy.ts` writes, down to how BscScan can check the code. */
export function filesFor(s: OwnSet, stable: Address, money: { block: number; money: Address; memory?: Address; funds: Record<string, unknown> } | null) {
  const { by: me } = s, { feeBps, maxDeltaBps } = TERMS, maxAge = Number(TERMS.maxAge), check = (name: string, file: string, address: Address, args: unknown[]) => ({ name, contract: `contracts/${file}.sol:${file}`, address, args });
  const deployment = {
    network: raw.network, chainId: s.chainId, deployedAt: s.at, deployBlock: s.block, explorer: raw.explorer,
    roles: { deployer: me, manager: me, trustee: me, feeRecipient: me, keeper: me, feeBps },
    stable, registry: s.registry, vault: s.vault,
    funds: s.funds.map(({ nav, ...f }) => ({ key: f.key, name: f.name, symbol: f.symbol, navE18: showPrice(BigInt(nav)), market: f.market, ccy: f.ccy, share: f.share, oracle: f.oracle, router: f.router })),
    verify: [
      ...raw.verify.filter((v) => v.address.toLowerCase() === stable.toLowerCase()),
      check("TreasuryLaunch", "TreasuryLaunch", s.launch, [[stable, me, me, me, me, me, feeBps, maxAge, maxDeltaBps, TERMS.selfCertify, s.rate.bps, s.rate.source], s.funds.map((f) => [f.name, f.symbol, f.nav])]),
      check("InvestorRegistry", "InvestorRegistry", s.registry, [me, TERMS.selfCertify]),
      check("StableVault", "StableVault", s.vault, [stable, me, me, s.rate.bps, s.rate.source]),
      ...s.funds.flatMap((f) => [
        check(`FundShare ${f.key}`, "FundShare", f.share, [f.name, f.symbol, s.registry, s.launch]),
        check(`NavOracle ${f.key}`, "NavOracle", f.oracle, [me, me, maxAge, maxDeltaBps, f.nav]),
        check(`SubscriptionRouter ${f.key}`, "SubscriptionRouter", f.router, [stable, f.share, f.oracle, s.registry, me, me, feeBps, me]),
      ]),
    ],
  };
  const { key, units, buy, exit, linked } = s.side;
  // Private orders belong to one router, so the old set's can't come along. Sealed money can: it only knows the test USDT.
  const side = money && { chainId: s.chainId, block: money.block, money: money.money, ...(money.memory && { memory: money.memory }), funds: linked && units && buy && exit ? { [key]: { units, buy, exit } } : {} };
  return { "deployment.bscTestnet.json": deployment, ...(side && { "private.bscTestnet.json": side }) };
}

/** BNB Chain lets one transaction use this much gas, whatever the block has room for. */
export const MOST_GAS = 16_777_216n;
/**
 * A wallet adds half again to its own estimate, which would push a very big transaction over the line. For those, and only those,
 * we say how much to allow: a tenth more than it needs. Undefined leaves it to the wallet, as always.
 */
export const gasFor = (need: bigint) => ((need * 3n) / 2n <= MOST_GAS ? undefined : (need * 11n) / 10n < MOST_GAS ? (need * 11n) / 10n : MOST_GAS);
