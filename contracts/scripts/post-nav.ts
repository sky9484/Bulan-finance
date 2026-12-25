import { ethers } from "hardhat";
import { readDeployment } from "./deployment";

/**
 * The funds' manager signs and posts unit prices. The app stops buying when a price is older than 7 days, so run this weekly.
 *   npm run post-nav                                  every fund keeps its last price and gets today's date
 *   FUND=shariah-income NAV=1.0262 npm run post-nav   one fund gets a new price
 * The signer (DEPLOYER_PRIVATE_KEY) must hold MANAGER_ROLE on each fund's NavOracle. A wallet can do the same on the site's
 * Manager desk, with no key in any file.
 */
async function main() {
  const dep = readDeployment(), { FUND, NAV } = process.env;
  const funds = dep.funds.filter((f: { key: string }) => !FUND || f.key === FUND) as { key: string; oracle: string }[];
  if (!funds.length) throw new Error(`Unknown FUND. Use one of: ${dep.funds.map((f: { key: string }) => f.key).join(", ")}`);
  if (NAV && !FUND) throw new Error("NAV is one fund's price, so set FUND too. Without either, every fund keeps its last price and gets today's date.");
  const [signer] = await ethers.getSigners();
  if (!signer) throw new Error("Set DEPLOYER_PRIVATE_KEY in contracts/.env. It must belong to the funds' manager. Or open /app/manager on the site and sign with that wallet instead.");
  const { chainId } = await ethers.provider.getNetwork();
  for (const fund of funds) {
    const oracle = await ethers.getContractAt("NavOracle", fund.oracle), last = await oracle.nav(), nav = NAV ? ethers.parseUnits(NAV, 18) : last;
    if (!(await oracle.hasRole(await oracle.MANAGER_ROLE(), signer.address))) throw new Error(`${signer.address} may not post prices for ${fund.key}. The funds' admin can let it in with npm run let-post.`);
    const { name, version } = await oracle.eip712Domain(); // an older contract was published under another name
    const value = { nav, asOf: Math.floor(Date.now() / 1000) - 30, nonce: Number(await oracle.nextNonce()) };
    const sig = await signer.signTypedData(
      { name, version, chainId, verifyingContract: fund.oracle },
      { NavUpdate: [{ name: "nav", type: "uint256" }, { name: "asOf", type: "uint64" }, { name: "nonce", type: "uint64" }] },
      value,
    );
    const tx = await oracle.submit(value, sig);
    await tx.wait();
    console.log(`${fund.key}: ${ethers.formatUnits(nav, 18)}${nav === last ? ", same as before, dated today" : `, was ${ethers.formatUnits(last, 18)}`}. ${tx.hash}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
