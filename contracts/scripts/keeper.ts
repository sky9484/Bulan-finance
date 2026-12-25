import { ethers } from "hardhat";
import { readDeployment } from "./deployment";
import { referenceRate } from "./reference";

/**
 * Testnet keeper: mirrors a live mainnet stablecoin rate into StableVault.
 *  1. Reads the DefiLlama pool (default: Venus Core Pool USDT on BSC).
 *  2. Records the reference APY on-chain (setReferenceApy).
 *  3. Pays in one hour of yield at that rate on current assets (reportYield).
 * Run hourly:  npx hardhat run scripts/keeper.ts --network bscTestnet
 */
async function main() {
  const dep = readDeployment();
  const { apy, bps: apyBps, source } = await referenceRate();

  const vault = await ethers.getContractAt("StableVault", dep.vault);
  const usdt = await ethers.getContractAt("MockUSDT", dep.stable);
  await (await vault.setReferenceApy(apyBps, source)).wait();

  const assets = await vault.totalAssets();
  const hourly = (assets * BigInt(apyBps)) / 10_000n / (365n * 24n);
  if (hourly > 0n) {
    const [keeper] = await ethers.getSigners();
    // Only the maker of the test USDT can print it. Anyone else pays from what they have.
    if ((await usdt.owner()) === keeper.address) await (await usdt.mint(keeper.address, hourly)).wait();
    await (await usdt.approve(dep.vault, hourly)).wait();
    await (await vault.reportYield(hourly)).wait();
  }
  console.log(`reference APY ${apy.toFixed(2)}% (${apyBps} bps); yield paid ${ethers.formatUnits(hourly, 18)} tUSDT`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
