import type { Address } from "viem";

/** The rules every private desk is born with. Nobody can change them later. Keep in step with publishing.ts in the app. */
export const RULES = { window: 300, patience: 86_400, minOrders: 3, minOrder: 1_000_000n };
export type Fund = { key: string; name: string; symbol: string; router: Address };

/**
 * Publishes sealed USDT and the assistant's memory book, then sealed units and two desks for each fund, and last the private side of the
 * vault. The same order the app's own setup page uses.
 */
export async function publish(viem: any, stable: Address, funds: Fund[], registrar: Address, vault?: Address, rules = RULES) {
  const reads = await viem.getPublicClient();
  const money = await viem.deployContract("SealedUSDT", [stable]);
  const block = Number(await reads.getBlockNumber());
  console.log("Sealed USDT", money.address);
  const memory = await viem.deployContract("MemoryBook");
  console.log("Memory book", memory.address);
  const out: Record<string, { units: Address; buy: Address; exit: Address }> = {};
  for (const f of funds) {
    const units = await viem.deployContract("SealedUnits", [`Sealed ${f.name}`, `s${f.symbol}`, f.router, registrar]);
    const args = [f.router, rules.window, rules.patience, rules.minOrders, rules.minOrder] as const;
    const buy = await viem.deployContract("BuyDesk", [money.address, units.address, ...args]);
    const exit = await viem.deployContract("ExitDesk", [units.address, money.address, ...args]);
    await reads.waitForTransactionReceipt({ hash: await units.write.setExitDesk([exit.address]) });
    out[f.key] = { units: units.address, buy: buy.address, exit: exit.address };
    console.log(f.name, out[f.key]);
  }
  const side = { chainId: await reads.getChainId(), block, money: money.address as Address, memory: memory.address as Address, funds: out };
  if (!vault) return side;
  // One transaction makes both contracts, so the vault's private side is either all there or not there at all.
  const launch = await viem.deployContract("PrivateVaultLaunch", [vault, money.address, "Sealed Stablecoin Vault", "sVault", rules.window, rules.patience, rules.minOrders, rules.minOrder]);
  const made = { shares: (await launch.read.shares()) as Address, desk: (await launch.read.desk()) as Address };
  console.log("Stablecoin Vault", made);
  return { ...side, vault: made };
}
