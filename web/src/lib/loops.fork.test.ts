import { type Abi, createPublicClient, createTestClient, createWalletClient, encodeDeployData, http, type Hash, type Hex, parseAbi } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import helperCode from "@/config/loop-helper.json";
import { erc20Abi } from "./abi";
import { inOther, leastFrom, type LoopQuote, ONE_CLICK, oneClickAbi, type Play, readQuote, salePrice, roomToSale, sideOf, SWAP_HELPER } from "./leverage";
import { changeLoop, keeperAbi, letHelper, limitsFor, LOOKS, LOOP_HELPER, loopRule, setRule, timesWith, toTimes } from "./loopKeep";
import { dropToSale } from "./multiply";
import { explain } from "./useTx";
import { COMPTROLLER, comptrollerAbi, LOOP_COINS, ONE, testTokenAbi, toUsd, VENUS, venusOracleAbi, vTokenAbi } from "./venus";

/**
 * Runs against the real Venus, on a private copy of BNB testnet that lives on this computer. The quotes come from Venus's own test service.
 * Off by default. With a Hardhat node forking BNB testnet: FORK_RPC=http://127.0.0.1:8546 npx vitest run loops.fork
 * Add FORK_LIVE=1 to use the contract that's really published instead of a fresh one.
 */
const url = process.env.FORK_RPC, LIVE = process.env.FORK_LIVE === "1" ? LOOP_HELPER : null, B = LOOP_COINS.BTC, U = VENUS.USDC;
type Any = Parameters<ReturnType<typeof createPublicClient>["simulateContract"]>[0];
describe.skipIf(!url)("loops on Venus's testnet contracts", () => {
  const net = { chain: bscTestnet, transport: http(url, { timeout: 60_000 }) }, read = createPublicClient(net), test = createTestClient({ ...net, mode: "hardhat" });
  const wallet = () => { const who = privateKeyToAccount(generatePrivateKey()); return { me: who.address, send: createWalletClient({ ...net, account: who }) }; };
  const { me, send } = wallet(), anyone = wallet();
  let clean: Hex, helper: Hex, price = 0n, loanPrice = 0n, sale = 0n;
  const run = async (call: unknown, by = { me, send }) => { await read.simulateContract({ ...(call as Any), account: by.me }); const r = await read.waitForTransactionReceipt({ hash: (await by.send.writeContract(call as never)) as Hash }); expect(r.status).toBe("success"); return r; };
  /** What the app's own server asks, with the helper as the one who gets the money when it's the one who sells. */
  const quoteFor = (to: Hex) => async (give: Play, get: Play, amount: bigint, fair: bigint): Promise<LoopQuote> => {
    const now = Number((await read.getBlock()).timestamp), q = new URLSearchParams({ chainId: "97", tokenInAddress: sideOf(give).underlying, tokenOutAddress: sideOf(get).underlying, exactAmountInMantissa: String(amount), type: "exact-in", slippagePercentage: "0.005", recipientAddress: to, refundAddress: to, shouldTransferToReceiver: "true", deadlineTimestampSecs: String(Math.max(now, Math.floor(Date.now() / 1000)) + 1200) });
    const x = readQuote(await (await fetch(`https://testnetapi.venus.io/find-swap?${q}`)).json(), amount);
    if (!x || x.out < leastFrom(fair)) throw new Error("no quote");
    return x;
  };
  const step = async (s: { call: unknown }, by = { me, send }) => run(typeof s.call === "function" ? await s.call(null) : s.call, by);
  const loop = async () => {
    const [[, tokens, , rate], [, , owed]] = await Promise.all([B, U].map((m) => read.readContract({ address: m.vToken, abi: vTokenAbi, functionName: "getAccountSnapshot", args: [me] })));
    const saved = (tokens * rate) / ONE, has = toUsd(saved, price), debt = toUsd(owed, loanPrice), room = roomToSale(price, salePrice(debt, 0n, saved, sale));
    return { saved, owed, has, debt, room, times: Number(has) / Number(has - debt) };
  };
  const look = async () => { const k = await read.readContract({ address: helper, abi: keeperAbi, functionName: "look", args: [me] }); return { why: LOOKS[k.why], most: k.most, room: Number(k.room) / 100 }; };
  const purse = (coin: Hex, who: Hex = me) => read.readContract({ address: coin, abi: erc20Abi, functionName: "balanceOf", args: [who] });
  const now = async () => { const l = await loop(); return { coin: "BTC" as const, has: l.has, debt: l.debt, price, loanPrice }; };

  beforeAll(async () => {
    clean = await test.snapshot();
    for (const who of [me, anyone.me]) await test.setBalance({ address: who, value: 10n * ONE });
    const at = await read.readContract({ address: COMPTROLLER, abi: comptrollerAbi, functionName: "oracle" }), cost = (v: Hex) => read.readContract({ address: at, abi: venusOracleAbi, functionName: "getUnderlyingPrice", args: [v] });
    [price, loanPrice] = await Promise.all([cost(B.vToken), cost(U.vToken)]);
    sale = (await read.readContract({ address: COMPTROLLER, abi: comptrollerAbi, functionName: "markets", args: [B.vToken] }))[3];
    helper = LIVE ?? (await read.waitForTransactionReceipt({ hash: await anyone.send.sendTransaction({ data: encodeDeployData({ abi: helperCode.abi as Abi, bytecode: helperCode.bytecode as Hex, args: [COMPTROLLER, SWAP_HELPER] }) }) })).contractAddress!;
    await run({ address: U.underlying, abi: testTokenAbi, functionName: "allocateTo", args: [me, 1000n * 10n ** 6n] });
    await run({ address: U.underlying, abi: erc20Abi, functionName: "approve", args: [ONE_CLICK, 100n * 10n ** 6n] });
    await run({ address: COMPTROLLER, abi: comptrollerAbi, functionName: "updateDelegate", args: [ONE_CLICK, true] });
  }, 170_000);
  afterAll(async () => { if (clean) await test.revert({ id: clean }); });

  it("opens at two times, then goes to other sizes and back in one transaction each", async () => {
    const put = 50n * 10n ** 6n, fair = inOther(put * 2n, loanPrice, price), ask = quoteFor(ONE_CLICK);
    await run({ address: ONE_CLICK, abi: oneClickAbi, functionName: "enterLeverageFromBorrow", args: [B.vToken, U.vToken, put, put, leastFrom(fair), (await ask("USDC", "BTC", put * 2n, fair)).data] });
    expect((await loop()).times).toBeCloseTo(2, 1);
    for (const goal of [2.8, 1.5, 2]) {
      const c = toTimes(await now(), goal)!, was = await loop(), had = await purse(U.underlying);
      expect(c.way).toBe(goal > was.times ? "more" : "less");
      await step(changeLoop("BTC", c, { price, loanPrice }, ask));
      const is = await loop();
      expect(is.times, `asked for ${goal}`).toBeCloseTo(goal, 1);
      expect(Math.abs(is.room! - dropToSale(is.times, Number(sale) / 1e18))).toBeLessThan(0.05);
      // What's theirs only shrinks by the swap's half percent. Whatever the sale brought in on top is in their wallet.
      const back = Number((await purse(U.underlying)) - had) / 1e6, lost = Number(was.has - was.debt - (is.has - is.debt)) / 1e18 - back, sold = (Number(c.amount) / (c.way === "more" ? 1e6 : 1e18)) * (c.way === "more" ? 1 : Number(price) / 1e18);
      expect(back).toBeGreaterThanOrEqual(0);
      expect(lost / sold).toBeGreaterThan(0.003); expect(lost / sold).toBeLessThan(0.0065);
    }
    expect(toTimes(await now(), (await loop()).times)).toBeNull();
  }, 170_000);

  it("the helper needs a rule and Venus's permission, and waits until the coin is close", async () => {
    const l = await loop(), limits = limitsFor(l.room)!;
    expect((await look()).why).toBe("NotWatched");
    await step(setRule(helper, "BTC", limits, 100));
    expect((await look()).why).toBe("NoPermission");
    await step(letHelper(helper));
    const k = await look();
    expect(k.why).toBe("Safe");
    expect(Math.abs(k.room - l.room!), "it counts the same distance as the screen").toBeLessThan(0.02);
    const r = loopRule(await read.readContract({ address: helper, abi: keeperAbi, functionName: "rules", args: [me] }))!;
    expect([r.coin, r.act, r.goal, r.maxLoss]).toEqual(["BTC", limits.act, limits.goal, 100]);
    expect(timesWith(r.goal, Number(sale) / 1e18)).toBeCloseTo(l.times, 2);
  }, 170_000);

  it("anyone can press it once it's close, and it brings the loop back to its size with Venus's own swap", async () => {
    // Nobody can move Venus's price on this copy, so the loan grows instead, and the rule is the one from two times.
    const ask = quoteFor(ONE_CLICK), goal = limitsFor(dropToSale(2, Number(sale) / 1e18))!;
    await step(changeLoop("BTC", toTimes(await now(), 3)!, { price, loanPrice }, ask));
    await step(setRule(helper, "BTC", goal, 100, true));
    const far = await loop(), mine = await purse(U.underlying), theirs = await purse(U.underlying, anyone.me);
    expect((await look()).why).toBe("Ready");
    let rounds = 0, gas = 0n;
    for (let k = await look(); k.why === "Ready" && rounds < 8; k = await look()) {
      // A second of interest makes the most a hair smaller, so nobody should ask for all of it.
      const sell = k.most - k.most / 1000n, q = await quoteFor(helper)("BTC", "USDC", sell, inOther(sell, price, loanPrice));
      gas = (await run({ address: helper, abi: keeperAbi, functionName: "trim", args: [me, sell, q.data] }, anyone)).gasUsed; rounds++;
    }
    const is = await loop();
    console.log(`from ${far.times.toFixed(2)} to ${is.times.toFixed(2)} times in ${rounds} rounds, ${gas} gas for one`);
    expect(rounds).toBeGreaterThan(0); expect(rounds).toBeLessThan(8);
    expect((await look()).why).toBe("Safe");
    expect(is.times).toBeGreaterThan(1.98); expect(is.times).toBeLessThan(2.06);
    // All of it paid back the loan: nothing went to a wallet, and nothing stayed behind.
    expect(await purse(U.underlying)).toBe(mine); expect(await purse(U.underlying, anyone.me)).toBe(theirs);
    for (const coin of [B.underlying, U.underlying]) expect(await purse(coin, helper)).toBe(0n);
    const sold = Number(far.has - is.has) / 1e18, lost = Number(far.has - far.debt - (is.has - is.debt)) / 1e18;
    expect(lost / sold).toBeLessThan(0.0065);
  }, 170_000);

  it("lends less for a while after a fast fall, even when the price is back, and says it in these words", async () => {
    const was = await test.snapshot(), admin = await read.readContract({ address: COMPTROLLER, abi: parseAbi(["function admin() view returns (address)"]), functionName: "admin" });
    const at = await read.readContract({ address: COMPTROLLER, abi: comptrollerAbi, functionName: "oracle" }), main = (await read.readContract({ address: at, abi: parseAbi(["struct C { address asset; address[3] oracles; bool[3] on; bool cached; }", "function getTokenConfig(address) view returns (C)"]), functionName: "getTokenConfig", args: [B.underlying] })).oracles[0];
    await test.impersonateAccount({ address: admin }); await test.setBalance({ address: admin, value: 10n * ONE });
    const asAdmin = createWalletClient({ ...net, account: admin }), set = async (p: bigint) => read.waitForTransactionReceipt({ hash: await asAdmin.writeContract({ address: main, abi: parseAbi(["function setDirectPrice(address,uint256)"]), functionName: "setDirectPrice", args: [B.underlying, p] }) });
    const ask = quoteFor(ONE_CLICK), power = async () => (await read.readContract({ address: COMPTROLLER, abi: comptrollerAbi, functionName: "getBorrowingPower", args: [me] }))[1];
    await step(changeLoop("BTC", toTimes(await now(), 1.5)!, { price, loanPrice }, ask));
    const before = await power();
    await set((price * 80n) / 100n); await step(changeLoop("BTC", { way: "less", amount: 10n ** 11n }, { price: (price * 80n) / 100n, loanPrice }, ask)); await set(price);
    // The price is back, but what Venus lends isn't: it counts the coin at its lowest recent price.
    expect(Number(await power()) / Number(before)).toBeLessThan(0.75);
    const c = await (changeLoop("BTC", toTimes(await now(), 3.3)!, { price, loanPrice }, ask).call as (x: null) => Promise<unknown>)(null);
    expect(explain(await run(c).then(() => null, (e: unknown) => e))).toMatch(/^Venus won’t lend that much right now\. After a fast price move/);
    await test.stopImpersonatingAccount({ address: admin }); await test.revert({ id: was });
  }, 170_000);

  it("refuses a quote made out to somebody else", async () => {
    await step(changeLoop("BTC", toTimes(await now(), 3)!, { price, loanPrice }, quoteFor(ONE_CLICK)));
    const { why, most } = await look(), sell = most - most / 1000n, q = await quoteFor(anyone.me)("BTC", "USDC", sell, inOther(sell, price, loanPrice));
    expect(why).toBe("Ready");
    await expect(run({ address: helper, abi: keeperAbi, functionName: "trim", args: [me, sell, q.data] }, anyone)).rejects.toThrow(/CostsTooMuch|SwapFailed/);
  }, 170_000);
});
