import { expect } from "chai";
import { ethers } from "hardhat";
import { loadFixture } from "@nomicfoundation/hardhat-network-helpers";

/** The vault that lends one coin on Venus. Venus is a stand-in here; vaults.fork.test.ts in web uses the real one. */
const E = 10n ** 18n, NONE = ethers.ZeroAddress, MAX = ethers.MaxUint256;

async function make(places: number) {
  const [me, other, thief] = await ethers.getSigners();
  const venus = await (await ethers.getContractFactory("MockSavings")).deploy(places), coin = await ethers.getContractAt("MockCoin", await venus.underlying());
  const launch = await (await ethers.getContractFactory("VaultLaunch")).deploy([{ market: venus.target, name: "Bulan Test Vault", symbol: "bulanT" }]);
  const [made] = await launch.vaults(), vault = await ethers.getContractAt("LendVault", made.vault), one = 10n ** BigInt(places);
  for (const who of [me, other, thief]) { await coin.make(who, 1_000_000n * one); await coin.connect(who).approve(vault, MAX); }
  /** A coin has a smallest piece, and so has Venus's own token. Sums can be out by that much. */
  const near = (a: bigint, b: bigint, slack = 3n + 2n * (one / 10n ** 8n + 1n)) => expect(a > b ? a - b : b - a).to.be.lte(slack);
  return { me, other, thief, venus, coin, launch, made, vault, one, near };
}
const dollars = () => make(6), btc = () => make(18);
const worth = async (vault: Awaited<ReturnType<typeof make>>["vault"], who: string | { address: string }) => vault.convertToAssets(await vault.balanceOf(typeof who === "string" ? who : who.address));

