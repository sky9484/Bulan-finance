import { type Abi, type Address, createPublicClient, createTestClient, createWalletClient, encodeDeployData, type Hash, type Hex, http, parseAbi, zeroHash } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import built from "@/config/private-contracts.json";
import { erc20Abi, mockUsdtAbi, vaultAbi } from "./abi";
import { deployment } from "./deployment";
import { RULES } from "./publishing";
import { ACL, PUBLISHED, sealedAbi, toPlain, vaultDeskAbi } from "./sealed";

/**
 * The private vault beside our own published vault, our sealed USDT and Zama's own contracts, on a private copy of BNB testnet that lives
 * on this computer. Zama can't open anything made on a copy, so this goes as far as asking it to. The last step has its own tests in
 * /confidential. Nothing here reaches the public chain.
 * Off by default. With a Hardhat node forking BNB testnet: FORK_RPC=http://127.0.0.1:8546 npx vitest run pvault.fork
 * Add FORK_LIVE=1 to use the desk that's really published instead of a fresh one, while its first batch is still empty.
 */
const url = process.env.FORK_RPC, LIVE = process.env.FORK_LIVE === "1" ? PUBLISHED?.vault : null, E = 10n ** 18n, MAX = 2n ** 256n - 1n;
const own = parseAbi(["function confidentialTransferAndCall(address to, bytes32 amount, bytes data) returns (bytes32)", "function isAllowedForDecryption(bytes32 handle) view returns (bool)"]);
type Any = Parameters<ReturnType<typeof createPublicClient>["simulateContract"]>[0];
describe.skipIf(!url || !PUBLISHED)("the private vault beside our testnet contracts", () => {
  const net = { chain: bscTestnet, transport: http(url, { timeout: 60_000 }) }, read = createPublicClient(net), test = createTestClient({ ...net, mode: "hardhat" }), money = PUBLISHED!.money;
  const people = Array.from({ length: 3 }, () => { const account = privateKeyToAccount(generatePrivateKey()); return { me: account.address, wallet: createWalletClient({ ...net, account }) }; }), [ann, ben, cho] = people;
  let clean: Hex, launch: Address, shares: Address, desk: Address, gas = 0n;
  const sign = async (p: (typeof people)[number], call: unknown) => { await read.simulateContract({ ...(call as Any), account: p.me }); const r = await read.waitForTransactionReceipt({ hash: (await p.wallet.writeContract(call as never)) as Hash }); expect(r.status).toBe("success"); return r; };
  const sealedOf = (token: Address, who: Address) => read.readContract({ address: token, abi: sealedAbi, functionName: "confidentialBalanceOf", args: [who] });
  /** Sends everything sealed in one go. That needs no new encryption, so it works on a copy. */
  const order = async (p: (typeof people)[number], token: Address) => sign(p, { address: token, abi: own, functionName: "confidentialTransferAndCall", args: [desk, await sealedOf(token, p.me), "0x"] });
  const batch = async (id: bigint) => (await read.readContract({ address: desk, abi: vaultDeskAbi, functionName: "batch", args: [id] }))[0];

  beforeAll(async () => {
    clean = await test.snapshot();
    for (const p of people) { await test.setBalance({ address: p.me, value: 5n * E }); await sign(p, { address: deployment.stable, abi: mockUsdtAbi, functionName: "faucet" }); }
    if (LIVE) { [shares, desk] = [LIVE.shares, LIVE.desk]; return; }
    const { abi, bytecode } = built.PrivateVaultLaunch;
    const r = await read.waitForTransactionReceipt({ hash: await ann.wallet.sendTransaction({ data: encodeDeployData({ abi: abi as Abi, bytecode: bytecode as Hex, args: [deployment.vault, money, "Sealed Stablecoin Vault", "sVault", RULES.window, RULES.patience, RULES.minOrders, RULES.minOrder] }) }) });
    launch = r.contractAddress!; gas = r.gasUsed;
    [shares, desk] = (await Promise.all(["shares", "desk"].map((functionName) => read.readContract({ address: launch, abi: abi as Abi, functionName })))) as [Address, Address];
  }, 170_000);
  afterAll(async () => { if (clean) await test.revert({ id: clean }); });

  it("is published in one transaction, for the price the page names", () => { console.log("gas to publish:", gas); expect(gas).toBeLessThan(7_000_000n); });
  it("knows our vault, our sealed USDT and the price of a share", async () => {
    const [vault, coin, price, one] = await Promise.all([read.readContract({ address: desk, abi: parseAbi(["function vault() view returns (address)"]), functionName: "vault" }), read.readContract({ address: desk, abi: parseAbi(["function money() view returns (address)"]), functionName: "money" }), read.readContract({ address: desk, abi: vaultDeskAbi, functionName: "priceNow" }), read.readContract({ address: deployment.vault, abi: vaultAbi, functionName: "convertToAssets", args: [10n ** 24n] })]);
    expect([vault, coin].map((x) => x.toLowerCase())).toEqual([deployment.vault, money].map((x) => x.toLowerCase()));
    expect(price).toBeGreaterThan(9n * 10n ** 11n); expect(one / 10n ** 6n - price).toBeGreaterThanOrEqual(0n); expect(one / 10n ** 6n - price).toBeLessThan(3n);
  });
  it("takes sealed orders both ways, with Zama's own contracts doing the sums", async () => {
    for (const [p, amount] of [[ann, 900n], [ben, 300n]] as const) { await sign(p, { address: deployment.stable, abi: erc20Abi, functionName: "approve", args: [money, amount * E] }); await sign(p, { address: money, abi: sealedAbi, functionName: "wrap", args: [p.me, amount * E] }); }
    // Cho already holds plain shares of the vault, and seals some of them.
    await sign(cho, { address: deployment.stable, abi: erc20Abi, functionName: "approve", args: [deployment.vault, 1_000n * E] }); await sign(cho, { address: deployment.vault, abi: vaultAbi, functionName: "deposit", args: [1_000n * E, cho.me] });
    const raw = toPlain(700_000_000n, 24); await sign(cho, { address: deployment.vault, abi: erc20Abi, functionName: "approve", args: [shares, MAX] }); await sign(cho, { address: shares, abi: sealedAbi, functionName: "wrap", args: [cho.me, raw] });
    expect(await read.readContract({ address: deployment.vault, abi: erc20Abi, functionName: "balanceOf", args: [shares] })).toBe(raw);
    await order(ann, money); await order(ben, money); await order(cho, shares);
    expect(await batch(1n)).toMatchObject({ wallets: 3, goingIn: 2, goingOut: 1, state: 0 });
  }, 170_000);
  it("lets one person leave and come back", async () => {
    const back = { address: desk, abi: vaultDeskAbi, functionName: "takeBack" };
    await sign(ben, back); expect(await batch(1n)).toMatchObject({ wallets: 2, goingIn: 1 });
    await order(ben, money); expect(await batch(1n)).toMatchObject({ wallets: 3, goingIn: 2 });
  }, 170_000);
  it("closes for anyone after five minutes, and asks Zama for one figure on each side", async () => {
    const close = { address: desk, abi: vaultDeskAbi, functionName: "close" } as const;
    await expect(sign(ben, close)).rejects.toThrow(/StillOpen/);
    await test.increaseTime({ seconds: RULES.window + 1 }); await test.mine({ blocks: 1 });
    console.log("gas to close:", (await sign(ben, close)).gasUsed);
    const opens = await read.readContract({ address: desk, abi: vaultDeskAbi, functionName: "toOpen", args: [1n] });
    for (const h of opens) { expect(h).not.toBe(zeroHash); expect(await read.readContract({ address: ACL, abi: own, functionName: "isAllowedForDecryption", args: [h] })).toBe(true); }
    // Nobody's own order was opened along the way.
    for (const p of people) { const [here, a, b] = await read.readContract({ address: desk, abi: vaultDeskAbi, functionName: "orderOf", args: [1n, p.me] }); expect(here).toBe(true); for (const h of [a, b]) if (h !== zeroHash) expect(await read.readContract({ address: ACL, abi: own, functionName: "isAllowedForDecryption", args: [h] })).toBe(false); }
  }, 170_000);
  it("won't finish on somebody's word, without Zama's proof", async () => {
    for (const proof of ["0x", `0x00${"11".repeat(65)}`] as Hex[]) await expect(sign(ann, { address: desk, abi: vaultDeskAbi, functionName: "finish", args: [1n, 500_000_000n, proof, 0n, proof] })).rejects.toThrow();
    await expect(sign(ann, { address: desk, abi: vaultDeskAbi, functionName: "claim", args: [1n, ann.me] })).rejects.toThrow(/NotReady/);
  }, 170_000);
});
