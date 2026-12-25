import { expect } from "chai";
import { ethers } from "hardhat";
import { loadFixture, time } from "@nomicfoundation/hardhat-network-helpers";

const E18 = 10n ** 18n;
const id = (s: string) => ethers.id(s);
const FUNDS = [
  { name: "Shariah Income Fund", symbol: "SIF", openingNav: (10254n * E18) / 10_000n },
  { name: "Money Market Fund", symbol: "MMF", openingNav: E18 },
  { name: "Government Bond Fund", symbol: "GBF", openingNav: (9853n * E18) / 10_000n },
];

async function fixture() {
  const [owner, manager, trustee, feeTo, keeper, alice] = await ethers.getSigners();
  const usdt = await (await ethers.getContractFactory("MockUSDT")).deploy(owner.address);
  const terms = {
    stable: await usdt.getAddress(), owner: owner.address, manager: manager.address, trustee: trustee.address, feeRecipient: feeTo.address, keeper: keeper.address,
    feeBps: 25, maxAge: 7 * 24 * 3600, maxDeltaBps: 500, selfCertify: true, vaultApyBps: 312, vaultSource: "DefiLlama test",
  };
  const factory = await ethers.getContractFactory("TreasuryLaunch"), launch = await factory.deploy(terms, FUNDS);
  const receipt = (await launch.deploymentTransaction()!.wait())!, logs = receipt.logs.flatMap((l) => launch.interface.parseLog(l) ?? []);
  const [list, safe] = logs.find((l) => l.name === "Launched")!.args as unknown as [string, string];
  const funds = await Promise.all(logs.filter((l) => l.name === "FundLaunched").map(async ({ args }) => ({
    index: Number(args.index), name: args.name as string,
    share: await ethers.getContractAt("FundShare", args.share), oracle: await ethers.getContractAt("NavOracle", args.oracle), router: await ethers.getContractAt("SubscriptionRouter", args.router),
  })));
  return { owner, manager, trustee, feeTo, keeper, alice, usdt, terms, factory, launch, receipt, funds, registry: await ethers.getContractAt("InvestorRegistry", list), vault: await ethers.getContractAt("StableVault", safe) };
}

