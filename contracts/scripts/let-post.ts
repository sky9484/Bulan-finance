import { ethers } from "hardhat";
import { readDeployment } from "./deployment";

/**
 * The funds' admin lets another wallet post unit prices. Once is enough. After that, the wallet posts from the site's Manager
 * desk by itself, with no key in any file.
 *   WALLET=0x… npm run let-post
 * The signer (DEPLOYER_PRIVATE_KEY) must be the funds' admin. This gives the right to post prices, and nothing else.
 */
async function main() {
  const wallet = process.env.WALLET ?? "";
  if (!ethers.isAddress(wallet)) throw new Error("Set WALLET to the address that should post prices, e.g. WALLET=0x…");
  const [signer] = await ethers.getSigners();
  if (!signer) throw new Error("Set DEPLOYER_PRIVATE_KEY in contracts/.env. It must belong to the funds' admin.");
  for (const fund of readDeployment().funds as { key: string; oracle: string }[]) {
    const oracle = await ethers.getContractAt("NavOracle", fund.oracle), role = await oracle.MANAGER_ROLE();
    if (await oracle.hasRole(role, wallet)) { console.log(`${fund.key}: ${wallet} may already post`); continue; }
    if (!(await oracle.hasRole(await oracle.DEFAULT_ADMIN_ROLE(), signer.address))) throw new Error(`${signer.address} is not the admin of ${fund.key}, so it can't let anyone in.`);
    const tx = await oracle.grantRole(role, wallet);
    await tx.wait();
    console.log(`${fund.key}: ${wallet} may post now. ${tx.hash}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
