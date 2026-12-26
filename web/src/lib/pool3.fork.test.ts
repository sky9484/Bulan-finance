import { createPublicClient, createTestClient, createWalletClient, encodeDeployData, http, type Hash, type Hex, type TransactionReceipt } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import helperCode from "@/config/range-helper.json";
import { erc20Abi, mockUsdtAbi } from "./abi";
import { deployment } from "./deployment";
import { handMove, helpedMove, startWatching } from "./moveRange";
import { addMore, bnbIn, COINS3, FACTORY3, factory3Abi, FIRST, type Held, heldFrom, isBnb, MANAGER, managerAbi, moveCost, newId, type Pair, pairOf, pool3Abi, putIn, ROUTER3, shownPrice, snap, startAt, takeFees, takeOut, ticksOf, tokensOf, trade, which } from "./pool3";
import { around, beside, sqrtAt } from "./range";
import { HELPER, helperAbi, spotOf, WHY } from "./ranges";
import { testTokenAbi } from "./venus";

/**
 * Runs against PancakeSwap's real contracts, on a private copy of BNB testnet that lives on this computer.
 * Off by default. With a Hardhat node forking BNB testnet: FORK_RPC=http://127.0.0.1:8546 npx vitest run pool3.fork
 * Add FORK_LIVE=1 to use the helper that's really published instead of a fresh one.
 */
