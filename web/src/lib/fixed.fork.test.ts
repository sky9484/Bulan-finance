import { type Abi, type Address, createPublicClient, createTestClient, createWalletClient, encodeDeployData, getAddress, type Hex, http, parseAbi } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import built from "@/config/private-contracts.json";
import range from "@/config/range-helper.json";
import launch from "@/config/vault-launch.json";
import { deployment } from "./deployment";
import { MANAGER, ROUTER3 } from "./pool3";
import { bookArgs, madeBy, madeVaults, moonArgs, usdcVaultArgs } from "./publishing";
import { PUBLISHED } from "./sealed";
import { launchPlans, vaultBy } from "./vaults";

/**
 * The corrected contracts, put on a private copy of BNB testnet with the arguments the setup page uses. Nothing here reaches the public
 * chain. Off by default. With a Hardhat node forking BNB testnet: FORK_RPC=http://127.0.0.1:8546 npx vitest run fixed.fork
 */
const url = process.env.FORK_RPC;
describe.skipIf(!url || !PUBLISHED?.moon || !!PUBLISHED.earlier)("the corrected contracts, beside our testnet contracts", () => {
  const net = { chain: bscTestnet, transport: http(url, { timeout: 60_000 }) }, read = createPublicClient(net), test = createTestClient({ ...net, mode: "hardhat" }), account = privateKeyToAccount(generatePrivateKey()), wallet = createWalletClient({ ...net, account });
  const gas: Record<string, bigint> = {}; let clean: Hex;
  const put = async (name: string, code: { abi: unknown; bytecode: string }, args: readonly unknown[]) => { const r = await read.waitForTransactionReceipt({ hash: await wallet.sendTransaction({ data: encodeDeployData({ abi: code.abi as Abi, bytecode: code.bytecode as Hex, args: args as unknown[] }) }) }); expect(r.status, name).toBe("success"); gas[name] = r.gasUsed; return r.contractAddress!; };
  const ask = (address: Address, name: string) => read.readContract({ address, abi: parseAbi([`function ${name}() view returns (address)`]), functionName: name }) as Promise<Address>;
  beforeAll(async () => { clean = await test.snapshot(); await test.setBalance({ address: account.address, value: 10n ** 19n }); });
  afterAll(async () => { if (clean) await test.revert({ id: clean }); });

  it("fit in five confirmations, and know each other", async () => {
    const side = PUBLISHED!, now = Number((await read.getBlock()).timestamp);
    const [family, moon] = madeBy(await put("payday", built.MoonLaunch, moonArgs(side, account.address, now)), 2), book = await put("book", built.AuditBook, bookArgs([])), ranges = await put("ranges", range, [MANAGER, ROUTER3]);
    const vaults = madeVaults(await put("vaults", launch, [launchPlans()])), [shares, desk] = madeBy(await put("usdc side", built.PrivateVaultLaunch, usdcVaultArgs(vaults.USDC, side.usdc!.money)), 2), low = (x: Address) => getAddress(x);
    expect([await ask(moon, "family"), await ask(family, "moon"), await ask(moon, "money"), await ask(moon, "shares"), await ask(moon, "treasury")].map(low)).toEqual([family, moon, side.money, side.vault!.shares, account.address].map(low));
    expect(await read.readContract({ address: moon, abi: parseAbi(["function patience() view returns (uint48)"]), functionName: "patience" })).toBe(86_400);
    expect(low(await ask(book, "registry"))).toBe(low(deployment.registry)); expect(low(await ask(ranges, "positions"))).toBe(low(MANAGER));
    for (const [id, at] of Object.entries(vaults)) expect(low(await ask(at, "asset")), id).toBe(low(vaultBy(id as "USDC")!.coin));
    expect(low(await ask(shares, "vault"))).toBe(low(vaults.USDC)); expect(low(await ask(desk, "money"))).toBe(low(side.usdc!.money));
    console.log("gas", gas, Object.values(gas).reduce((a, b) => a + b)); for (const g of Object.values(gas)) expect(g).toBeLessThan(16_777_216n);
  }, 170_000);
});
