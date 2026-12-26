import { writeFileSync } from "node:fs";
import { network } from "hardhat";
import { parseEther } from "viem";
import { publish } from "./publish.js";

/**
 * A whole throwaway Bulan on this computer: demo funds with fresh prices and test USDT, where Zama's kit simulates the
 * encryption. Start `npm run node` first, then `npm run local -- <file>`. Point the app at it with
 * NEXT_PUBLIC_LOCAL_STACK=<the file's contents>. With WITH_PRIVATE=1 it publishes the private side too, and with WITH_VAULT=1 the
 * vault's private side as well.
 */
const file = process.env.OUT ?? "local-stack.json";
const { viem } = await network.create({ network: "localhost" });
const [admin] = await viem.getWalletClients(), me = admin.account.address, reads = await viem.getPublicClient();
const at = (n: string) => `splashz-treasury-contracts/contracts/${n}.sol:${n}` as "MockUSDT";
const any = viem as any;

const usdt = await any.deployContract(at("MockUSDT"), [me]);
const list = [["shariah-income", "Shariah Income Fund", "SIF", "1.0254"], ["money-market", "Money Market Fund", "MMF", "1.0004"]] as const;
const terms = { stable: usdt.address, owner: me, manager: me, trustee: me, feeRecipient: me, keeper: me, feeBps: 25, maxAge: BigInt(7 * 86_400), maxDeltaBps: 500, selfCertify: true, vaultApyBps: 300n, vaultSource: "Made up, for a local test" };
const launch = await any.deployContract(at("TreasuryLaunch"), [terms, list.map(([, name, symbol, price]) => ({ name, symbol, openingNav: parseEther(price) }))]);
const said = async (eventName: string) => (await reads.getContractEvents({ address: launch.address, abi: launch.abi, eventName, fromBlock: 0n } as any)).map((l: any) => l.args);
const [{ registry, vault }] = await said("Launched"), made = await said("FundLaunched");
const funds = list.map(([key, name, symbol, price], i) => ({ key, name, symbol, navE18: price, market: "Malaysia", ccy: "USD (testnet)", share: made[i].share, oracle: made[i].oracle, router: made[i].router }));
for (const f of funds) await usdt.write.approve([f.router, 2n ** 256n - 1n]); // the trustee pays withdrawals from this wallet
const deployment = { network: "local", chainId: 31337, deployedAt: new Date().toISOString(), deployBlock: 0, explorer: "https://testnet.bscscan.com", roles: { deployer: me, manager: me, trustee: me, feeRecipient: me, keeper: me, feeBps: 25 }, stable: usdt.address, registry, vault, funds, liveFeeds: [], dvp: null };
const side = process.env.WITH_PRIVATE ? await publish(viem, usdt.address, funds, me, process.env.WITH_VAULT ? vault : undefined) : null;
writeFileSync(file, JSON.stringify({ deployment, private: side }));
console.log("Wrote", file);
