import { expect } from "chai";
import { ethers } from "hardhat";
import { loadFixture, mine, setBalance, time } from "@nomicfoundation/hardhat-network-helpers";

/** One deposit, part of it into the vault and the rest into a fund. Everything here is the real set, made by the real launcher. */
const E = 10n ** 18n, NAMES = ["Shariah Income Fund", "Money Market Fund", "Government Bond Fund"], PRICES = [(10_254n * E) / 10_000n, (10_004n * E) / 10_000n, (9_853n * E) / 10_000n];

async function make(selfCertify: boolean) {
  const [owner, trustee, feeTo, me, other, thief] = await ethers.getSigners();
  const usdt = await (await ethers.getContractFactory("MockUSDT")).deploy(owner), Launch = await ethers.getContractFactory("TreasuryLaunch");
  const launch = await Launch.deploy(
    { stable: usdt, owner, manager: owner, trustee, feeRecipient: feeTo, keeper: owner, feeBps: 25, maxAge: 7 * 24 * 3600, maxDeltaBps: 500, selfCertify, vaultApyBps: 240, vaultSource: "Test" },
    NAMES.map((name, i) => ({ name, symbol: `F${i}`, openingNav: PRICES[i] })),
  );
  const logs = (await launch.deploymentTransaction()!.wait())!.logs.flatMap((l) => launch.interface.parseLog(l) ?? []);
  const first = logs.find((l) => l.name === "Launched")!, made = logs.filter((l) => l.name === "FundLaunched");
  const registry = await ethers.getContractAt("InvestorRegistry", first.args.registry), vault = await ethers.getContractAt("StableVault", first.args.vault);
  const funds = await Promise.all(made.map(async (l) => ({ router: await ethers.getContractAt("SubscriptionRouter", l.args.router), share: await ethers.getContractAt("FundShare", l.args.share), oracle: await ethers.getContractAt("NavOracle", l.args.oracle) })));
  const Both = await ethers.getContractFactory("BothSides"), both = await Both.deploy(vault, funds.map((f) => f.router));
  for (const who of [me, other, thief]) { await usdt.connect(who).faucet(); await usdt.connect(who).approve(both, ethers.MaxUint256); }
  const list = async (...who: { address: string }[]) => { for (const w of who) await registry.setEligible(w.address, true); };
  /** Nothing may ever stay in the contract: no coins, no shares and no units. */
  const empty = async () => { for (const t of [usdt, vault, ...funds.map((f) => f.share)]) expect(await (t as typeof usdt).balanceOf(both), "nothing stays in the contract").to.equal(0n); };
  return { owner, trustee, feeTo, me, other, thief, usdt, registry, vault, funds, Both, both, list, empty };
}
/** On testnet anyone may put themselves on the investor list. With real money only the manager can. */
const testnet = async () => { const x = await make(true); await x.list(x.me, x.other); return x; }, real = () => make(false);
type Set = Awaited<ReturnType<typeof make>>;
const unitsFor = (amount: bigint, price: bigint) => ((amount - (amount * 25n) / 10_000n) * E) / price;
const saved = async (s: Set, who: { address: string }) => s.vault.convertToAssets(await s.vault.balanceOf(who.address));

