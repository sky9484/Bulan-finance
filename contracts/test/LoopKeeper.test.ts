import { expect } from "chai";
import { ethers } from "hardhat";
import { loadFixture, time } from "@nomicfoundation/hardhat-network-helpers";

/** The rules of the helper that can make a loan smaller. Venus is a stand-in here; loopKeeper.fork.test.ts in web uses the real one. */
const E = 10n ** 18n, USD6 = 10n ** 6n, DAY = 86_400;
enum Why { Ready, NotWatched, Ended, NoPermission, NoLoan, Safe, TooLate, NoPrice }

async function setup() {
  const [me, other, anyone] = await ethers.getSigners();
  const venus = await (await ethers.getContractFactory("MockVenus")).deploy(), swapper = await (await ethers.getContractFactory("MockSwapper")).deploy(venus);
  // A coin that moves, a dollar with six decimals, and another coin somebody may have saved.
  await venus.add(18, (E * 8n) / 10n, (E * 8n) / 10n, 100_000n * E);
  await venus.add(6, (E * 75n) / 100n, (E * 8n) / 10n, 10n ** 30n);
  await venus.add(18, E / 2n, (E * 6n) / 10n, 500n * E);
  const [btc, usdc, bnb] = await Promise.all([0, 1, 2].map(async (i) => ethers.getContractAt("MockMarket", await venus.at(i))));
  const coin = await ethers.getContractAt("MockCoin", await btc.underlying()), money = await ethers.getContractAt("MockCoin", await usdc.underlying());
  const keeper = await (await ethers.getContractFactory("LoopKeeper")).deploy(venus, swapper), keeperAt = await keeper.getAddress();
  const until = async (days = 90) => (await time.latest()) + days * DAY;
  const price = (n: number | bigint) => venus.setPrice(btc, BigInt(n) * E);
  /** Two times my money: 1 BTC at $100,000 with a loan of 50,000. It can fall 37.5% before Venus sells. */
  const open = async (loan = 50_000n) => { await btc.save(me, E); await usdc.lend(me, loan * USD6); };
  const watch = async (act = 1875, goal = 3750, loss = 100) => { await venus.updateDelegate(keeperAt, true); await keeper.watch(btc, usdc, await until(), act, goal, loss); };
  const sale = (tilt = -50, to: string = keeperAt) => swapper.interface.encodeFunctionData("swap", [btc.target, usdc.target, to, tilt] as never);
  const look = async () => { const k = await keeper.look(me); return { why: Number(k.why), most: k.most, room: Number(k.room) }; };
  const holdsNothing = async () => { for (const c of [coin, money]) expect(await c.balanceOf(keeperAt)).to.equal(0n); };
  return { me, other, anyone, venus, swapper, btc, usdc, bnb, coin, money, keeper, keeperAt, until, price, open, watch, sale, look, holdsNothing };
}

