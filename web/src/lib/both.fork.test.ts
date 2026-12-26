import { type Abi, createPublicClient, createTestClient, createWalletClient, encodeDeployData, http, type Hash, type Hex, parseEventLogs } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import code from "@/config/both-sides.json";
import { erc20Abi, mockUsdtAbi, oracleAbi, routerAbi, vaultAbi } from "./abi";
import { BOTH, bothAbi, bothArgs, defiOf, outSteps, putSteps, shiftSteps, splitOf, toCross, unitsFor, worthAt } from "./both";
import { deployment } from "./deployment";
import { withSlippage } from "./format";
import { newOrderId } from "./orders";
import type { ReceiptsResult } from "./receipts";
import { sharesFor, worthOf } from "./vaults";

/**
 * Both Sides against our own published vault and funds, on a private copy of BNB testnet that lives on this computer. It signs the very
 * steps the page makes. Nothing here reaches the public chain.
 * Off by default. With a Hardhat node forking BNB testnet: FORK_RPC=http://127.0.0.1:8546 npx vitest run both.fork
 * Add FORK_LIVE=1 to use the contract that's really published instead of a fresh one.
 */
const url = process.env.FORK_RPC, LIVE = process.env.FORK_LIVE === "1" && !!BOTH, E = 10n ** 18n;
type Any = Parameters<ReturnType<typeof createPublicClient>["simulateContract"]>[0];
describe.skipIf(!url)("Both Sides on our testnet contracts", () => {
  const net = { chain: bscTestnet, transport: http(url, { timeout: 60_000 }) }, read = createPublicClient(net), test = createTestClient({ ...net, mode: "hardhat" });
  const who = privateKeyToAccount(generatePrivateKey()), me = who.address, wallet = createWalletClient({ ...net, account: who }), fund = deployment.funds.find((f) => f.key === "money-market")!;
  const vault = { address: deployment.vault, abi: vaultAbi } as const, usdt = { address: deployment.stable, abi: erc20Abi } as const, units = { address: fund.share, abi: erc20Abi } as const;
  let clean: Hex, both: Hex, born = 0, gas = 0n, nav = 0n, fee = 0;
  const sign = async (call: unknown) => { await read.simulateContract({ ...(call as Any), account: me }); const r = await read.waitForTransactionReceipt({ hash: (await wallet.writeContract(call as never)) as Hash }); expect(r.status).toBe("success"); return r; };
  /** Signs a list of steps the way the page does, one after another. */
  const signAll = async (steps: ReturnType<typeof putSteps>) => { let last; for (const s of steps) last = await sign(s.call); return last!; };
  const now = async () => {
    const [total, supply, shares, mine, cash] = await Promise.all([read.readContract({ ...vault, functionName: "totalAssets" }), read.readContract({ address: deployment.vault, abi: erc20Abi, functionName: "totalSupply" }), read.readContract({ ...vault, functionName: "balanceOf", args: [me] }), read.readContract({ ...units, functionName: "balanceOf", args: [me] }), read.readContract({ ...usdt, functionName: "balanceOf", args: [me] })]);
    return { total, supply, shares, units: mine, cash, inVault: worthOf(shares, total, supply), inFund: worthAt(mine, nav) };
  };
  const left = async () => [await read.readContract({ ...usdt, functionName: "balanceOf", args: [both] }), await read.readContract({ ...vault, functionName: "balanceOf", args: [both] }), await read.readContract({ ...units, functionName: "balanceOf", args: [both] })];

  beforeAll(async () => {
    clean = await test.snapshot();
    await test.setBalance({ address: me, value: 5n * E });
    if (LIVE) { both = BOTH!; gas = 0n; born = Number(await read.getBlockNumber()); }
    else {
      const r = await read.waitForTransactionReceipt({ hash: await wallet.sendTransaction({ data: encodeDeployData({ abi: code.abi as Abi, bytecode: code.bytecode as Hex, args: bothArgs() }) }) });
      both = r.contractAddress!; gas = r.gasUsed; born = Number(r.blockNumber);
    }
    await sign({ address: deployment.stable, abi: mockUsdtAbi, functionName: "faucet" });
    nav = await read.readContract({ address: fund.oracle, abi: oracleAbi, functionName: "latestNav" });
    fee = Number(await read.readContract({ address: fund.router, abi: routerAbi, functionName: "feeBps" }));
  }, 170_000);
  afterAll(async () => { if (clean) await test.revert({ id: clean }); });

  it("costs less than a thousandth of a BNB or so to publish", () => { console.log("gas to publish:", gas); expect(gas).toBeLessThan(1_200_000n); });
  it("splits one deposit 60/40 with the steps the page makes, for someone new, and keeps nothing", async () => {
    const was = await now(), all = 1000n * E, { vault: a, fund: b } = splitOf(all, 60), buys = unitsFor(b, nav, fee);
    const steps = putSteps({ both, fund, vault: a, money: b, minShares: withSlippage(sharesFor(a, was.total, was.supply)), minUnits: withSlippage(buys.units), allowed: 0n, listed: false });
    expect(steps.map((s) => s.label)).toEqual(["Pass the demo check", "Approve 1,000.00 test USDT", "Split it"]);
    const r = await signAll(steps), is = await now(), [bought] = parseEventLogs({ abi: bothAbi, logs: r.logs, eventName: "Bought" });
    expect(was.cash - is.cash).toBe(all); expect(is.units).toBe(buys.units); expect(a - is.inVault).toBeLessThan(10n);
    expect(bought.args).toMatchObject({ investor: me, fund: fund.router, amount: b, fee: buys.fee, units: buys.units, nav, fromVault: false });
    expect(await left()).toEqual([0n, 0n, 0n]); expect(await read.readContract({ ...usdt, functionName: "allowance", args: [me, both] })).toBe(0n);
    expect(defiOf(is.inVault, is.inFund)).toBe(60);
  });
  it("changes the split to 30/70 in one go", async () => {
    const was = await now(), cross = toCross(was.inVault, was.inFund, 30), shares = sharesFor(cross, was.total, was.supply), money = worthOf(shares, was.total, was.supply), buys = unitsFor(money, nav, fee);
    expect(cross).toBeGreaterThan(290n * E);
    const steps = shiftSteps({ both, fund, shares, minUnits: withSlippage(buys.units), allowed: 0n, listed: true });
    expect(steps.map((s) => s.label)).toEqual([expect.stringMatching(/^Approve [\d.,]+ vault shares$/), "Move it to the Money Market Fund"]);
    await signAll(steps);
    const is = await now(); expect(is.cash).toBe(was.cash); expect(defiOf(is.inVault, is.inFund)).toBe(30); expect(await left()).toEqual([0n, 0n, 0n]);
  });
  it("takes half of everything out: the vault pays at once, and the units wait for the trustee", async () => {
    const was = await now(), id = newOrderId(), steps = outSteps({ me, shares: was.shares / 2n, funds: [{ fund, units: was.units / 2n, id }] });
    await signAll(steps);
    const is = await now(); expect(is.cash).toBeGreaterThan(was.cash + (was.inVault * 49n) / 100n); expect(was.units - is.units).toBe(was.units / 2n);
    // Until it's paid, the units can come back.
    await sign({ address: fund.router, abi: routerAbi, functionName: "cancelRedemption", args: [id] }); expect((await now()).units).toBe(was.units);
  });
  it("shows every part of it under Activity, whether its address is in the code or not", async () => {
    vi.stubEnv("NEXT_PUBLIC_BSC_TESTNET_RPC", url!); vi.resetModules();
    vi.doMock("./deployment", async (orig) => { const m = await orig<typeof import("./deployment")>(); return { ...m, deployment: { ...m.deployment, deployBlock: born } }; });
    const { GET } = await import("@/app/api/receipts/route"), look = async (more: string) => { const r = await GET(new Request(`http://localhost/api/receipts?address=${me}${more}`)), b = (await r.json()) as ReceiptsResult; return { status: r.status, lines: b.receipts?.map((x) => [x.kind, x.product]) }; };
    const own = [["RedemptionCancelled", "Money Market Fund"], ["RedemptionRequested", "Money Market Fund"], ["Withdraw", "Stablecoin Vault"]], put = ["Deposit", "Stablecoin Vault"];
    const all = (await look(`&both=${both}`)).lines; expect(all.slice(0, 4)).toEqual([...own, ["Moved", "Money Market Fund"]]); expect(all.slice(4).sort()).toEqual([["Bought", "Money Market Fund"], put]);
    // The published one is in the code, so Activity finds it without being told where it is.
    expect((await look("")).lines).toEqual(LIVE ? all : [...own, put]); expect((await look("&both=0x12")).status).toBe(400);
    vi.doUnmock("./deployment"); vi.unstubAllEnvs(); vi.resetModules();
  }, 170_000);
  it("undoes both halves when either one can't go through", async () => {
    const was = await now(), all = 100n * E;
    await sign({ ...usdt, functionName: "approve", args: [both, all] });
    const ask = (minShares: bigint, minUnits: bigint, router = fund.router) => read.simulateContract({ address: both, abi: bothAbi, functionName: "put", args: [60n * E, minShares, router, 40n * E, minUnits], account: me });
    await expect(ask(0n, 10n ** 30n)).rejects.toThrow(/Slippage/); await expect(ask(10n ** 40n, 0n)).rejects.toThrow(/TooFewShares/); await expect(ask(0n, 0n, me)).rejects.toThrow(/NotOneOfOurs/);
    expect(await now()).toMatchObject({ cash: was.cash, shares: was.shares, units: was.units });
    // Eight days on, nobody has signed a new price. The fund says no, so the vault half doesn't happen either.
    await test.increaseTime({ seconds: 8 * 86_400 }); await test.mine({ blocks: 1 });
    await expect(ask(0n, 0n)).rejects.toThrow(/StaleNav/);
    const only = await read.simulateContract({ address: both, abi: bothAbi, functionName: "put", args: [100n * E, 0n, fund.router, 0n, 0n], account: me }); expect(100n * E - worthOf(only.result[0], was.total, was.supply)).toBeLessThan(10n);
  });
});
