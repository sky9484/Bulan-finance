import { type Address, createPublicClient, createTestClient, createWalletClient, type Hash, http, parseAbi, type TransactionReceipt } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import builtRaw from "@/config/private-contracts.json";
import { erc20Abi, mockUsdtAbi, registryAbi } from "./abi";
import { deployment } from "./deployment";
import { type Built, type HalfFund, inARow, privateLeft, privateSteps, RULES } from "./publishing";
import { ACL, cleanSide, deskAbi, PUBLISHED, sealedAbi } from "./sealed";

/**
 * Private orders for the funds that don't have them yet: the very steps the Publish page makes, from the owner's own address, on a private
 * copy of BNB testnet that lives on this computer. Zama can't open anything made on a copy, so this goes as far as asking it to.
 * Nothing here reaches the public chain.
 * Off by default. With a Hardhat node forking BNB testnet: FORK_RPC=http://127.0.0.1:8546 npx vitest run funds.fork
 */
const url = process.env.FORK_RPC, E = 10n ** 18n, owner = deployment.roles?.deployer as Address | undefined;
const own = parseAbi(["function confidentialTransferAndCall(address to, bytes32 amount, bytes data) returns (bytes32)", "function isAllowedForDecryption(bytes32 handle) view returns (bool)", "function exitDesk() view returns (address)", "function decimals() view returns (uint8)"]);
type Client = ReturnType<typeof createPublicClient>; type Any = Parameters<Client["simulateContract"]>[0]; type AnyRead = Parameters<Client["readContract"]>[0];
describe.skipIf(!url || !PUBLISHED || !owner)("private orders for the other funds", () => {
  const net = { chain: bscTestnet, transport: http(url, { timeout: 60_000 }) }, read = createPublicClient(net), test = createTestClient({ ...net, mode: "hardhat" }), built = builtRaw as unknown as Built, money = PUBLISHED!.money;
  const boss = createWalletClient({ ...net, account: owner! }), funds = deployment.funds.filter((f) => f.key !== "money-market"), mine: Record<string, HalfFund> = {};
  const people = Array.from({ length: 3 }, () => { const account = privateKeyToAccount(generatePrivateKey()); return { me: account.address, wallet: createWalletClient({ ...net, account }) }; });
  const sign = async (p: (typeof people)[number], call: unknown) => { await read.simulateContract({ ...(call as Any), account: p.me }); const r = await read.waitForTransactionReceipt({ hash: (await p.wallet.writeContract(call as never)) as Hash }); expect(r.status).toBe("success"); return r; };
  let clean: `0x${string}`, gas = 0n, asked = 0;
  beforeAll(async () => {
    clean = await test.snapshot();
    await test.impersonateAccount({ address: owner! });
    let last: TransactionReceipt | null = null;
    const row = inARow(() => {});
    for (const f of funds) for (const s of privateSteps(row, built, owner!, () => money, { name: f.name, symbol: f.symbol, router: () => f.router }, (mine[f.key] ??= {}))) {
      const c = (await (s.call as (l: TransactionReceipt | null) => Promise<unknown>)(last)) as { bytecode?: string }, hash: Hash = c.bytecode ? await boss.deployContract(c as never) : await boss.writeContract(c as never);
      last = await read.waitForTransactionReceipt({ hash }); expect(last.status, s.label).toBe("success"); gas += last.gasUsed; asked++;
    }
    row.settle(last);
    for (const p of people) await test.setBalance({ address: p.me, value: 5n * E });
  }, 170_000);
  afterAll(async () => { if (clean) await test.revert({ id: clean }); });

  it("takes four confirmations a fund, and about 0.01 test BNB each", () => {
    console.log("confirmations:", asked, "| gas for all:", gas);
    expect(asked).toBe(funds.length * 4); expect(gas).toBeLessThan(BigInt(funds.length) * 11_000_000n);
    for (const f of funds) expect(privateLeft(mine[f.key])).toBe(0);
  });
  it("joins each desk to its own fund, and the file reads them back", async () => {
    const side = cleanSide({ ...PUBLISHED, funds: { ...PUBLISHED!.funds, ...Object.fromEntries(funds.map((f) => { const { units, buy, exit } = mine[f.key]; return [f.key, { units, buy, exit }]; })) } });
    expect(Object.keys(side!.funds).sort()).toEqual(deployment.funds.map((f) => f.key).sort()); expect(side!.vault).toEqual(PUBLISHED!.vault);
    for (const f of funds) {
      const { units, buy, exit } = mine[f.key], ask = (address: Address, functionName: string, abi: unknown = deskAbi) => read.readContract({ address, abi, functionName } as AnyRead);
      expect(String(await ask(units!, "exitDesk", own)).toLowerCase()).toBe(exit!.toLowerCase());
      for (const d of [buy!, exit!]) expect([Number(await ask(d, "window")), Number(await ask(d, "patience")), Number(await ask(d, "minOrders")), await ask(d, "minOrder")]).toEqual([RULES.window, RULES.patience, RULES.minOrders, RULES.minOrder]);
      await expect(read.simulateContract({ address: units!, abi: built.SealedUnits.abi, functionName: "setExitDesk", args: [people[0].me], account: owner! })).rejects.toThrow();
    }
  }, 170_000);
  it("takes three sealed orders for each fund, closes after five minutes, and asks Zama for one total", async () => {
    for (const p of people) {
      await sign(p, { address: deployment.stable, abi: mockUsdtAbi, functionName: "faucet" }); await sign(p, { address: deployment.registry, abi: registryAbi, functionName: "selfCertify" });
      await sign(p, { address: deployment.stable, abi: erc20Abi, functionName: "approve", args: [money, 1_000n * E] });
    }
    for (const f of funds) {
      const desk = mine[f.key].buy!, id = await read.readContract({ address: desk, abi: deskAbi, functionName: "currentBatchId" });
      for (const [i, p] of people.entries()) {
        await sign(p, { address: money, abi: sealedAbi, functionName: "wrap", args: [p.me, BigInt(100 * (i + 1)) * E] });
        const all = await read.readContract({ address: money, abi: sealedAbi, functionName: "confidentialBalanceOf", args: [p.me] });
        await sign(p, { address: money, abi: own, functionName: "confidentialTransferAndCall", args: [desk, all, "0x"] });
      }
      const [, info] = await read.readContract({ address: desk, abi: deskAbi, functionName: "batchInfo", args: [id] }); expect(info.wallets, f.name).toBe(3);
      const close = { address: desk, abi: deskAbi, functionName: "dispatchBatch" };
      await expect(sign(people[0], close)).rejects.toThrow(/StillOpen/);
      await test.increaseTime({ seconds: RULES.window + 1 }); await test.mine({ blocks: 1 }); await sign(people[0], close);
      const request = await read.readContract({ address: desk, abi: deskAbi, functionName: "unwrapRequestId", args: [id] }), total = await read.readContract({ address: money, abi: sealedAbi, functionName: "unwrapAmount", args: [request] });
      expect(await read.readContract({ address: ACL, abi: own, functionName: "isAllowedForDecryption", args: [total] }), "the total may open").toBe(true);
      for (const p of people) expect(await read.readContract({ address: ACL, abi: own, functionName: "isAllowedForDecryption", args: [await read.readContract({ address: desk, abi: deskAbi, functionName: "deposits", args: [id, p.me] })] }), "no single order may").toBe(false);
    }
  }, 170_000);
});
