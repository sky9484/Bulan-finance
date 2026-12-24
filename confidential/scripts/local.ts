import { writeFileSync } from "node:fs";
import { network } from "hardhat";
import { parseEther } from "viem";
import { publish } from "./publish.js";

/**
 * A whole throwaway Bulan on this computer: demo funds with fresh prices and test USDT, where Zama's kit simulates the
 * encryption. Start `npm run node` first, then `npm run local -- <file>`. Point the app at it with
 * NEXT_PUBLIC_LOCAL_STACK=<the file's contents>. With WITH_PRIVATE=1 it publishes the private side too.
 */
const file = process.env.OUT ?? "local-stack.json";
const { viem } = await network.create({ network: "localhost" });
const [admin] = await viem.getWalletClients(), me = admin.account.address, reads = await viem.getPublicClient();
const at = (n: string) => `splashz-treasury-contracts/contracts/${n}.sol:${n}` as "MockUSDT";
const any = viem as any;

const usdt = await any.deployContract(at("MockUSDT"), [me]);
const registry = await any.deployContract(at("InvestorRegistry"), [me, true]);
const funds = [];
for (const [key, name, symbol, price] of [["shariah-income", "Shariah Income Fund", "SIF", "1.0254"], ["money-market", "Money Market Fund", "MMF", "1.0004"]] as const) {
  const share = await any.deployContract(at("FundShare"), [name, symbol, registry.address, me]);
  const oracle = await any.deployContract(at("NavOracle"), [me, me, BigInt(7 * 86_400), 500]);
  const router = await any.deployContract(at("SubscriptionRouter"), [usdt.address, share.address, oracle.address, registry.address, me, me, 25, me]);
  await share.write.grantRole([await share.read.ROUTER_ROLE(), router.address]);
  await usdt.write.approve([router.address, 2n ** 256n - 1n]);
  const message = { nav: parseEther(price), asOf: (await reads.getBlock()).timestamp, nonce: await oracle.read.nextNonce() };
  const signature = await admin.signTypedData({ domain: { name: "SplashzNavOracle", version: "1", chainId: await reads.getChainId(), verifyingContract: oracle.address }, types: { NavUpdate: [{ name: "nav", type: "uint256" }, { name: "asOf", type: "uint64" }, { name: "nonce", type: "uint64" }] }, primaryType: "NavUpdate", message });
  await oracle.write.submit([message, signature]);
  funds.push({ key, name, symbol, navE18: price, market: "Malaysia", ccy: "USD (testnet)", share: share.address, oracle: oracle.address, router: router.address });
}
const deployment = { network: "local", chainId: 31337, deployedAt: new Date().toISOString(), deployBlock: 0, explorer: "https://testnet.bscscan.com", roles: { deployer: me, manager: me, trustee: me, feeRecipient: me, feeBps: 25 }, stable: usdt.address, registry: registry.address, vault: usdt.address, funds, liveFeeds: [], dvp: null };
const side = process.env.WITH_PRIVATE ? await publish(viem, usdt.address, funds, me) : null;
writeFileSync(file, JSON.stringify({ deployment, private: side }));
console.log("Wrote", file);
