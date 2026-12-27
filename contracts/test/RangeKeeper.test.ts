import { expect } from "chai";
import { ethers } from "hardhat";
import { loadFixture, time } from "@nomicfoundation/hardhat-network-helpers";

/** The rules of the helper that can move a price range. PancakeSwap is a stand-in here; ranges.fork.test.ts in web uses the real one. */
const E = 10n ** 18n, HOUR = 3600, DAY = 86_400;
enum Why { Ready, NotWatched, Ended, NotYoursNow, NoPermission, Empty, TooSoon, InRange, PriceJumping, NoHistory }

async function setup() {
  const [me, other, anyone] = await ethers.getSigners();
  const cake = await (await ethers.getContractFactory("MockPancake")).deploy();
  const Coin = await ethers.getContractFactory("MockUSDT");
  const two = await Promise.all([Coin.deploy(me.address), Coin.deploy(me.address)]).then((x) => Promise.all(x.map(async (c) => ({ c, at: await c.getAddress() }))));
  const [x, y] = two.sort((a, b) => (BigInt(a.at) < BigInt(b.at) ? -1 : 1)).map((t) => t.c);
  const cakeAt = await cake.getAddress();
  for (const c of [x, y]) for (const who of [me.address, cakeAt]) await c.mint(who, 1_000_000n * E);
  for (const c of [x, y]) await c.approve(cakeAt, ethers.MaxUint256);
  const keeper = await (await ethers.getContractFactory("RangeKeeper")).deploy(cakeAt, cakeAt), keeperAt = await keeper.getAddress();
  /** A position of mine between these ticks, opened at this price. */
  const open = async (lower: number, upper: number, at = 0) => {
    await cake.set(at, at, false, 0);
    await cake.mint({ token0: x, token1: y, fee: 2500, tickLower: lower, tickUpper: upper, amount0Desired: 1000n * E, amount1Desired: 1000n * E, amount0Min: 0, amount1Min: 0, recipient: me, deadline: 0 });
    return cake.last();
  };
  const until = async (days = 7) => (await time.latest()) + days * DAY;
  const watched = async () => { const id = await open(-1000, 1000); await cake.setApprovalForAll(keeperAt, true); await keeper.watch(id, await until(), HOUR, 100); return id; };
  return { me, other, anyone, cake, x, y, keeper, keeperAt, open, until, watched };
}

/** What a position is worth in the second coin, by the ordinary price sums. */
function worthOf(size: bigint, at: number, lower: number, upper: number): number {
  const root = (t: number) => 1.0001 ** (t / 2), lo = root(lower), hi = root(upper), s = Math.min(hi, Math.max(lo, root(at))), L = Number(size) / 1e18;
  return L * (1 / s - 1 / hi) * 1.0001 ** at + L * (s - lo);
}