describe("BothSides", () => {
  it("is made for one vault and the funds that take the same coin, with nobody in charge of it", async () => {
    const s = await loadFixture(testnet), coin = await (await ethers.getContractFactory("MockUSDT")).deploy(s.owner);
    expect(await s.both.vault()).to.equal(s.vault.target); expect(await s.both.stable()).to.equal(s.usdt.target);
    expect(await s.both.funds()).to.deep.equal(s.funds.map((f) => f.router.target)); expect(await s.registry.isEligible(s.both)).to.equal(true);
    const elsewhere = await (await ethers.getContractFactory("StableVault")).deploy(coin, s.owner, s.owner, 0, "");
    for (const [vault, funds] of [[elsewhere, [s.funds[0].router]], [s.vault, []], [s.vault, [s.funds[0].router, s.funds[0].router]]] as const) await expect(s.Both.deploy(vault, [...funds])).to.be.revertedWithCustomError(s.both, "WrongContracts");
    expect(s.both.interface.fragments.filter((f) => f.type === "function").map((f) => f.format("sighash")).sort()).to.deep.equal(["funds()", "isFund(address)", "put(uint256,uint256,address,uint256,uint256)", "shift(uint256,address,uint256)", "stable()", "vault()"]);
  });

  it("splits one deposit: the shares and the units are yours, the trustee is paid, and nothing stays behind", async () => {
    const s = await loadFixture(testnet), { me, usdt, vault, both, funds: [, fund] } = s, had = await usdt.balanceOf(me), units = unitsFor(400n * E, PRICES[1]);
    const shares = await vault.previewDeposit(600n * E), tx = both.connect(me).put(600n * E, shares, fund.router, 400n * E, units);
    await expect(tx).to.emit(both, "Bought").withArgs((id: string) => /^0x[0-9a-f]{64}$/.test(id), me.address, fund.router.target, 400n * E, E, units, PRICES[1], false);
    await expect(tx).to.emit(vault, "Deposit").withArgs(both.target, me.address, 600n * E, shares);
    expect(await usdt.balanceOf(me)).to.equal(had - 1_000n * E); expect(await vault.balanceOf(me)).to.equal(shares); expect(await fund.share.balanceOf(me)).to.equal(units);
    expect(await usdt.balanceOf(vault)).to.equal(600n * E); expect(await usdt.balanceOf(s.trustee)).to.equal(399n * E); expect(await usdt.balanceOf(s.feeTo)).to.equal(E);
    await s.empty();
  });

  it("gives exactly what buying each half by yourself gives", async () => {
    const s = await loadFixture(testnet), { me, other, usdt, vault, both, funds: [fund] } = s;
    await usdt.connect(other).approve(vault, 600n * E); await usdt.connect(other).approve(fund.router, 400n * E);
    await vault.connect(other).deposit(600n * E, other); await fund.router.connect(other).subscribe(400n * E, 0, ethers.id("by hand"));
    await both.connect(me).put(600n * E, 0, fund.router, 400n * E, 0);
    expect(await vault.balanceOf(me)).to.equal(await vault.balanceOf(other)); expect(await fund.share.balanceOf(me)).to.equal(await fund.share.balanceOf(other));
  });

  it("lets either half be nothing, but not both", async () => {
    const s = await loadFixture(testnet), { me, vault, both, funds: [fund] } = s;
    await both.connect(me).put(250n * E, 0, ethers.ZeroAddress, 0, 0); expect(await saved(s, me)).to.equal(250n * E); expect(await fund.share.balanceOf(me)).to.equal(0n);
    await both.connect(me).put(0, 0, fund.router, 100n * E, 0); expect(await saved(s, me)).to.equal(250n * E); expect(await fund.share.balanceOf(me)).to.equal(unitsFor(100n * E, PRICES[0]));
    await expect(both.connect(me).put(0, 0, fund.router, 0, 0)).to.be.revertedWithCustomError(both, "ZeroAmount");
    expect(await vault.balanceOf(both)).to.equal(0n); await s.empty();
  });

  it("does all of it or none of it, whichever half says no", async () => {
    const s = await loadFixture(testnet), { me, thief, usdt, vault, registry, both, funds: [fund] } = s, had = await usdt.balanceOf(me), units = unitsFor(400n * E, PRICES[0]);
    const put = (minShares = 0n, minUnits = 0n) => both.connect(me).put(600n * E, minShares, fund.router, 400n * E, minUnits);
    await expect(put((await vault.previewDeposit(600n * E)) + 1n)).to.be.revertedWithCustomError(both, "TooFewShares");
    await expect(put(0n, units + 1n)).to.be.revertedWithCustomError(fund.router, "Slippage").withArgs(units, units + 1n);
    await expect(both.connect(thief).put(600n * E, 0, fund.router, 400n * E, 0), "not on the investor list").to.be.revertedWithCustomError(fund.share, "NotEligible").withArgs(thief.address);
    await registry.setEligible(both, false); await expect(put(), "the contract itself was taken off the list").to.be.revertedWithCustomError(fund.router, "NotEligible").withArgs(both.target); await registry.setEligible(both, true);
    await time.increase(8 * 24 * 3600); await expect(put(), "a price older than seven days").to.be.revertedWithCustomError(fund.oracle, "StaleNav");
    expect(await usdt.balanceOf(me)).to.equal(had); expect(await vault.totalSupply()).to.equal(0n); expect(await fund.share.totalSupply()).to.equal(0n); await s.empty();
    // The vault half on its own needs no fund, no price and no list.
    await both.connect(thief).put(600n * E, 0, fund.router, 0, 0); expect(await saved(s, thief)).to.equal(600n * E);
  });

  it("uses only the funds it was made with", async () => {
    const s = await loadFixture(testnet), { me, thief, both, vault } = s;
    for (const bad of [thief.address, vault.target, s.usdt.target, ethers.ZeroAddress]) await expect(both.connect(me).put(0, 0, bad, 100n * E, 0)).to.be.revertedWithCustomError(both, "NotOneOfOurs").withArgs(bad);
    await both.connect(me).put(100n * E, 0, ethers.ZeroAddress, 0, 0); await vault.connect(me).approve(both, ethers.MaxUint256);
    await expect(both.connect(me).shift(1n * E, thief, 0)).to.be.revertedWithCustomError(both, "NotOneOfOurs");
  });

  it("moves money from the vault to the fund in one go, with your word and nobody else's", async () => {
    const s = await loadFixture(testnet), { me, other, thief, usdt, vault, both, funds: [, fund] } = s;
    await both.connect(me).put(600n * E, 0, fund.router, 400n * E, 0);
    const some = await vault.convertToShares(100n * E), cash = await usdt.balanceOf(me), units = await fund.share.balanceOf(me);
    await expect(both.connect(me).shift(some, fund.router, 0), "no permission yet").to.be.revertedWithCustomError(vault, "ERC20InsufficientAllowance");
    await vault.connect(me).approve(both, some);
    for (const who of [other, thief]) await expect(both.connect(who).shift(some, fund.router, 0), "someone else can't spend it").to.be.revertedWithCustomError(vault, "ERC4626ExceededMaxRedeem");
    await expect(both.connect(me).shift(some, fund.router, unitsFor(100n * E, PRICES[1]) + 1n)).to.be.revertedWithCustomError(fund.router, "Slippage");
    await expect(both.connect(me).shift(some, fund.router, unitsFor(100n * E, PRICES[1]))).to.emit(both, "Bought").withArgs((id: string) => id.length === 66, me.address, fund.router.target, 100n * E, E / 4n, unitsFor(100n * E, PRICES[1]), PRICES[1], true);
    expect(await saved(s, me)).to.equal(500n * E); expect(await fund.share.balanceOf(me)).to.equal(units + unitsFor(100n * E, PRICES[1])); expect(await usdt.balanceOf(me), "the wallet isn't touched").to.equal(cash);
    expect(await vault.allowance(me, both)).to.equal(0n); await expect(both.connect(me).shift(0, fund.router, 0)).to.be.revertedWithCustomError(fund.router, "ZeroAmount"); await s.empty();
  });

  it("can't be stopped by someone who uses up its order numbers", async () => {
    const s = await loadFixture(testnet), { me, other, usdt, both, funds: [fund] } = s;
    await usdt.connect(other).approve(fund.router, ethers.MaxUint256);
    // They know who you are and guess the block, and burn the first three numbers it would use.
    const block = (await ethers.provider.getBlockNumber()) + 4; let id = ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode(["address", "uint256"], [me.address, block]));
    for (let i = 0; i < 3; i++) { await fund.router.connect(other).subscribe(10n, 0, id); id = ethers.keccak256(id); }
    await both.connect(me).put(0, 0, fund.router, 400n * E, 0);
    expect(await ethers.provider.getBlockNumber()).to.equal(block); expect(await fund.router.orderUsed(id), "it took the fourth").to.equal(true); expect(await fund.share.balanceOf(me)).to.equal(unitsFor(400n * E, PRICES[0]));
  });

  it("works for several people, and twice for one, in the same block", async () => {
    const s = await loadFixture(testnet), { me, other, both, funds: [fund] } = s;
    await ethers.provider.send("evm_setAutomine", [false]);
    try {
      const at = await me.getNonce(), sent = [await both.connect(me).put(10n * E, 0, fund.router, 10n * E, 0, { nonce: at, gasLimit: 900_000 }), await both.connect(me).put(10n * E, 0, fund.router, 10n * E, 0, { nonce: at + 1, gasLimit: 900_000 }), await both.connect(other).put(5n * E, 0, fund.router, 5n * E, 0, { gasLimit: 900_000 })];
      await mine(); const done = await Promise.all(sent.map((t) => t.wait())); expect(new Set(done.map((r) => r!.blockNumber)).size).to.equal(1); expect(done.every((r) => r!.status === 1)).to.equal(true);
    } finally { await ethers.provider.send("evm_setAutomine", [true]); }
    expect(await saved(s, me)).to.equal(20n * E); expect(await fund.share.balanceOf(me)).to.equal(2n * unitsFor(10n * E, PRICES[0])); expect(await fund.share.balanceOf(other)).to.equal(unitsFor(5n * E, PRICES[0])); await s.empty();
  });

  it("notices a trick on the vault's price while your order waits", async () => {
    const s = await loadFixture(testnet), { me, thief, usdt, vault, both, funds: [fund] } = s, fair = await vault.previewDeposit(600n * E);
    // A gift to the vault just before you makes each share dearer, so the same money buys fewer.
    await usdt.connect(thief).approve(vault, 100n); await vault.connect(thief).deposit(100n, thief); await usdt.connect(thief).transfer(vault, 5_000n * E);
    await expect(both.connect(me).put(600n * E, (fair * 995n) / 1000n, fund.router, 400n * E, 0)).to.be.revertedWithCustomError(both, "TooFewShares");
    expect(await usdt.balanceOf(me)).to.equal(10_000n * E);
  });

  it("stays shut for funds until the manager lets it in, when the investor list isn't open to all", async () => {
    const s = await loadFixture(real), { me, owner, registry, both, list, funds: [fund] } = s;
    expect(await registry.isEligible(both)).to.equal(false); await list(me);
    await expect(both.connect(me).put(600n * E, 0, fund.router, 400n * E, 0)).to.be.revertedWithCustomError(fund.router, "NotEligible").withArgs(both.target);
    await registry.connect(owner).setEligible(both, true); await both.connect(me).put(600n * E, 0, fund.router, 400n * E, 0); expect(await fund.share.balanceOf(me)).to.equal(unitsFor(400n * E, PRICES[0]));
  });

  it("lets you leave without it: the vault pays at once, and the fund when its trustee does", async () => {
    const s = await loadFixture(testnet), { me, trustee, usdt, vault, both, funds: [, fund] } = s;
    await both.connect(me).put(600n * E, 0, fund.router, 400n * E, 0); const units = await fund.share.balanceOf(me);
    await vault.connect(me).redeem(await vault.balanceOf(me), me, me); expect(await usdt.balanceOf(me)).to.equal(9_600n * E);
    await fund.router.connect(me).requestRedeem(units, ethers.id("out")); await usdt.connect(trustee).approve(fund.router, ethers.MaxUint256); await fund.router.connect(trustee).settleRedemption(ethers.id("out"));
    // What's missing is the fund's own fee of 1 USDT, and a hair of rounding.
    expect(await usdt.balanceOf(me)).to.be.closeTo(9_999n * E, 2n);
  });

  it("keeps nothing and loses nothing over 60 random orders", async () => {
    const s = await loadFixture(testnet), { me, other, thief, usdt, vault, both, list } = s; await list(thief);
    let seed = 7n; const roll = (n: bigint) => { seed = (seed * 6364136223846793005n + 1442695040888963407n) % 2n ** 64n; return (seed >> 20n) % n; }, people = [me, other, thief];
    let inn = 0n;
    for (const p of people) { await vault.connect(p).approve(both, ethers.MaxUint256); await setBalance(p.address, 10n ** 20n); }
    for (let i = 0; i < 60; i++) {
      const who = people[Number(roll(3n))], fund = s.funds[Number(roll(3n))].router, cash = await usdt.balanceOf(who), a = roll(cash / 8n + 1n), b = roll(cash / 8n + 1n) + 10n;
      if (roll(4n) === 0n && (await vault.balanceOf(who)) > E) await both.connect(who).shift((await vault.balanceOf(who)) / (roll(5n) + 1n), fund, 0);
      else { await both.connect(who).put(a, 0, fund, b, 0); inn += a + b; }
      await s.empty();
    }
    // Every coin that went in is in the vault, with the trustee or in the fee account.
    expect((await usdt.balanceOf(vault)) + (await usdt.balanceOf(s.trustee)) + (await usdt.balanceOf(s.feeTo))).to.equal(inn);
    expect((await Promise.all(people.map((p) => usdt.balanceOf(p)))).reduce((x, y) => x + y, 0n) + inn).to.equal(30_000n * E);
  });

  it("costs little to make and to use", async () => {
    const s = await loadFixture(testnet), { me, both, funds: [fund] } = s;
    const made = (await both.deploymentTransaction()!.wait())!.gasUsed; await both.connect(me).put(E, 0, fund.router, E, 0);
    const used = (await (await both.connect(me).put(600n * E, 0, fund.router, 400n * E, 0)).wait())!.gasUsed;
    console.log(`      gas: ${made} to publish, ${used} for one split`); expect(made).to.be.lt(1_600_000n); expect(used).to.be.lt(330_000n);
  });
});