describe("LendVault", () => {
  it("is made for one coin and one market, by a launcher that only keeps the list", async () => {
    const { venus, coin, vault, made, launch } = await loadFixture(dollars), other = await (await ethers.getContractFactory("MockSavings")).deploy(6);
    expect(made.market).to.equal(venus.target); expect(made.coin).to.equal(coin.target);
    expect(await vault.name()).to.equal("Bulan Test Vault"); expect(await vault.symbol()).to.equal("bulanT"); expect(await vault.decimals()).to.equal(12n); expect(await vault.asset()).to.equal(coin.target);
    await expect((await ethers.getContractFactory("LendVault")).deploy(coin, other, "a", "b")).to.be.revertedWithCustomError(vault, "NotThisCoin");
    // Nothing in either contract can be owned, paused, upgraded or charged for.
    for (const c of [vault, launch]) expect(c.interface.fragments.filter((f) => f.type === "function" && /^(owner|admin|grant|role|pause|upgrade|fee|sweep|rescue|set)/.test(f.format())).map((f) => f.format())).to.deep.equal([]);
  });

  for (const [name, set] of [["a dollar with 6 decimals", dollars], ["a coin with 18", btc]] as const) {
    it(`takes money in, lends all of it, and gives it back with ${name}`, async () => {
      const { me, venus, coin, vault, one, near } = await loadFixture(set);
      await expect(vault.deposit(1_000n * one, me)).to.emit(vault, "Deposit");
      expect(await coin.balanceOf(vault)).to.equal(0n); near(await vault.totalAssets(), 1_000n * one); near(await worth(vault, me), 1_000n * one);
      expect(await venus.balanceOf(vault)).to.be.gt(0n);
      const had = await coin.balanceOf(me);
      await vault.withdraw(400n * one, me, me); expect(await coin.balanceOf(me)).to.equal(had + 400n * one);
      await vault.redeem(await vault.maxRedeem(me), me, me); near(await coin.balanceOf(me), 1_000_000n * one);
      expect(await vault.balanceOf(me)).to.equal(0n);
    });
    it(`shares out interest by what each person holds, and none of what came before them, with ${name}`, async () => {
      const { me, other, venus, coin, vault, one, near } = await loadFixture(set);
      await vault.deposit(1_000n * one, me); await venus.grow(1_000); // 10%
      await vault.connect(other).deposit(1_100n * one, other); // Venus hadn't noted the 10% yet
      near(await worth(vault, other), 1_100n * one); near(await worth(vault, me), 1_100n * one);
      await venus.grow(1_000);
      await vault.redeem(await vault.balanceOf(me), me, me); await vault.connect(other).redeem(await vault.balanceOf(other), other, other);
      near(await coin.balanceOf(me), 1_000_000n * one + 210n * one, one / 1_000n); near(await coin.balanceOf(other), 1_000_000n * one + 110n * one, one / 1_000n);
    });
  }

  it("mints an exact number of shares when asked to", async () => {
    const { me, vault, one } = await loadFixture(dollars), want = 500n * one * 10n ** 6n;
    await vault.mint(want, me); expect(await vault.balanceOf(me)).to.equal(want);
  });

  it("lets nobody take someone else's, without their word", async () => {
    const { me, thief, coin, vault, one } = await loadFixture(dollars);
    await vault.deposit(1_000n * one, me);
    await expect(vault.connect(thief).withdraw(one, thief, me)).to.be.revertedWithCustomError(vault, "ERC20InsufficientAllowance");
    await expect(vault.connect(thief).redeem(1n, thief, thief)).to.be.revertedWithCustomError(vault, "ERC4626ExceededMaxRedeem");
    await vault.approve(thief, 100n * one * 10n ** 6n); const had = await coin.balanceOf(thief);
    await vault.connect(thief).redeem(100n * one * 10n ** 6n, thief, me); expect(await coin.balanceOf(thief)).to.be.gt(had);
    await expect(vault.connect(thief).redeem(1n, thief, me)).to.be.revertedWithCustomError(vault, "ERC20InsufficientAllowance");
  });

  it("doesn't let the first person in cheat the second", async () => {
    const { other, thief, coin, vault, one } = await loadFixture(dollars);
    // Almost nothing in, then a gift of 50,000 straight to the vault, so that each share looks dear.
    await vault.connect(thief).deposit(1_000n, thief); await coin.connect(thief).transfer(vault, 50_000n * one);
    await vault.connect(other).deposit(10_000n * one, other);
    expect(await worth(vault, other)).to.be.gte(9_999n * one);
    const before = await coin.balanceOf(thief); await vault.connect(thief).redeem(await vault.maxRedeem(thief), thief, thief);
    expect((await coin.balanceOf(thief)) - before, "the gift is lost to them").to.be.lt(50_000n * one);
  });

  it("prints no shares for dust, so nobody can fill an empty vault with them", async () => {
    const { me, thief, coin, venus, vault, one } = await loadFixture(btc), piece = (await venus.exchangeRateStored()) / E;
    expect(piece).to.be.gt(1n);
    for (const dust of [1n, piece - 1n, piece + piece / 2n]) await expect(vault.connect(thief).deposit(dust, thief)).to.be.revertedWithCustomError(vault, "TooSmall");
    await expect(vault.connect(thief).mint(1n, thief)).to.be.revertedWithCustomError(vault, "TooSmall");
    expect(await vault.totalSupply()).to.equal(0n);
    await vault.connect(thief).deposit(1_000n * piece, thief); await vault.deposit(one, me);
    expect(await vault.convertToAssets(await vault.balanceOf(me))).to.be.closeTo(one, one / 1_000_000n); expect(await coin.balanceOf(vault)).to.equal(0n);
  });

  it("says no before any money moves when Venus is full or has paused saving", async () => {
    const { me, venus, vault, one } = await loadFixture(dollars);
    await venus.pause(0, true); expect(await vault.maxDeposit(me)).to.equal(0n); expect(await vault.maxMint(me)).to.equal(0n);
    await expect(vault.deposit(one, me)).to.be.revertedWithCustomError(vault, "ERC4626ExceededMaxDeposit");
    await venus.pause(0, false); await venus.set(0, 0, 0, 1_000n * one, NONE);
    await vault.deposit(900n * one, me); expect(await vault.maxDeposit(me)).to.be.closeTo(100n * one, 2n);
    await expect(vault.deposit(200n * one, me)).to.be.revertedWithCustomError(vault, "ERC4626ExceededMaxDeposit");
    await venus.set(0, 0, 0, 10n * one, NONE); expect(await vault.maxDeposit(me)).to.equal(0n);
  });

  it("gives back what Venus has when its borrowers hold the rest, and the rest later", async () => {
    const { me, venus, coin, vault, one } = await loadFixture(dollars);
    await vault.deposit(1_000n * one, me); await venus.lendOut(700n * one);
    expect(await vault.maxWithdraw(me)).to.equal(300n * one);
    await expect(vault.withdraw(301n * one, me, me)).to.be.revertedWithCustomError(vault, "ERC4626ExceededMaxWithdraw");
    await vault.redeem(await vault.maxRedeem(me), me, me); expect(await vault.maxWithdraw(me)).to.be.lte(1n);
    await coin.make(venus, 700n * one); await vault.redeem(await vault.maxRedeem(me), me, me);
    expect(await coin.balanceOf(me)).to.be.closeTo(1_000_000n * one, 5n);
    await vault.deposit(10n * one, me); await venus.pause(1, true); expect(await vault.maxRedeem(me)).to.equal(0n);
  });

  it("undoes everything when Venus answers no", async () => {
    const { me, venus, coin, vault, one } = await loadFixture(dollars);
    await vault.deposit(100n * one, me); const had = await coin.balanceOf(me), shares = await vault.balanceOf(me);
    for (const code of [3n, 99n]) {
      await venus.set(code, 0, 0, MAX, NONE);
      await expect(vault.deposit(one, me)).to.be.revertedWithCustomError(vault, "VenusSaidNo").withArgs(code);
      await expect(vault.withdraw(one, me, me)).to.be.revertedWithCustomError(vault, "VenusSaidNo").withArgs(code);
    }
    expect(await coin.balanceOf(me)).to.equal(had); expect(await vault.balanceOf(me)).to.equal(shares);
  });

  it("refuses money that shrinks on the way in, but never locks anyone in over a fee on the way out", async () => {
    const { me, venus, coin, vault, one } = await loadFixture(dollars);
    await vault.deposit(1_000n * one, me);
    await venus.set(0, 0, 1, MAX, NONE); await expect(vault.deposit(1_000n * one, me)).to.be.revertedWithCustomError(vault, "LostOnTheWay");
    await venus.set(0, 100, 0, MAX, NONE); const had = await coin.balanceOf(me);
    await vault.withdraw(100n * one, me, me); expect((await coin.balanceOf(me)) - had).to.equal(99n * one);
  });

  it("passes on a loss, and still pays everyone their part", async () => {
    const { me, other, venus, coin, vault, one } = await loadFixture(dollars);
    await vault.deposit(1_000n * one, me); await vault.connect(other).deposit(1_000n * one, other); await venus.shrink(2_000);
    await vault.redeem(await vault.balanceOf(me), me, me); await vault.connect(other).redeem(await vault.balanceOf(other), other, other);
    for (const who of [me, other]) expect(await coin.balanceOf(who)).to.be.closeTo(999_800n * one, 5n);
  });

  it("can't be entered twice at once", async () => {
    const { me, venus, vault, one } = await loadFixture(dollars);
    await venus.set(0, 0, 0, MAX, vault.target); await expect(vault.deposit(one, me)).to.be.revertedWithCustomError(vault, "ReentrancyGuardReentrantCall");
  });

  it("never owes more than it has, whatever people do", async () => {
    const { me, other, thief, venus, coin, vault, one } = await loadFixture(btc), all = [me, other, thief];
    let x = 7; const rnd = (n: number) => { x = (x * 1103515245 + 12345) % 2147483648; return x % n; };
    for (let i = 0; i < 140; i++) {
      const who = all[rnd(3)], v = vault.connect(who), n = BigInt(rnd(1_000_000) + 1) * (one / 10n ** 9n) * BigInt(rnd(900) + 1);
      const has = await vault.balanceOf(who);
      if (rnd(5) === 0) await venus.grow(rnd(60));
      else if (rnd(3) && (await coin.balanceOf(who)) > n) await v.deposit(n, who);
      else if (has > 0n) await v.redeem((has * BigInt(rnd(100) + 1)) / 100n || 1n, who, who);
      let owed = 0n; for (const a of all) owed += await worth(vault, a);
      expect(owed).to.be.lte(await vault.totalAssets());
    }
    for (const who of all) if ((await vault.balanceOf(who)) > 0n) await vault.connect(who).redeem(await vault.balanceOf(who), who, who);
    expect(await vault.totalSupply()).to.equal(0n);
  });
});