describe("TreasuryLaunch: everything in one transaction", () => {
  it("makes every part, joined up, with each job given to the wallet it was meant for", async () => {
    const { owner, manager, trustee, feeTo, keeper, terms, registry, vault, funds } = await loadFixture(fixture);
    expect(funds.map((f) => [f.index, f.name])).to.deep.equal(FUNDS.map((f, i) => [i, f.name]));
    for (const [i, { share, oracle, router }] of funds.entries()) {
      expect([await share.name(), await share.symbol(), await share.registry()]).to.deep.equal([FUNDS[i].name, FUNDS[i].symbol, await registry.getAddress()]);
      expect([await oracle.latestNav(), await oracle.nextNonce(), await oracle.maxAge(), await oracle.maxDeltaBps()]).to.deep.equal([FUNDS[i].openingNav, 1n, BigInt(terms.maxAge), 500n]);
      const signs = await oracle.MANAGER_ROLE();
      expect([await oracle.hasRole(signs, manager.address), await oracle.hasRole(signs, owner.address)]).to.deep.equal([true, false]);
      expect([await router.stable(), await router.share(), await router.oracle(), await router.registry()]).to.deep.equal([terms.stable, await share.getAddress(), await oracle.getAddress(), await registry.getAddress()]);
      expect([await router.trustee(), await router.feeRecipient(), await router.feeBps()]).to.deep.equal([trustee.address, feeTo.address, 25n]);
      for (const c of [oracle, router]) expect(await c.hasRole(ethers.ZeroHash, owner.address)).to.equal(true);
    }
    expect([await vault.asset(), await vault.referenceApyBps(), await vault.referenceSource()]).to.deep.equal([terms.stable, 312n, "DefiLlama test"]);
    expect([await vault.name(), await vault.symbol()]).to.deep.equal(["Bulan Stablecoin Vault", "bulanUSDT"]);
    expect(await vault.referenceUpdatedAt()).to.be.greaterThan(0n);
    expect([await vault.hasRole(await vault.KEEPER_ROLE(), keeper.address), await vault.hasRole(ethers.ZeroHash, owner.address)]).to.deep.equal([true, true]);
    expect([await registry.hasRole(ethers.ZeroHash, owner.address), await registry.selfCertifyEnabled()]).to.deep.equal([true, true]);
  });

  it("leaves nobody who can print units, take them, or let anyone else in", async () => {
    const { owner, manager, trustee, keeper, alice, launch, funds } = await loadFixture(fixture);
    for (const { share, router } of funds) {
      const maker = await share.ROUTER_ROLE();
      expect(await share.hasRole(maker, await router.getAddress())).to.equal(true);
      for (const who of [owner.address, manager.address, trustee.address, keeper.address, await launch.getAddress()]) {
        expect([await share.hasRole(ethers.ZeroHash, who), await share.hasRole(maker, who)]).to.deep.equal([false, false]);
      }
      const refused = (p: Promise<unknown>) => expect(p).to.be.revertedWithCustomError(share, "AccessControlUnauthorizedAccount");
      await refused(share.connect(owner).mint(owner.address, E18));
      await refused(share.connect(owner).burn(alice.address, 1n));
      await refused(share.connect(owner).escrow(alice.address, 1n));
      await refused(share.connect(owner).grantRole(maker, owner.address));
    }
    // Nothing is left in the launch itself: no jobs, no functions, no money.
    expect(launch.interface.fragments.filter((f) => f.type === "function")).to.have.length(0);
  });

  it("is open for business at once: buy at the opening price, take a signed one, and get paid out", async () => {
    const { manager, trustee, feeTo, alice, usdt, registry, funds } = await loadFixture(fixture);
    const { share, oracle, router } = funds[1];
    await usdt.connect(alice).faucet();
    await usdt.connect(alice).approve(await router.getAddress(), 1000n * E18);
    await registry.connect(alice).selfCertify();
    await router.connect(alice).subscribe(1000n * E18, 0, id("a"));
    const units = await share.balanceOf(alice.address);
    expect(units).to.equal((9975n * E18) / 10n);
    expect([await usdt.balanceOf(trustee.address), await usdt.balanceOf(feeTo.address)]).to.deep.equal([(9975n * E18) / 10n, (25n * E18) / 10n]);

    const { chainId } = await ethers.provider.getNetwork(), { name, version } = await oracle.eip712Domain();
    expect(name).to.equal("Bulan fund price");
    const post = async (nav: bigint, nonce: number) => {
      const value = { nav, asOf: await time.latest(), nonce };
      return oracle.submit(value, await manager.signTypedData({ name, version, chainId, verifyingContract: await oracle.getAddress() }, { NavUpdate: [{ name: "nav", type: "uint256" }, { name: "asOf", type: "uint64" }, { name: "nonce", type: "uint64" }] }, value));
    };
    await expect(post(E18 + E18 / 1000n, 0)).to.be.revertedWithCustomError(oracle, "BadNonce"); // the opening price was number 0
    await expect(post(2n * E18, 1)).to.be.revertedWithCustomError(oracle, "JumpTooLarge");
    await post(E18 + E18 / 1000n, 1);

    await router.connect(alice).requestRedeem(units, id("b"));
    const paid = (units * 1001n) / 1000n;
    await usdt.connect(trustee).approve(await router.getAddress(), paid);
    await usdt.connect(feeTo).transfer(trustee.address, (25n * E18) / 10n);
    await router.connect(trustee).settleRedemption(id("b"));
    expect(await share.totalSupply()).to.equal(0n);
    expect(await usdt.balanceOf(alice.address)).to.equal(9_000n * E18 + paid);
  });

  it("fits in one transaction on BNB Chain, with room to spare", async () => {
    const { factory, terms, receipt } = await loadFixture(fixture);
    const { data } = await factory.getDeployTransaction(terms, FUNDS);
    expect((data.length - 2) / 2).to.be.lessThan(49_152); // the most code one transaction may carry
    expect(receipt.gasUsed).to.be.lessThan(15_000_000n); // one transaction may use 16,777,216
  });

  it("won't launch with a job left empty or a fee above 1%, and then nothing is made", async () => {
    const { factory, terms, funds } = await loadFixture(fixture);
    const launch = (change: Partial<typeof terms>) => factory.deploy({ ...terms, ...change }, FUNDS);
    for (const job of ["owner", "manager", "keeper"] as const) await expect(launch({ [job]: ethers.ZeroAddress })).to.be.revertedWithCustomError(factory, "ZeroAddress");
    for (const job of ["trustee", "feeRecipient"] as const) await expect(launch({ [job]: ethers.ZeroAddress })).to.be.revertedWithCustomError(funds[0].router, "ZeroAddress");
    await expect(launch({ feeBps: 101 })).to.be.revertedWithCustomError(funds[0].router, "FeeTooHigh");
  });

  it("opens without a rate or a price when there's none to give, and stays shut until there is", async () => {
    const { factory, terms, alice } = await loadFixture(fixture);
    const launch = await factory.deploy({ ...terms, vaultApyBps: 0, vaultSource: "" }, [{ ...FUNDS[1], openingNav: 0 }]);
    const logs = (await launch.deploymentTransaction()!.wait())!.logs.flatMap((l) => launch.interface.parseLog(l) ?? []);
    const vault = await ethers.getContractAt("StableVault", logs.find((l) => l.name === "Launched")!.args.vault), { oracle, router } = logs.find((l) => l.name === "FundLaunched")!.args;
    expect([await vault.referenceApyBps(), await vault.referenceUpdatedAt()]).to.deep.equal([0n, 0n]);
    const price = await ethers.getContractAt("NavOracle", oracle);
    expect(await price.nextNonce()).to.equal(0n);
    await expect((await ethers.getContractAt("SubscriptionRouter", router)).connect(alice).quote(E18)).to.be.revertedWithCustomError(price, "NoNav");
  });
});
