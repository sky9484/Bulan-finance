import { readFileSync, writeFileSync } from "node:fs";
import { network } from "hardhat";
import { publish } from "./publish.js";

/**
 * Puts the private contracts on BNB testnet and writes their addresses where the app reads them.
 *   DEPLOYER_PRIVATE_KEY   set it in your own shell, never in a file in this repo
 *   REGISTRAR              optional: the wallet that keeps each fund's register of holders
 * Run: npm run deploy
 */
const config = new URL("../../web/src/config/", import.meta.url);
const live = JSON.parse(readFileSync(new URL("deployment.bscTestnet.json", config), "utf8"));
const { viem } = await network.create({ network: "bscTestnet" });
const [me] = await viem.getWalletClients();
const side = await publish(viem, live.stable, live.funds, (process.env.REGISTRAR as `0x${string}`) ?? me.account.address);
writeFileSync(new URL("private.bscTestnet.json", config), JSON.stringify(side, null, 2) + "\n");
console.log("Wrote web/src/config/private.bscTestnet.json");