describe("LoopKeeper", () => {
  it("only takes a rule within its limits, for two different markets of this Venus", async () => {
    const { keeper, btc, usdc, other, until } = await loadFixture(setup), now = await time.latest(), end = await until();
    for (const bad of [[now - 1, 1875, 3750, 100], [now + 366 * DAY, 1875, 3750, 100], [end, 199, 3750, 100], [end, 1875, 1974, 100], [end, 1875, 9501, 100], [end, 1875, 3750, 0], [end, 1875, 3750, 301]] as const) await expect(keeper.watch(btc, usdc, ...bad)).to.be.revertedWithCustomError(keeper, "BadRule");
    for (const [a, b] of [[btc, btc], [other, usdc], [btc, other]] as const) await expect(keeper.watch(a, b, end, 1875, 3750, 100)).to.be.revertedWithCustomError(keeper, "WrongMarkets");
    await expect(keeper.watch(btc, usdc, end, 1875, 3750, 100)).to.emit(keeper, "Watching");
    await expect(keeper.connect(other).stop()).to.be.revertedWithCustomError(keeper, "NotNow").withArgs(Why.NotWatched);
    await expect(keeper.clear(other)).to.be.revertedWithCustomError(keeper, "NotNow").withArgs(Why.NotWatched);
    await expect(keeper.stop()).to.emit(keeper, "Stopped");
    expect(await keeper.count()).to.equal(0);
  });

  it("does nothing while the loan is safe, without permission, without a loan, or after the rule has ended", async () => {
    const { me, keeper, keeperAt, venus, btc, usdc, anyone, open, watch, price, look, sale, until } = await loadFixture(setup);
    const not = async (why: Why) => { expect((await look()).why).to.equal(why); await expect(keeper.connect(anyone).trim(me, 1, sale())).to.be.revertedWithCustomError(keeper, "NotNow").withArgs(why); };
    await not(Why.NotWatched);
    await watch(); await not(Why.NoLoan);
    await open(); await not(Why.Safe); expect((await look()).room).to.equal(3750);
    await price(80_000); await not(Why.Safe); expect((await look()).room).to.equal(2187);
    await price(76_000); expect((await look()).why).to.equal(Why.Ready);
    await venus.updateDelegate(keeperAt, false); await not(Why.NoPermission);
    await venus.updateDelegate(keeperAt, true);
    await expect(keeper.connect(anyone).clear(me)).to.be.revertedWithCustomError(keeper, "NotNow");
    await time.increase(91 * DAY); await not(Why.Ended);
    await expect(keeper.connect(anyone).clear(me)).to.emit(keeper, "Stopped").withArgs(me.address);
    await keeper.watch(btc, usdc, await until(), 1875, 3750, 100); await price(0); await not(Why.NoPrice);
  });

  it("makes the loan smaller when anyone asks, in a few rounds, and stops at the goal", async () => {
    const { me, keeper, anyone, btc, usdc, coin, money, open, watch, price, look, sale, holdsNothing } = await loadFixture(setup);
    await open(); await watch(); await price(76_000);
    const purse = [await coin.balanceOf(anyone), await money.balanceOf(anyone)], was = await look();
    // The first round takes all that Venus lets out, which isn't enough yet.
    await expect(keeper.connect(anyone).trim(me, was.most, sale())).to.emit(keeper, "Trimmed");
    const mid = await look();
    expect(mid.room).to.be.greaterThan(was.room).and.lessThan(3650);
    expect(mid.why, "it may finish, although it's past the level where it starts").to.equal(Why.Ready);
    await keeper.connect(anyone).trim(me, mid.most, sale());
    const end = await look();
    expect(end.why).to.equal(Why.Safe);
    expect(end.room).to.be.within(3650, 3760);
    // Two times their money again, at the new price, and only the swap's half percent is gone.
    const saved = Number(await btc.savedBy(me)) / 1e18 * 76_000, owed = Number(await usdc.owedBy(me)) / 1e6;
    expect(saved / (saved - owed)).to.be.closeTo(2, 0.02);
    expect(76_000 - 50_000 - (saved - owed)).to.be.closeTo((76_000 - saved) * 0.005, 1);
    await holdsNothing();
    expect([await coin.balanceOf(anyone), await money.balanceOf(anyone)]).to.deep.equal(purse);
    await expect(keeper.connect(anyone).trim(me, 1, sale())).to.be.revertedWithCustomError(keeper, "NotNow").withArgs(Why.Safe);
  });

  it("only finishes within the hour, and only as far as it still needs to", async () => {
    const { me, keeper, open, watch, price, look, sale } = await loadFixture(setup);
    await open(); await watch(); await price(76_000);
    await keeper.trim(me, (await look()).most, sale());
    const before = await look();
    await price(80_000);
    const after = await look();
    expect(after.why).to.equal(Why.Ready);
    expect(after.most).to.be.lessThan(before.most);
    await price(95_000);
    expect((await look()).why, "the price came back by itself").to.equal(Why.Safe);
    await price(76_000);
    await expect(keeper.trim(me, E / 1_000_000n, sale())).to.be.revertedWithCustomError(keeper, "NoBetter");
    // Selling a little now and then doesn't make the hour longer.
    await time.increase(1800); await keeper.trim(me, E / 200n, sale());
    await time.increase(1700); await keeper.trim(me, E / 200n, sale());
    await time.increase(120);
    expect((await look()).why).to.equal(Why.Safe);
    await price(66_000);
    expect((await look()).why, "close again, so it starts again").to.equal(Why.Ready);
  });

  it("never sells more than it says, however much is asked for", async () => {
    const { me, keeper, open, watch, price, look, sale } = await loadFixture(setup);
    await open(); await watch(); await price(76_000);
    const { most } = await look();
    for (const n of [0n, most + 1n, most * 2n, ethers.MaxUint256]) await expect(keeper.trim(me, n, sale())).to.be.revertedWithCustomError(keeper, "NotThatMuch").withArgs(most);
    await keeper.trim(me, most / 3n, sale());
  });

  it("refuses a swap that's dear, that pays someone else, or that fails, and then nothing has changed", async () => {
    const { me, other, keeper, swapper, btc, usdc, coin, money, open, watch, price, look, sale } = await loadFixture(setup);
    await open(); await watch(); await price(76_000);
    const { most } = await look(), was = [await btc.savedBy(me), await usdc.owedBy(me)];
    await expect(keeper.trim(me, most, sale(-101))).to.be.revertedWithCustomError(keeper, "CostsTooMuch");
    await expect(keeper.trim(me, most, sale(-50, other.address))).to.be.revertedWithCustomError(keeper, "CostsTooMuch");
    await expect(keeper.trim(me, most, swapper.interface.encodeFunctionData("no"))).to.be.revertedWithCustomError(keeper, "SwapFailed");
    await expect(keeper.trim(me, most, "0x")).to.be.revertedWithCustomError(keeper, "SwapFailed");
    // The coin stays with the swap contract and somebody pays with their own money: that has to be the full price.
    await expect(keeper.trim(me, most, swapper.interface.encodeFunctionData("again", [money.target, money.interface.encodeFunctionData("make", [keeper.target, 1n])] as never))).to.be.revertedWithCustomError(keeper, "CostsTooMuch");
    expect([await btc.savedBy(me), await usdc.owedBy(me), await coin.balanceOf(other), await money.balanceOf(other)]).to.deep.equal([...was, 0n, 0n]);
    await keeper.trim(me, most, sale(-99));
  });

  it("can't be entered again while the money is on its way", async () => {
    const { me, keeper, swapper, open, watch, price, look, btc, usdc, until, sale } = await loadFixture(setup);
    await open(); await watch(); await price(76_000);
    const { most } = await look(), end = await until();
    for (const call of [keeper.interface.encodeFunctionData("trim", [me.address, 1n, sale() as `0x${string}`]), keeper.interface.encodeFunctionData("stop"), keeper.interface.encodeFunctionData("clear", [me.address]), keeper.interface.encodeFunctionData("watch", [btc.target, usdc.target, end, 1875, 3750, 100] as never)]) await expect(keeper.trim(me, most, swapper.interface.encodeFunctionData("again", [keeper.target, call] as never))).to.be.revertedWithCustomError(keeper, "SwapFailed");
  });

  it("stops when Venus says no, and when it's too late for Venus to let anything out", async () => {
    const { me, keeper, btc, open, watch, price, look, sale } = await loadFixture(setup);
    await open(); await watch(); await price(76_000);
    const { most } = await look();
    await btc.setRefuse(9);
    await expect(keeper.trim(me, most, sale())).to.be.revertedWithCustomError(keeper, "VenusSaidNo").withArgs(9);
    await btc.setRefuse(0);
    await price(62_000);
    expect(await look()).to.deep.equal({ why: Why.TooLate, most: 0n, room: 0 });
    await expect(keeper.trim(me, 1, sale())).to.be.revertedWithCustomError(keeper, "NotNow").withArgs(Why.TooLate);
  });

  it("counts interest nobody has asked for yet", async () => {
    const { me, keeper, usdc, open, watch, price, look, sale } = await loadFixture(setup);
    await open(); await watch(); await price(77_000); // 18.8% away: just past where it starts
    expect((await look()).why).to.equal(Why.Safe);
    await usdc.grow(100);
    await expect(keeper.trim(me, E / 100n, sale())).to.emit(keeper, "Trimmed");
  });

  it("sends home whatever the loan doesn't need", async () => {
    const { me, keeper, swapper, keeperAt, btc, usdc, coin, money, open, watch, price, look, holdsNothing } = await loadFixture(setup);
    await open(); await watch(); await price(76_000);
    const { most } = await look();
    // The swap gives a thousandth of the coin back, and pays a little better than the price for the rest.
    await keeper.trim(me, most, swapper.interface.encodeFunctionData("swapSome", [btc.target, usdc.target, keeperAt, 20, most / 1000n] as never));
    expect(await coin.balanceOf(me)).to.equal(most / 1000n);
    await holdsNothing();
    expect(await money.balanceOf(me)).to.equal(0n);
  });

  it("never pays back more than is owed, and sends the rest home", async () => {
    const { me, keeper, bnb, usdc, money, open, watch, price, look, sale, holdsNothing } = await loadFixture(setup);
    await open(1000n); await bnb.lend(me, 116n * E); await watch(); await price(76_000);
    const k = await look();
    expect([k.why, Number(k.most) / 1e18 * 76_000]).to.deep.equal([Why.Ready, 1000]);
    await keeper.trim(me, k.most, sale(20));
    expect(await usdc.owedBy(me)).to.equal(0n);
    expect(await money.balanceOf(me)).to.be.closeTo(2n * USD6, 5n);
    expect((await look()).why, "that loan is gone, and it never touches another one").to.equal(Why.NoLoan);
    await holdsNothing();
  });

  it("counts other savings and other loans, as Venus does", async () => {
    const { me, keeper, bnb, usdc, open, watch, price, look, sale } = await loadFixture(setup);
    await open(); await watch(); await price(76_000);
    expect((await look()).why).to.equal(Why.Ready);
    await bnb.save(me, 100n * E); // $50,000 more behind the loan
    const k = await look();
    expect(k.why).to.equal(Why.Safe);
    expect(k.room).to.be.closeTo(((76 * 0.8 + 50 * 0.6 - 50) / (76 * 0.8)) * 10_000, 2);
    await bnb.lend(me, 60n * E); // and a loan of another kind, which it leaves alone
    const owedBnb = await bnb.owedBy(me), owed = await usdc.owedBy(me), r = await look();
    expect(r.why).to.equal(Why.Ready);
    // Those savings lend less than they back, so Venus lets out less than the distance to a sale: $5,800 of borrowing power, at 80%.
    expect(Number(r.most) / 1e18 * 76_000).to.be.closeTo(7250 * 0.999, 0.01);
    await keeper.trim(me, r.most, sale());
    expect(await bnb.owedBy(me)).to.equal(owedBnb);
    expect(await usdc.owedBy(me)).to.be.lessThan(owed);
    await bnb.lend(me, 15n * E);
    expect((await look()).why, "not at the sale yet, but Venus lets nothing out any more").to.equal(Why.TooLate);
  });

  it("lists everyone under watch, and one account nobody can read doesn't stop the rest", async () => {
    const { me, other, keeper, keeperAt, venus, btc, usdc, open, watch, price, until } = await loadFixture(setup);
    await open(); await watch(); await price(76_000);
    await venus.connect(other).updateDelegate(keeperAt, true); await keeper.connect(other).watch(btc, usdc, await until(), 1875, 3750, 100); await btc.save(other, E); await usdc.lend(other, 50_000n * USD6);
    await venus.setUnreadable(other);
    const [who, looks] = await keeper.page(0, 50);
    expect([...who]).to.deep.equal([me.address, other.address]);
    expect(looks.map((k) => Number(k.why))).to.deep.equal([Why.Ready, Why.NoPrice]);
    expect((await keeper.page(1, 50))[0].length).to.equal(1);
    expect((await keeper.page(9, 50))[0].length).to.equal(0);
  });

  it("gets back to the goal from anywhere, never past it, and never loses more than the swap costs", async () => {
    const { me, keeper, btc, usdc, watch, price, look, sale } = await loadFixture(setup);
    let seed = 7; const any = () => (seed = (seed * 48_271) % 2_147_483_647) / 2_147_483_647;
    for (let i = 0; i < 24; i++) {
      const snap = await ethers.provider.send("evm_snapshot", []);
      const times = 1.2 + any() * 2.3, loan = Math.round(100_000 * (1 - 1 / times)), room = 1 - loan / 80_000, goal = Math.floor(room * 10_000), act = Math.max(200, Math.floor(goal / 2)), skim = Math.round(any() * 95);
      await btc.save(me, E); await usdc.lend(me, BigInt(loan) * USD6); await watch(act, goal, 100);
      // A price at which it's past the level where it starts, by a little or by a lot.
      const near = (act / 10_000) * (0.25 + any() * 0.75), at = Math.ceil(loan / 0.8 / (1 - near));
      await price(at);
      let k = await look(), rounds = 0; const label = `${times.toFixed(2)} times, ${at}, costs ${skim}`;
      expect(k.why, label).to.equal(Why.Ready);
      while (k.why === Why.Ready) { const owed = await usdc.owedBy(me); await keeper.trim(me, k.most, sale(-skim)); expect(await usdc.owedBy(me)).to.be.lessThan(owed); k = await look(); expect(++rounds, label).to.be.lessThan(30); }
      expect(k.why, label).to.equal(Why.Safe);
      expect(k.room, label).to.be.within(goal - 101, goal + 2);
      const saved = (Number(await btc.savedBy(me)) / 1e18) * at, owed = Number(await usdc.owedBy(me)) / 1e6;
      expect(at - loan - (saved - owed), label).to.be.closeTo((at - saved) * (skim / 10_000), 2);
      await ethers.provider.send("evm_revert", [snap]);
    }
  });

  it("has no way to borrow, and won't be born with contracts that don't belong together", async () => {
    const { keeper, venus, other } = await loadFixture(setup), code = await ethers.provider.getCode(keeper), F = await ethers.getContractFactory("LoopKeeper");
    for (const f of ["borrowBehalf(address,uint256)", "borrow(uint256)", "executeFlashLoan(address,address,address[],uint256[],bytes)", "updateDelegate(address,bool)"]) expect(code).not.to.include(ethers.id(f).slice(2, 10));
    for (const f of ["redeemUnderlyingBehalf(address,uint256)", "repayBorrowBehalf(address,uint256)"]) expect(code).to.include(ethers.id(f).slice(2, 10));
    await expect(F.deploy(venus, other)).to.be.revertedWithCustomError(keeper, "WrongContracts");
    expect((code.length - 2) / 2).to.be.lessThan(24_576);
  });
});