describe("RangeKeeper", () => {
  it("only takes a rule from the position's owner, and only within its limits", async () => {
    const { keeper, open, other, until } = await loadFixture(setup), id = await open(-1000, 1000);
    await expect(keeper.connect(other).watch(id, await until(), HOUR, 100)).to.be.revertedWithCustomError(keeper, "NotYours");
    for (const bad of [[await until(31), HOUR, 100], [(await time.latest()) - 1, HOUR, 100], [await until(), HOUR - 1, 100], [await until(), HOUR, 0], [await until(), HOUR, 301]] as const) await expect(keeper.watch(id, ...bad)).to.be.revertedWithCustomError(keeper, "BadRule");
    await expect(keeper.watch(id, await until(), HOUR, 100)).to.emit(keeper, "Watching");
    await expect(keeper.connect(other).stop(id)).to.be.revertedWithCustomError(keeper, "NotYours");
    await expect(keeper.stop(id)).to.emit(keeper, "Stopped");
    expect(await keeper.ready(id)).to.equal(Why.NotWatched);
    expect(await keeper.count()).to.equal(0);
  });

  it("does nothing while the price is in range, without permission, or after the rule has ended", async () => {
    const { keeper, keeperAt, cake, anyone, watched } = await loadFixture(setup), id = await watched();
    const not = async (why: Why) => { expect(await keeper.ready(id)).to.equal(why); await expect(keeper.connect(anyone).move(id)).to.be.revertedWithCustomError(keeper, "NotNow").withArgs(why); };
    await not(Why.InRange);
    await cake.set(1500, 1500, false, 0);
    expect(await keeper.ready(id)).to.equal(Why.Ready);
    await cake.setApprovalForAll(keeperAt, false);
    await not(Why.NoPermission);
    await cake.setApprovalForAll(keeperAt, true);
    await time.increase(8 * DAY);
    await not(Why.Ended);
    await expect(keeper.connect(anyone).clear(id)).to.emit(keeper, "Stopped");
  });

  it("doesn't trust a price that jumped, one it can't look back on, or a push over the edge", async () => {
    const { keeper, cake, watched } = await loadFixture(setup), id = await watched();
    await cake.set(1500, 1290, false, 0);
    expect(await keeper.ready(id)).to.equal(Why.PriceJumping);
    await cake.set(1500, 1500, true, 0);
    expect(await keeper.ready(id)).to.equal(Why.NoHistory);
    await cake.set(1020, 980, false, 0); // out right now, but its average is still in
    expect(await keeper.ready(id)).to.equal(Why.InRange);
    await cake.set(-1020, -980, false, 0);
    expect(await keeper.ready(id)).to.equal(Why.InRange);
    await cake.set(-1020, -1010, false, 0);
    expect(await keeper.ready(id)).to.equal(Why.Ready);
  });

  for (const at of [1530, -2345]) {
    it(`moves it for its owner when anyone asks, and keeps nothing (price at ${at})`, async () => {
      const { keeper, keeperAt, cake, x, y, me, anyone, watched } = await loadFixture(setup), id = await watched();
      await cake.earn(id, 3n * E, 2n * E);
      await cake.set(at, at, false, 25);
      const before = await Promise.all([x, y].map((c) => c.balanceOf(anyone.address)));
      await expect(keeper.connect(anyone).move(id)).to.emit(keeper, "Moved");
      const now = await cake.last(), p = await cake.positions(now);
      expect(await cake.ownerOf(now)).to.equal(me.address);
      await expect(cake.ownerOf(id)).to.be.reverted;
      expect(p[6] - p[5]).to.equal(2000n); // as wide as before
      expect(p[5] < BigInt(at) && p[6] > BigInt(at)).to.equal(true);
      expect((await keeper.rules(now)).owner).to.equal(me.address);
      expect((await keeper.rules(id)).owner).to.equal(ethers.ZeroAddress);
      for (const c of [x, y]) { expect(await c.balanceOf(keeperAt)).to.equal(0); expect(await c.allowance(keeperAt, await cake.getAddress())).to.equal(0); }
      expect(await Promise.all([x, y].map((c) => c.balanceOf(anyone.address)))).to.deep.equal(before);
      // And not again until it has rested.
      await cake.set(at * 3, at * 3, false, 25);
      expect(await keeper.ready(now)).to.equal(Why.TooSoon);
      await time.increase(HOUR);
      expect(await keeper.ready(now)).to.equal(Why.Ready);
    });
  }

  it("refuses a move that would cost more than you allowed, and then nothing has changed", async () => {
    const { keeper, cake, me, watched } = await loadFixture(setup), id = await watched();
    await cake.set(1500, 1500, false, 400); // a trade 4% worse than the price: 2% of the whole
    await expect(keeper.move(id)).to.be.revertedWithCustomError(keeper, "CostsTooMuch");
    expect(await cake.ownerOf(id)).to.equal(me.address);
    expect((await cake.positions(id))[7]).to.be.greaterThan(0);
  });

  it("goes around the average price, so pushing today's price doesn't move the new range", async () => {
    const { keeper, cake, anyone, watched } = await loadFixture(setup), id = await watched();
    await cake.set(1650, 1500, false, 25);
    await keeper.connect(anyone).move(id);
    const p = await cake.positions(await cake.last());
    expect([p[5], p[6]]).to.deep.equal([500n, 2500n]);
  });

  it("trusts today's price less when the range is narrow", async () => {
    const { keeper, keeperAt, cake, open, until } = await loadFixture(setup), id = await open(-100, 100);
    await cake.setApprovalForAll(keeperAt, true);
    await keeper.watch(id, await until(), HOUR, 100);
    // 200 wide, so today's price may be 50 from its average.
    await cake.set(251, 200, false, 0);
    expect(await keeper.ready(id)).to.equal(Why.PriceJumping);
    await expect(keeper.move(id)).to.be.revertedWithCustomError(keeper, "NotNow").withArgs(Why.PriceJumping);
    await expect(keeper.moveMine(id, 100)).to.be.revertedWithCustomError(keeper, "NotNow").withArgs(Why.PriceJumping);
    await cake.set(250, 200, false, 0);
    expect(await keeper.ready(id)).to.equal(Why.Ready);
  });

  it("ends the rule once all moves together cost three times the limit for one, and starts afresh when you say so", async () => {
    const { keeper, cake, watched, until } = await loadFixture(setup);
    let id = await watched(), at = 0, spent = 0n, moves = 0;
    for (; moves < 12; moves++) {
      at += 1500;
      await cake.set(at, at, false, 170); // each move costs close to 0.9%
      if ((await keeper.ready(id)) === BigInt(Why.Ended)) break;
      try { await keeper.move(id); } catch { break; }
      id = await cake.last();
      const now = (await keeper.rules(id)).spent;
      expect(now).to.be.greaterThan(spent);
      expect(now - spent).to.be.at.most(100n);
      spent = now;
      await time.increase(HOUR);
    }
    expect(moves).to.equal(3);
    expect(spent).to.be.at.most(300n);
    await expect(keeper.move(id)).to.be.reverted;
    await keeper.watch(id, await until(), HOUR, 100);
    expect((await keeper.rules(id)).spent).to.equal(0n);
    await expect(keeper.move(id)).to.emit(keeper, "Moved");
  });

  it("stops being able to touch a position once it has a new owner", async () => {
    const { keeper, keeperAt, cake, me, other, watched } = await loadFixture(setup), id = await watched();
    await cake.connect(other).setApprovalForAll(keeperAt, true);
    await cake.transferFrom(me.address, other.address, id);
    await cake.set(1500, 1500, false, 0);
    expect(await keeper.ready(id)).to.equal(Why.NotYoursNow);
    await expect(keeper.move(id)).to.be.revertedWithCustomError(keeper, "NotNow");
    await expect(keeper.moveMine(id, 100)).to.be.revertedWithCustomError(keeper, "NotYours");
    await keeper.connect(other).clear(id);
    expect(await keeper.count()).to.equal(0);
  });

  it("lets an owner move their own position at any time, with permission for that one only", async () => {
    const { keeper, keeperAt, cake, me, other, open } = await loadFixture(setup), id = await open(-1000, 1000);
    await cake.approve(keeperAt, id);
    await expect(keeper.connect(other).moveMine(id, 100)).to.be.revertedWithCustomError(keeper, "NotYours");
    await expect(keeper.moveMine(id, 301)).to.be.revertedWithCustomError(keeper, "BadRule");
    await cake.set(400, 390, false, 25); // still in range
    await keeper.moveMine(id, 100);
    const now = await cake.last(), p = await cake.positions(now);
    expect([p[5], p[6]]).to.deep.equal([-600n, 1400n]);
    expect(await cake.ownerOf(now)).to.equal(me.address);
    expect(await keeper.count()).to.equal(0);
  });

  it("carries a rule along when its owner moves the position by hand", async () => {
    const { keeper, cake, me, watched } = await loadFixture(setup), id = await watched();
    await cake.set(1500, 1500, false, 25);
    await keeper.moveMine(id, 100);
    const [ids, whys] = await keeper.page(0, 10);
    expect(ids).to.deep.equal([await cake.last()]);
    expect(whys).to.deep.equal([BigInt(Why.TooSoon)]);
    expect((await keeper.rules(ids[0])).owner).to.equal(me.address);
    expect((await keeper.page(5, 10))[0]).to.deep.equal([]);
  });

  for (const [name, lower, upper, at] of [["wider, around the price", -3000, 3000, 0], ["narrower and off centre", -150, 1800, 0], ["after the price has left", 1200, 2600, 1500], ["all above the price", 500, 1500, 0], ["all below the price", -1500, -500, 0]] as const) {
    it(`goes to the prices its owner picked: ${name}`, async () => {
      const { keeper, keeperAt, cake, x, y, me, watched } = await loadFixture(setup), id = await watched();
      await cake.earn(id, 3n * E, 2n * E);
      await cake.set(at, at, false, 25);
      const old = await cake.positions(id);
      const had = await Promise.all([x, y].map((c) => c.balanceOf(me.address)));
      await keeper.moveTo(id, lower, upper, 100);
      const now = await cake.last(), p = await cake.positions(now);
      expect([p[5], p[6]]).to.deep.equal([BigInt(lower), BigInt(upper)]);
      expect(await cake.ownerOf(now)).to.equal(me.address);
      expect((await keeper.rules(now)).owner).to.equal(me.address); // the rule came along
      for (const c of [x, y]) { expect(await c.balanceOf(keeperAt)).to.equal(0); expect(await c.allowance(keeperAt, await cake.getAddress())).to.equal(0); }
      // It swapped what this range needs and no more: what comes back as change is under 1% of the whole.
      const price = 1.0001 ** at, change = await Promise.all([x, y].map(async (c, i) => Number((await c.balanceOf(me.address)) - had[i]) / 1e18)), whole = worthOf(old[7], at, -1000, 1000) + 3 * price + 2;
      expect(change[0] * price + change[1]).to.be.lessThan(whole * 0.01);
      expect(worthOf(p[7], at, lower, upper) + change[0] * price + change[1]).to.be.greaterThan(whole * 0.99);
    });
  }

  it("only goes to picked prices for its owner, and never past what they allow", async () => {
    const { keeper, cake, other, me, watched } = await loadFixture(setup), id = await watched();
    await expect(keeper.connect(other).moveTo(id, -500, 500, 100)).to.be.revertedWithCustomError(keeper, "NotYours");
    for (const bad of [[500, 500, 100], [500, -500, 100], [0, 0, 100], [-500, 500, 0], [-500, 500, 301]] as const) await expect(keeper.moveTo(id, ...bad)).to.be.revertedWithCustomError(keeper, "BadRule");
    await cake.set(0, 0, false, 500);
    await expect(keeper.moveTo(id, 100, 2000, 100)).to.be.revertedWithCustomError(keeper, "CostsTooMuch");
    await cake.set(500, 0, false, 0);
    await expect(keeper.moveTo(id, -500, 500, 100)).to.be.revertedWithCustomError(keeper, "NotNow").withArgs(Why.PriceJumping);
    expect(await cake.ownerOf(id)).to.equal(me.address);
    expect((await keeper.rules(id)).owner).to.equal(me.address); // nothing changed, the rule included
  });

  it("sends change home as plain BNB, or wrapped to a contract that won't take it", async () => {
    const { cake, y } = await loadFixture(setup), cakeAt = await cake.getAddress(), bnb = await (await ethers.getContractFactory("MockWrapped")).deploy(), bnbAt = await bnb.getAddress(), yAt = await y.getAddress();
    await cake.setWrapped(bnbAt);
    const keeper = await (await ethers.getContractFactory("RangeKeeper")).deploy(cakeAt, cakeAt), keeperAt = await keeper.getAddress();
    await bnb.deposit({ value: 500n * E });
    await bnb.transfer(cakeAt, 400n * E);
    const [t0, t1] = BigInt(bnbAt) < BigInt(yAt) ? [bnbAt, yAt] : [yAt, bnbAt];
    for (const takes of [true, false]) {
      const owner = await (await ethers.getContractFactory("MockOwner")).deploy(), ownerAt = await owner.getAddress(), does = (to: string, data: string) => owner.run(to, data);
      await owner.set(takes);
      await cake.set(0, 0, false, 0);
      await bnb.approve(cakeAt, ethers.MaxUint256);
      await cake.mint({ token0: t0, token1: t1, fee: 2500, tickLower: -1000, tickUpper: 1000, amount0Desired: 10n * E, amount1Desired: 10n * E, amount0Min: 0, amount1Min: 0, recipient: ownerAt, deadline: 0 });
      const id = await cake.last();
      await does(cakeAt, cake.interface.encodeFunctionData("setApprovalForAll", [keeperAt, true]));
      // The price is out on the side where it's all in the other coin, so the swap brings in BNB and some of it is left over.
      const out = t0 === bnbAt ? 1500 : -1500;
      await cake.set(out, out, false, 0);
      await cake.earn(id, 0, 0);
      await does(keeperAt, keeper.interface.encodeFunctionData("moveMine", [id, 300]));
      const plain = await ethers.provider.getBalance(ownerAt), wrapped = await bnb.balanceOf(ownerAt);
      expect(takes ? wrapped : plain).to.equal(0);
      expect(takes ? plain : wrapped).to.be.greaterThan(0);
      expect([await ethers.provider.getBalance(keeperAt), await bnb.balanceOf(keeperAt), await y.balanceOf(keeperAt)]).to.deep.equal([0n, 0n, 0n]);
    }
    const [me] = await ethers.getSigners();
    await expect(me.sendTransaction({ to: keeperAt, value: 1n })).to.be.reverted;
  });

  it("can't be entered twice by a coin that calls back", async () => {
    const { keeper, keeperAt, cake, y, watched, me, until } = await loadFixture(setup), id = await watched(), cakeAt = await cake.getAddress();
    const sneaky = await (await ethers.getContractFactory("MockSneakyCoin")).deploy(), at = await sneaky.getAddress(), [t0, t1] = BigInt(at) < BigInt(await y.getAddress()) ? [at, await y.getAddress()] : [await y.getAddress(), at];
    await sneaky.transfer(cakeAt, 10n ** 27n);
    await sneaky.approve(cakeAt, ethers.MaxUint256);
    await cake.mint({ token0: t0, token1: t1, fee: 2500, tickLower: -1000, tickUpper: 1000, amount0Desired: 1000n * E, amount1Desired: 1000n * E, amount0Min: 0, amount1Min: 0, recipient: me, deadline: 0 });
    const trap = await cake.last();
    await keeper.watch(trap, await until(), HOUR, 100);
    await cake.set(1500, 1500, false, 0);
    await sneaky.aim(keeperAt, id);
    await keeper.move(trap);
    expect(await sneaky.blocked()).to.equal(true);
    expect((await keeper.rules(id)).owner).to.equal(me.address); // mine wasn't touched
  });

  it("chooses a range that always holds the price, on prices the pool can use", async () => {
    const { keeper } = await loadFixture(setup), most = 887_272;
    for (let i = 0; i < 150; i++) {
      const step = [1, 10, 50, 200][i % 4], wide = step * (1 + Math.floor(Math.random() * 400)), tick = Math.floor((Math.random() - 0.5) * 2 * 880_000);
      const [lo, hi] = await keeper.around(tick, wide, step);
      expect(hi - lo).to.equal(BigInt(wide));
      expect(Number(lo) % step).to.equal(Number(lo) < 0 ? -0 : 0);
      expect(Number(lo) >= -most && Number(hi) <= most).to.equal(true);
      if (Math.abs(tick) < most - wide - step) expect(Number(lo) <= tick && tick < Number(hi), `${tick} in ${lo}..${hi}`).to.equal(true);
    }
  });

  it("won't be born with contracts that don't belong together", async () => {
    const { keeper, cake } = await loadFixture(setup), stray = await (await ethers.getContractFactory("MockPancake")).deploy();
    await expect((await ethers.getContractFactory("RangeKeeper")).deploy(cake, stray)).to.be.revertedWithCustomError(keeper, "WrongContracts");
  });
});
