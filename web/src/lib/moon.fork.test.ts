import { type Abi, type Address, createPublicClient, createTestClient, createWalletClient, encodeDeployData, type Hash, type Hex, http, parseAbi, zeroHash } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import built from "@/config/private-contracts.json";
import { erc20Abi, mockUsdtAbi } from "./abi";
import { auditAbi } from "./audit";
import { deployment } from "./deployment";
import { familyAbi, fingerprint } from "./family";
import { COUNT_AT_ONCE, GOES, moonAbi } from "./moon";
import { madeBy, moonArgs, secondArgs, usdcVaultArgs } from "./publishing";
import { PUBLISHED } from "./sealed";
import { PUBLISHED_VAULTS, vaultBy } from "./vaults";

/**
 * Full-moon savings, the family book and what was published with them, made with the page's own steps beside our real contracts, on a private copy of BNB
 * testnet that lives on this computer. Then three people save, and their first payday is counted by Zama's own contracts. Zama can't open
 * anything made on a copy, so the last step has its own tests in /confidential. Nothing here reaches the public chain.
 * Off by default. With a Hardhat node forking BNB testnet: FORK_RPC=http://127.0.0.1:8546 npx vitest run moon.fork
 * Add FORK_LIVE=1 to use the contracts that are really published, on the next evening they'll pay.
 */
