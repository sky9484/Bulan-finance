import { createPublicClient, createTestClient, createWalletClient, http, type Hash } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";
import { beforeAll, describe, expect, it } from "vitest";
import { erc20Abi, mockUsdtAbi } from "./abi";
import { deployment } from "./deployment";
import { FACTORY3, factory3Abi, FEE, heldFrom, MANAGER, managerAbi, pool3Abi, putIn, shownPrice, snap, startAt, T0, T1, takeFees, takeOut, testTrade, ticksOf, which } from "./pool3";
import { beside, sqrtAt } from "./range";

/**
 * Runs against PancakeSwap's real contracts, on a private copy of BNB testnet that lives on this computer.
 * Off by default. With a Hardhat node forking BNB testnet: FORK_RPC=http://127.0.0.1:8546 npx vitest run pool3.fork
 */
const url = process.env.FORK_RPC, ONE = 10n ** 18n, MAX128 = 2n ** 128n - 1n;
describe.skipIf(!url)("a real position on PancakeSwap's testnet contracts", () => {
  const net = { chain: bscTestnet, transport: http(url, { timeout: 60_000 }) }, read = createPublicClient(net), who = privateKeyToAccount(generatePrivateKey()), me = who.address, send = createWalletClient({ ...net, account: who }), test = createTestClient({ ...net, mode: "hardhat" });
  // A throwaway wallet, made for this run only. The famous test accounts have code of their own on the real testnet.
  let id = 0n, spent = 0n;
  const done = async (hash: Hash) => { const r = await read.waitForTransactionReceipt({ hash }); expect(r.status).toBe("success"); spent += r.gasUsed * r.effectiveGasPrice; return r; };
  const later = async () => (await read.getBlock()).timestamp + 1200n;
  const usdt = () => read.readContract({ address: deployment.stable, abi: erc20Abi, functionName: "balanceOf", args: [me] });
  const bundle = (args: `0x${string}`[], value = 0n) => read.simulateContract({ address: MANAGER, abi: managerAbi, functionName: "multicall", args: [args], value, account: me } as never).then(() => send.writeContract({ address: MANAGER, abi: managerAbi, functionName: "multicall", args: [args], value } as never));
  const pool = () => read.readContract({ address: FACTORY3, abi: factory3Abi, functionName: "getPool", args: [T0, T1, FEE] });
  const sqrt = async () => (await read.readContract({ address: await pool(), abi: pool3Abi, functionName: "slot0" }))[0];
  const position = async () => {
    const p = await read.readContract({ address: MANAGER, abi: managerAbi, functionName: "positions", args: [id] });
    const { result } = await read.simulateContract({ address: MANAGER, abi: managerAbi, functionName: "collect", args: [{ tokenId: id, recipient: me, amount0Max: MAX128, amount1Max: MAX128 }], account: me });
    return heldFrom(id, p[5], p[6], p[7], await sqrt(), result);
  };
  const range = { lo: snap(410), hi: snap(545) };

  beforeAll(async () => {
    await test.setBalance({ address: me, value: 5n * ONE });
    if ((await usdt()) < 1000n * ONE) await done(await send.writeContract({ address: deployment.stable, abi: mockUsdtAbi, functionName: "faucet" }));
  }, 60_000);

  it("opens the pool if nobody has, puts both coins in and sends spare BNB back", async () => {
    const at = await pool(), open = !/^0x0+$/.test(at), now = open ? await sqrt() : startAt(454), [lo, hi] = ticksOf(range);
    const bnb = ONE / 2n, other = beside(bnb, which("bnb"), now, sqrtAt(lo), sqrtAt(hi))!, before = await read.getBalance({ address: me });
    spent = 0n;
    await done(await send.writeContract({ address: deployment.stable, abi: erc20Abi, functionName: "approve", args: [MANAGER, other] }));
    // More BNB than fits, on purpose.
    await done(await bundle(putIn({ me, bnb, usdt: other, now, open, range, slip: 1, until: await later() }), bnb));
    const n = await read.readContract({ address: MANAGER, abi: managerAbi, functionName: "balanceOf", args: [me] });
    id = await read.readContract({ address: MANAGER, abi: managerAbi, functionName: "tokenOfOwnerByIndex", args: [me, n - 1n] });
    const h = await position();
    expect(h.inRange).toBe(true);
    expect(h.range.lo).toBeCloseTo(range.lo, 6);
    expect(Math.abs(Number(h.bnb - bnb))).toBeLessThan(1e6);
    expect(Math.abs(Number(h.usdt - other))).toBeLessThan(1e6);
    expect(before - (await read.getBalance({ address: me })) - spent).toBeLessThanOrEqual(bnb);
    expect(shownPrice(await sqrt())).toBeGreaterThan(range.lo);
  }, 60_000);

  it("earns a fee on a trade, and collects it as plain BNB", async () => {
    await done(await send.writeContract(testTrade(me, ONE / 100n, 1n, await later()) as never));
    const h = await position();
    // A quarter of a percent of 0.01 BNB, less PancakeSwap's own cut.
    expect(h.feeBnb > 0n && h.feeBnb <= ONE / 40_000n).toBe(true);
    const before = await read.getBalance({ address: me });
    spent = 0n;
    await done(await bundle(takeFees(me, h)));
    expect((await read.getBalance({ address: me })) + spent - before).toBe(h.feeBnb);
    expect((await position()).feeBnb).toBe(0n);
  }, 60_000);

  it("takes it all out to the same wallet and closes the position", async () => {
    const h = await position(), bnb = await read.getBalance({ address: me }), had = await usdt();
    spent = 0n;
    await done(await bundle(takeOut({ me, h, now: await sqrt(), slip: 1, until: await later() })));
    expect((await read.getBalance({ address: me })) + spent - bnb).toBe(h.bnb + h.feeBnb);
    expect((await usdt()) - had).toBe(h.usdt + h.feeUsdt);
    await expect(read.readContract({ address: MANAGER, abi: managerAbi, functionName: "positions", args: [id] })).rejects.toThrow();
  }, 60_000);
});
