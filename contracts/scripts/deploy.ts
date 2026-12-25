import { ethers, network } from "hardhat";
import fs from "fs";
import path from "path";
import { referenceRate } from "./reference";

/**
 * Publishes the whole demo from the key in contracts/.env: test USDT, then the investor list, the vault and every fund in one
 * transaction. The app's Publish page does the same from a browser wallet, with no key in any file.
 *   npx hardhat run scripts/deploy.ts --network bscTestnet
 * Writes deployments/<network>.json and ../web/src/config/deployment.<network>.json
 *
 * Set via env. Every role is the deployer unless you say otherwise, which suits a solo testnet demo:
 *   STABLE           keeps an existing test USDT instead of publishing a new one
 *   MANAGER_ADDRESS  signs unit prices (fund administrator)
 *   TRUSTEE_ADDRESS  receives subscriptions, settles redemptions
 *   FEE_RECIPIENT    receives the platform fee
 */
const FUNDS = [
  { key: "shariah-income", name: "Shariah Income Fund", symbol: "SIF", navE18: "1.0250", market: "Malaysia", ccy: "USD (testnet)" },
  { key: "money-market", name: "Money Market Fund", symbol: "MMF", navE18: "1.0000", market: "Malaysia", ccy: "USD (testnet)" },
  { key: "govt-bond", name: "Government Bond Fund", symbol: "GBF", navE18: "0.9850", market: "Indonesia", ccy: "USD (testnet)" },
];

async function main() {
  // First block of this deployment, so receipts never scan history before the contracts existed.
  const deployBlock = await ethers.provider.getBlockNumber();
  const [deployer] = await ethers.getSigners(), me = deployer.address;
  const manager = process.env.MANAGER_ADDRESS || me, trustee = process.env.TRUSTEE_ADDRESS || me, feeRecipient = process.env.FEE_RECIPIENT || me;
  const feeBps = Number(process.env.FEE_BPS || 25), maxAge = 7 * 24 * 3600, maxDeltaBps = 500;
  console.log(`network=${network.name} deployer=${me}`);

  // Constructor args of every contract, so scripts/verify.ts can verify without guessing.
  const verify: { name: string; contract: string; address: string; args: unknown[] }[] = [];
  const record = (name: string, file: string, address: string, args: unknown[]) => verify.push({ name, contract: `contracts/${file}.sol:${file}`, address, args });

  let stable = process.env.STABLE ?? "";
  if (!stable) {
    const usdt = await (await ethers.getContractFactory("MockUSDT")).deploy(me);
    await usdt.waitForDeployment();
    stable = await usdt.getAddress();
    record("MockUSDT", "MockUSDT", stable, [me]);
  }

  // Without a rate the vault still opens. It just shows none until the keeper's first run.
  const rate = await referenceRate().catch((e: Error) => { console.log(`No live rate yet (${e.message}).`); return { bps: 0, source: "" }; });
  const terms = { stable, owner: me, manager, trustee, feeRecipient, keeper: me, feeBps, maxAge, maxDeltaBps, selfCertify: true, vaultApyBps: rate.bps, vaultSource: rate.source };
  const opening = FUNDS.map((f) => ({ name: f.name, symbol: f.symbol, openingNav: ethers.parseUnits(f.navE18, 18) }));
  const launch = await (await ethers.getContractFactory("TreasuryLaunch")).deploy(terms, opening);
  const at = await launch.getAddress(), logs = (await launch.deploymentTransaction()!.wait())!.logs.flatMap((l) => launch.interface.parseLog(l) ?? []);
  record("TreasuryLaunch", "TreasuryLaunch", at, [Object.values(terms), opening.map((f) => [f.name, f.symbol, f.openingNav.toString()])]);

  const [registry, vault] = logs.find((l) => l.name === "Launched")!.args as unknown as [string, string];
  record("InvestorRegistry", "InvestorRegistry", registry, [me, true]);
  record("StableVault", "StableVault", vault, [stable, me, me, rate.bps, rate.source]);
  const funds = FUNDS.map((f, i) => {
    const { share, oracle, router } = logs.find((l) => l.name === "FundLaunched" && Number(l.args.index) === i)!.args as unknown as Record<"share" | "oracle" | "router", string>;
    record(`FundShare ${f.key}`, "FundShare", share, [f.name, f.symbol, registry, at]);
    record(`NavOracle ${f.key}`, "NavOracle", oracle, [me, manager, maxAge, maxDeltaBps, opening[i].openingNav.toString()]);
    record(`SubscriptionRouter ${f.key}`, "SubscriptionRouter", router, [stable, share, oracle, registry, trustee, feeRecipient, feeBps, me]);
    console.log(`fund ${f.key}: router=${router}`);
    return { ...f, share, oracle, router };
  });

  const out = {
    network: network.name,
    chainId: Number((await ethers.provider.getNetwork()).chainId),
    deployedAt: new Date().toISOString(),
    deployBlock,
    explorer: "https://testnet.bscscan.com",
    roles: { deployer: me, manager, trustee, feeRecipient, keeper: me, feeBps },
    stable,
    registry,
    vault,
    funds,
    verify,
  };
  const dir = path.join(__dirname, "..", "deployments");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${network.name}.json`), JSON.stringify(out, null, 2));
  const webCfg = path.join(__dirname, "..", "..", "web", "src", "config");
  if (fs.existsSync(webCfg)) fs.writeFileSync(path.join(webCfg, `deployment.${network.name}.json`), JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