const url = process.env.FORK_RPC, LIVE = process.env.FORK_LIVE === "1" && PUBLISHED?.moon && PUBLISHED.usdc?.desk ? PUBLISHED : null, E = 10n ** 18n;
type Any = Parameters<ReturnType<typeof createPublicClient>["simulateContract"]>[0];
describe.skipIf(!url || !PUBLISHED?.vault)("the last seven contracts, beside our testnet contracts", () => {
  const net = { chain: bscTestnet, transport: http(url, { timeout: 60_000 }) }, read = createPublicClient(net), test = createTestClient({ ...net, mode: "hardhat" }), usdc = vaultBy("USDC")!;
  const people = Array.from({ length: 4 }, () => { const account = privateKeyToAccount(generatePrivateKey()); return { me: account.address, wallet: createWalletClient({ ...net, account }) }; }), [own, ...savers] = people, [ann, ben, cho] = savers;
  let clean: Hex, now = 0, before = 0, id = 0, money: Address, book: Address, papers: Address, shares: Address, desk: Address, family: Address, moon: Address; const gas: bigint[] = [];
  const sign = async (p: (typeof people)[number], call: unknown) => { await read.simulateContract({ ...(call as Any), account: p.me }); const r = await read.waitForTransactionReceipt({ hash: (await p.wallet.writeContract(call as never)) as Hash }); expect(r.status).toBe("success"); return r; };
  const make = async (name: "SecondLaunch" | "PrivateVaultLaunch" | "MoonLaunch", args: readonly unknown[], n: number) => {
    const { abi, bytecode } = built[name], r = await read.waitForTransactionReceipt({ hash: await own.wallet.sendTransaction({ data: encodeDeployData({ abi: abi as Abi, bytecode: bytecode as Hex, args: args as unknown[] }) }) });
    expect(r.status).toBe("success"); gas.push(r.gasUsed); return madeBy(r.contractAddress!, n);
  };

  beforeAll(async () => {
    clean = await test.snapshot(); for (const p of people) await test.setBalance({ address: p.me, value: 5n * E });
    now = Number((await read.getBlock()).timestamp);
    if (LIVE) {
      money = LIVE.usdc!.money; [shares, desk] = [LIVE.usdc!.shares!, LIVE.usdc!.desk!]; [book, papers, family, moon] = [LIVE.book!, LIVE.papers!, LIVE.family!, LIVE.moon!];
      before = (await read.readContract({ address: moon, abi: moonAbi, functionName: "people" })).length; id = Number(await read.readContract({ address: moon, abi: moonAbi, functionName: "current" })); return;
    }
    [money, book, papers] = await make("SecondLaunch", secondArgs(usdc.coin, ben.me), 3);
    [shares, desk] = await make("PrivateVaultLaunch", usdcVaultArgs(PUBLISHED_VAULTS.USDC!, money), 2);
    [family, moon] = await make("MoonLaunch", moonArgs(PUBLISHED!, own.me, now), 2);
  }, 170_000);
  afterAll(async () => { if (clean) await test.revert({ id: clean }); });

  it.skipIf(!!LIVE)("takes three confirmations, for the price the page names", () => { const all = gas.reduce((a, b) => a + b, 0n); console.log("gas to publish:", gas, all); expect(gas).toHaveLength(3); expect(all).toBeLessThan(24_000_000n); for (const g of gas) expect(g).toBeLessThan(16_777_216n); });
  it("finds every contract at the address the page works out, and each knows the others", async () => {
    for (const at of [money, book, papers, shares, desk, family, moon]) expect(await read.getCode({ address: at }), at).toBeTruthy();
    const ask = (address: Address, name: string) => read.readContract({ address, abi: parseAbi([`function ${name}() view returns (address)`]), functionName: name }) as Promise<Address>, low = (x: Address) => x.toLowerCase();
    expect([await ask(moon, "family"), await ask(family, "moon"), await ask(moon, "money"), await ask(moon, "shares"), LIVE ? own.me : await ask(moon, "treasury"), await ask(desk, "money"), await ask(money, "underlying")].map(low)).toEqual([family, moon, PUBLISHED!.money, PUBLISHED!.vault!.shares, own.me, money, usdc.coin].map(low));
    expect((await read.readContract({ address: moon, abi: moonAbi, functionName: "funds" })).map((f) => low(f.units))).toEqual([PUBLISHED!.funds["shariah-income"].units, PUBLISHED!.funds["money-market"].units].map(low));
    if (!LIVE) expect((await read.readContract({ address: book, abi: auditAbi, functionName: "auditors" })).length).toBe(1);
  });
  it("lets three people save, and one of them name a family", async () => {
    for (const p of savers) {
      await sign(p, { address: deployment.stable, abi: mockUsdtAbi, functionName: "faucet" }); await sign(p, { address: deployment.stable, abi: erc20Abi, functionName: "approve", args: [moon, 1_000n * E] });
      await sign(p, { address: moon, abi: moonAbi, functionName: "putIn", args: [1_000n * E, GOES.wallet, p.me] });
    }
    expect((await read.readContract({ address: moon, abi: moonAbi, functionName: "people" })).length).toBe(before + 3); expect((await read.readContract({ address: moon, abi: moonAbi, functionName: "memberOf", args: [ann.me] })).shares).not.toBe(zeroHash);
    await sign(ann, { address: family, abi: familyAbi, functionName: "name", args: [[fingerprint(ann.me, ben.me)], [10_000], 6, true, cho.me, 6] }); await sign(ben, { address: family, abi: familyAbi, functionName: "accept", args: [ann.me, 0n] });
    expect(Number((await read.readContract({ address: family, abi: familyAbi, functionName: "planOf", args: [ann.me] })).accepted)).toBe(1);
  }, 170_000);
  it("counts everybody on the first evening, and asks Zama for one total", async () => {
    const night = (await read.readContract({ address: moon, abi: moonAbi, functionName: "nights" })).find((n) => Number(n) > now)!; expect(Number(night)).toBeGreaterThan(now); await test.setNextBlockTimestamp({ timestamp: BigInt(Number(night) + 60) }); await test.mine({ blocks: 1 });
    const who = savers.map((p) => p.me); expect(who.length).toBeLessThanOrEqual(COUNT_AT_ONCE); const r = await sign(cho, { address: moon, abi: moonAbi, functionName: "count", args: [who] }); console.log("gas to count three and close:", r.gasUsed); expect(r.gasUsed).toBeLessThan(16_777_216n);
    expect(await read.readContract({ address: moon, abi: moonAbi, functionName: "night", args: [id] })).toMatchObject(before ? { left: before } : { state: 2, left: 0 });
    if (before) return; // Other people save here too, so the total waits for them.
    const side = await read.readContract({ address: moon, abi: moonAbi, functionName: "side", args: [id, GOES.wallet] }); expect(side).toMatchObject({ state: 1, people: 3 }); expect(side.request).not.toBe(zeroHash);
  }, 170_000);
});