const url = process.env.FORK_RPC, LIVE = process.env.FORK_LIVE === "1" ? HELPER : null, ONE = 10n ** 18n, MAX128 = 2n ** 128n - 1n;
type Any = Parameters<ReturnType<typeof createPublicClient>["simulateContract"]>[0];
describe.skipIf(!url)("real positions on PancakeSwap's testnet contracts", () => {
  const net = { chain: bscTestnet, transport: http(url, { timeout: 60_000 }) }, read = createPublicClient(net), test = createTestClient({ ...net, mode: "hardhat" });
  // Throwaway wallets, made for this run only. The famous test accounts have code of their own on the real testnet.
  const wallet = () => { const who = privateKeyToAccount(generatePrivateKey()); return { me: who.address, send: createWalletClient({ ...net, account: who }) }; };
  const { me, send } = wallet(), crowd = wallet();
  let spent = 0n, clean: Hex;
  const done = async (hash: Hash): Promise<TransactionReceipt> => { const r = await read.waitForTransactionReceipt({ hash }); expect(r.status).toBe("success"); spent += r.gasUsed * r.effectiveGasPrice; return r; };
  const run = async (call: unknown, by = { me, send }) => { await read.simulateContract({ ...(call as Any), account: by.me }); return done(await by.send.writeContract(call as never)); };
  const later = async () => (await read.getBlock()).timestamp + 1200n;
  const holds = (coin: Pair["a"], who = me) => (isBnb(coin) ? read.getBalance({ address: who }) : read.readContract({ address: coin.address, abi: erc20Abi, functionName: "balanceOf", args: [who] }));
  const bundle = (args: Hex[], value = 0n) => run({ address: MANAGER, abi: managerAbi, functionName: "multicall", args: [args], value });
  const poolOf = (p: Pair) => read.readContract({ address: FACTORY3, abi: factory3Abi, functionName: "getPool", args: [...tokensOf(p), p.fee] });
  const sqrt = async (p: Pair) => { const at = await poolOf(p); return /^0x0+$/.test(at) ? null : (await read.readContract({ address: at, abi: pool3Abi, functionName: "slot0" }))[0]; };
  const position = async (id: bigint, p: Pair): Promise<Held> => {
    const x = await read.readContract({ address: MANAGER, abi: managerAbi, functionName: "positions", args: [id] });
    const { result } = await read.simulateContract({ address: MANAGER, abi: managerAbi, functionName: "collect", args: [{ tokenId: id, recipient: me, amount0Max: MAX128, amount1Max: MAX128 }], account: me });
    return heldFrom(id, p, x[5], x[6], x[7], (await sqrt(p))!, result);
  };
  const allow = (coin: Pair["a"], to: Hex, amount: bigint, by = { me, send }) => (isBnb(coin) ? null : run({ address: coin.address, abi: erc20Abi, functionName: "approve", args: [to, amount] }, by));
  /** Put this much of `a` in, with whatever goes beside it. */
  const open = async (pair: Pair, a: bigint, price: number, percent: number, by = { me, send }) => {
    const at = await sqrt(pair), now = at ?? startAt(pair, price), s = snap(pair), wide = around(shownPrice(pair, now), percent), range = { lo: s(wide.lo), hi: s(wide.hi) }, [lo, hi] = ticksOf(pair, range);
    const b = beside(a, which(pair, "a"), now, sqrtAt(lo), sqrtAt(hi))!;
    await allow(pair.a, MANAGER, a, by); await allow(pair.b, MANAGER, b, by);
    const r = await run({ address: MANAGER, abi: managerAbi, functionName: "multicall", args: [putIn({ me: by.me, pair, a, b, now, open: at !== null, range, slip: 1, until: await later() })], value: bnbIn(pair, { a, b }) }, by);
    return { id: newId(r)!, a, b, range };
  };
  /** Somebody else trades until the price has gone where we want it. */
  const push = async (pair: Pair, from: "a" | "b", until: (h: Held) => boolean, id: bigint, amount: bigint) => {
    for (let i = 0; i < 12 && !until(await position(id, pair)); i++) { await allow(pair[from], ROUTER3, amount, crowd); await run(trade(pair, from, crowd.me, amount, 1n, await later()), crowd); }
    expect(until(await position(id, pair))).toBe(true);
  };
  /** Everyone else's money at work in the pool, which is all a move can trade with once its own is out. */
  const others = async (h: Held, pool: Hex) => (await read.readContract({ address: pool, abi: pool3Abi, functionName: "liquidity" })) - (h.inRange ? h.liquidity : 0n);
  const steps = async (list: ReturnType<typeof handMove>) => { let last: TransactionReceipt | null = null; for (const s of list) last = await run(typeof s.call === "function" ? await s.call(last) : s.call); return last!; };
  const wait = async (seconds: number) => { await test.increaseTime({ seconds }); await test.mine({ blocks: 1 }); };

  beforeAll(async () => {
    clean = await test.snapshot();
    for (const who of [me, crowd.me]) await test.setBalance({ address: who, value: 500n * ONE });
    const deep = wallet();
    await test.setBalance({ address: deep.me, value: 500n * ONE });
    for (const by of [{ me, send }, crowd, deep]) { await run({ address: deployment.stable, abi: mockUsdtAbi, functionName: "faucet" }, by); await run({ address: COINS3.USDC.address, abi: testTokenAbi, functionName: "allocateTo", args: [by.me, 1_000_000n * 10n ** 6n] }, by); }
    // Somebody else keeps the pool filled, as in a real one. In a thin pool one trade can send the price off the scale.
    await open(FIRST, 6n * ONE, 454, 150, deep);
  }, 170_000);
  afterAll(async () => { await test.revert({ id: clean }); });

  it("opens a position, earns a fee, collects it as plain BNB and takes everything out again", async () => {
    const p = await open(FIRST, ONE / 2n, 454, 20), h = await position(p.id, FIRST);
    expect(h.inRange).toBe(true);
    expect(h.range.lo / p.range.lo).toBeCloseTo(1, 6);
    expect(Math.abs(Number(h.a - p.a)) < 1e6 && Math.abs(Number(h.b - p.b)) < 1e6).toBe(true);
    await run(trade(FIRST, "a", me, ONE / 100n, 1n, await later()));
    const f = await position(p.id, FIRST);
    expect(f.feeA > 0n && f.feeA <= ONE / 40_000n).toBe(true);
    let had = await holds(COINS3.BNB); spent = 0n;
    await bundle(takeFees(me, f));
    expect((await holds(COINS3.BNB)) + spent - had).toBe(f.feeA);
    const now = await position(p.id, FIRST), usdt = await holds(COINS3.USDT);
    had = await holds(COINS3.BNB); spent = 0n;
    await bundle(takeOut({ me, h: now, now: now.now, slip: 1, until: await later() }));
    expect((await holds(COINS3.BNB)) + spent - had).toBe(now.a + now.feeA);
    expect((await holds(COINS3.USDT)) - usdt).toBe(now.b + now.feeB);
    await expect(read.readContract({ address: MANAGER, abi: managerAbi, functionName: "positions", args: [p.id] })).rejects.toThrow();
  }, 170_000);

  // Two dollars, one with 18 decimals and one with 6, and no BNB in it. Nobody has this pool on testnet, so it's opened here.
  const dollars = pairOf(COINS3.USDC, COINS3.USDT, 100);
  it("creates a new pool for two coins and trades in it", async () => {
    expect(await sqrt(dollars)).toBeNull();
    const p = await open(dollars, 200n * 10n ** 6n, 1, 0.5), h = await position(p.id, dollars);
    expect(shownPrice(dollars, h.now)).toBeCloseTo(1, 4);
    expect(Number(h.b) / 1e18).toBeGreaterThan(195);
    const usdc = await holds(COINS3.USDC), usdt = await holds(COINS3.USDT);
    await bundle(takeOut({ me, h, now: h.now, slip: 1, until: await later() }));
    expect([(await holds(COINS3.USDC)) - usdc, (await holds(COINS3.USDT)) - usdt]).toEqual([h.a, h.b]);
  }, 170_000);

  it("moves a range by hand after the price has left it, whichever way it went", async () => {
    for (const from of ["a", "b"] as const) {
      const p = await open(FIRST, ONE / 5n, 454, 3), pool = await poolOf(FIRST);
      await push(FIRST, from, (h) => spotOf(h) === "out", p.id, from === "a" ? ONE / 4n : 110n * ONE);
      const h = await position(p.id, FIRST), list = handMove({ client: read as never, me, h, pool, others: await others(h, pool), slip: 300, soon: () => BigInt(Math.floor(Date.now() / 1000) + 864_000) });
      const guess = moveCost(FIRST, h.now, await read.readContract({ address: pool, abi: pool3Abi, functionName: "liquidity" }), { a: h.a + h.feeA, b: h.b + h.feeB }), had = { bnb: await holds(COINS3.BNB), usdt: await holds(COINS3.USDT) };
      spent = 0n;
      expect(list.map((s) => s.label)).toEqual(from === "a" ? ["Take it out", "Swap half to USDT", "Allow USDT", "Put it back in"] : ["Take it out", "Allow the swap of USDT", "Swap half to BNB", "Allow USDT", "Put it back in"]);
      const n = await position(newId(await steps(list))!, FIRST);
      expect(spotOf(n)).toBe("in");
      expect(n.upper - n.lower).toBe(h.upper - h.lower);
      // What they're told it costs is what it costs, at the price from before the move and with the change counted.
      const was = shownPrice(FIRST, h.now), total = (b: bigint, u: bigint) => (Number(b) / 1e18) * was + Number(u) / 1e18, change = total((await holds(COINS3.BNB)) + spent - had.bnb, (await holds(COINS3.USDT)) - had.usdt);
      expect(Math.abs(1 - (total(n.a, n.b) + change) / total(h.a + h.feeA, h.b + h.feeB) - guess)).toBeLessThan(0.002);
      expect(guess).toBeGreaterThan(0.004);
      await bundle(takeOut({ me, h: n, now: n.now, slip: 3, until: await later() }));
    }
  }, 170_000);

  it("adds more to a range, takes some out, and moves it by hand to prices you pick", async () => {
    const p = await open(FIRST, ONE / 10n, 454, 20), h = await position(p.id, FIRST), more = { a: h.a / 2n, b: h.b / 2n };
    await allow(FIRST.b, MANAGER, more.b);
    await bundle(addMore({ h, ...more, now: h.now, slip: 1, until: await later() }), bnbIn(FIRST, more));
    const bigger = await position(p.id, FIRST);
    expect(Number(bigger.liquidity) / Number(h.liquidity)).toBeCloseTo(1.5, 4);
    const usdt = await holds(COINS3.USDT);
    await bundle(takeOut({ me, h: bigger, now: bigger.now, slip: 1, until: await later(), part: 25 }));
    const left = await position(p.id, FIRST);
    expect(Number(left.liquidity) / Number(bigger.liquidity)).toBeCloseTo(0.75, 6);
    expect(Number((await holds(COINS3.USDT)) - usdt) / Number(bigger.b)).toBeCloseTo(0.25, 4);
    const pool = await poolOf(FIRST), now = shownPrice(FIRST, left.now), s = snap(FIRST);
    // Uneven, then all on one side of the price.
    let id = p.id;
    for (const [lo, hi, says] of [[0.98, 1.5, "Swap some to BNB"], [1.1, 1.3, "Swap some to BNB"], [0.6, 0.9, "Swap some to USDT"]] as const) {
      const to = { lo: s(now * lo), hi: s(now * hi) }, was = await position(id, FIRST), had = { bnb: await holds(COINS3.BNB), usdt: await holds(COINS3.USDT) };
      spent = 0n;
      const list = handMove({ client: read as never, me, h: was, pool, others: await others(was, pool), slip: 300, soon: () => BigInt(Math.floor(Date.now() / 1000) + 864_000), to });
      expect(list.map((x) => x.label)).toContain(says);
      id = newId(await steps(list))!;
      const n = await position(id, FIRST), worth = (a: bigint, b: bigint) => (Number(a) / 1e18) * now + Number(b) / 1e18, change = worth((await holds(COINS3.BNB)) + spent - had.bnb, (await holds(COINS3.USDT)) - had.usdt), all = worth(was.a + was.feeA, was.b + was.feeB);
      expect([n.range.lo, n.range.hi]).toEqual([to.lo, to.hi]);
      expect((worth(n.a, n.b) + change) / all).toBeGreaterThan(0.98);
      expect(change / all).toBeLessThan(0.03); // no more was swapped than it needed
    }
  }, 170_000);

  it("lets the helper move a range while its owner is away, and only then", async () => {
    const other = await open(FIRST, ONE / 10n, 454, 30, crowd), made = LIVE ? null : await done(await send.sendTransaction({ data: encodeDeployData({ abi: helperCode.abi, bytecode: helperCode.bytecode as Hex, args: [MANAGER, ROUTER3] }) })), helper = LIVE ?? made!.contractAddress!;
    const p = await open(FIRST, ONE / 20n, 454, 2);
    const ready = async (id: bigint) => WHY[await read.readContract({ address: helper, abi: helperAbi, functionName: "ready", args: [id] })], move = (id: bigint) => run({ address: helper, abi: helperAbi, functionName: "move", args: [id] }, crowd);
    expect(await ready(p.id)).toBe("NotWatched");
    await steps(startWatching(helper, p.id, false, 100));
    await wait(400);
    expect(await ready(p.id)).toBe("InRange");
    await expect(move(p.id)).rejects.toThrow(/NotNow/);
    await push(FIRST, "a", (h) => spotOf(h) === "out", p.id, ONE / 10n);
    // Right after a trade nobody can say what the average was, so it waits.
    expect(await ready(p.id)).toBe("NoHistory");
    await wait(400);
    expect(await ready(p.id)).toBe("Ready");
    const bnb = await holds(COINS3.BNB), usdt = await holds(COINS3.USDT), before = await position(p.id, FIRST), r = await move(p.id), id = newId(r)!, after = await position(id, FIRST), price = shownPrice(FIRST, after.now), worth = (x: Held) => (Number(x.a + x.feeA) / 1e18) * price + Number(x.b + x.feeB) / 1e18;
    expect(await read.readContract({ address: MANAGER, abi: [{ type: "function", name: "ownerOf", stateMutability: "view", inputs: [{ type: "uint256" }], outputs: [{ type: "address" }] }], functionName: "ownerOf", args: [id] })).toBe(me);
    expect(spotOf(after)).toBe("in");
    expect(after.upper - after.lower).toBe(before.upper - before.lower);
    // What didn't fit goes home in the same transaction, and BNB goes as plain BNB.
    const change = (await holds(COINS3.BNB)) - bnb, small = (await holds(COINS3.USDT)) - usdt, all = worth(after) + (Number(change) / 1e18) * price + Number(small) / 1e18;
    expect([change >= 0n, small >= 0n, change + small > 0n]).toEqual([true, true, true]);
    expect(all / worth(before)).toBeGreaterThan(0.985);
    expect(await read.readContract({ address: COINS3.BNB.address, abi: erc20Abi, functionName: "balanceOf", args: [me] })).toBe(0n);
    for (const c of tokensOf(FIRST)) expect(await read.readContract({ address: c, abi: erc20Abi, functionName: "balanceOf", args: [helper] })).toBe(0n);
    expect(await read.getBalance({ address: helper })).toBe(0n);
    expect(await ready(id)).toBe("TooSoon");
    console.log(`a helped move used ${r.gasUsed} gas, and publishing the helper ${made ? made.gasUsed : "was done before"}`);
    // Its owner can also ask for a move at any time, with permission for one position only.
    await run({ address: helper, abi: helperAbi, functionName: "stop", args: [id] });
    await run({ address: MANAGER, abi: managerAbi, functionName: "setApprovalForAll", args: [helper, false] });
    await wait(400);
    const byMe = newId(await steps(helpedMove(helper, { id, pair: FIRST }, false, 100)))!;
    expect(spotOf(await position(byMe, FIRST))).toBe("in");
    // Or to go to prices they picked, which needs an uneven split.
    await wait(400);
    const at = shownPrice(FIRST, (await position(byMe, FIRST)).now), s = snap(FIRST), to = { lo: s(at * 0.97), hi: s(at * 1.4) }, old = await position(byMe, FIRST), purse = { bnb: await holds(COINS3.BNB), usdt: await holds(COINS3.USDT) };
    spent = 0n;
    const picked = await position(newId(await steps(helpedMove(helper, { id: byMe, pair: FIRST }, false, 100, to)))!, FIRST);
    expect([picked.range.lo, picked.range.hi]).toEqual([to.lo, to.hi]);
    const back = (Number((await holds(COINS3.BNB)) + spent - purse.bnb) / 1e18) * price + Number((await holds(COINS3.USDT)) - purse.usdt) / 1e18;
    expect((worth(picked) + back) / worth(old)).toBeGreaterThan(0.985);
    expect(back / worth(old)).toBeLessThan(0.02);
    for (const c of tokensOf(FIRST)) expect(await read.readContract({ address: c, abi: erc20Abi, functionName: "balanceOf", args: [helper] })).toBe(0n);
    await expect(run({ address: helper, abi: helperAbi, functionName: "moveMine", args: [other.id, 100] })).rejects.toThrow();
  }, 170_000);
});
