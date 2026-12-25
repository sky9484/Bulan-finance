import { expect } from "chai";
import { ethers } from "hardhat";
import { loadFixture, time } from "@nomicfoundation/hardhat-network-helpers";

const E18 = 10n ** 18n;
const id = (s: string) => ethers.id(s);

async function fixture() {
  const [admin, manager, trustee, feeTo, alice, bob] = await ethers.getSigners();
  const usdt = await (await ethers.getContractFactory("MockUSDT")).deploy(admin.address);
  const registry = await (await ethers.getContractFactory("InvestorRegistry")).deploy(admin.address, true);
  const share = await (await ethers.getContractFactory("FundShare")).deploy("Money Market Fund", "MMF", await registry.getAddress(), admin.address);
  const oracle = await (await ethers.getContractFactory("NavOracle")).deploy(admin.address, manager.address, 7 * 24 * 3600, 500, 0);
  const router = await (await ethers.getContractFactory("SubscriptionRouter")).deploy(
    await usdt.getAddress(), await share.getAddress(), await oracle.getAddress(), await registry.getAddress(),
    trustee.address, feeTo.address, 25, admin.address,
  );
  await share.grantRole(await share.ROUTER_ROLE(), await router.getAddress());

  const { chainId } = await ethers.provider.getNetwork();
  const value = { nav: E18, asOf: await time.latest(), nonce: 0 };
  const sig = await manager.signTypedData(
    { name: "Bulan fund price", version: "1", chainId, verifyingContract: await oracle.getAddress() },
    { NavUpdate: [{ name: "nav", type: "uint256" }, { name: "asOf", type: "uint64" }, { name: "nonce", type: "uint64" }] },
    value,
  );
  await oracle.submit(value, sig);

  for (const s of [alice, bob]) {
    await registry.connect(s).selfCertify();
    await usdt.connect(s).faucet();
    await usdt.connect(s).approve(await router.getAddress(), 1000n * E18);
    await router.connect(s).subscribe(1000n * E18, 0, id(`sub-${s.address}`));
  }
  await usdt.connect(trustee).approve(await router.getAddress(), ethers.MaxUint256);
  return { admin, trustee, alice, bob, usdt, registry, share, router };
}

describe("Withdrawals: an investor can always find their open requests", () => {
  it("lists every open request, and drops one once it is paid or cancelled", async () => {
    const { router, trustee, alice, bob } = await loadFixture(fixture);
    expect(await router.openRedemptions(alice.address)).to.deep.equal([]);

    for (const o of ["a1", "a2", "a3"]) await router.connect(alice).requestRedeem(10n * E18, id(o));
    await router.connect(bob).requestRedeem(5n * E18, id("b1"));
    expect([...(await router.openRedemptions(alice.address))]).to.have.members([id("a1"), id("a2"), id("a3")]);
    expect([...(await router.openRedemptions(bob.address))]).to.deep.equal([id("b1")]);

    await router.connect(trustee).settleRedemption(id("a1"));
    expect([...(await router.openRedemptions(alice.address))]).to.have.members([id("a2"), id("a3")]);
    await router.connect(alice).cancelRedemption(id("a3"));
    expect([...(await router.openRedemptions(alice.address))]).to.deep.equal([id("a2")]);
    expect([...(await router.openRedemptions(bob.address))]).to.deep.equal([id("b1")]);
  });

  it("shows the trustee everything still to be paid, a page at a time", async () => {
    const { trustee, alice, bob, router } = await loadFixture(fixture);
    const list = async (from: number, max: number) => { const { page, total } = await router.pendingRedemptions(from, max); return { page: [...page].sort(), total: Number(total) }; };
    expect(await list(0, 50)).to.deep.equal({ page: [], total: 0 });
    for (const [who, order] of [[alice, "r1"], [bob, "r2"], [alice, "r3"]] as const) await router.connect(who).requestRedeem(10n * E18, id(order));
    expect(await list(0, 50)).to.deep.equal({ page: [id("r1"), id("r2"), id("r3")].sort(), total: 3 });
    const pages = [...(await list(0, 2)).page, ...(await list(2, 2)).page];
    expect(pages.sort()).to.deep.equal([id("r1"), id("r2"), id("r3")].sort());
    expect(await list(3, 2)).to.deep.equal({ page: [], total: 3 });
    await router.connect(trustee).settleRedemption(id("r2"));
    await router.connect(alice).cancelRedemption(id("r1"));
    expect(await list(0, 50)).to.deep.equal({ page: [id("r3")], total: 1 });
  });

  it("keeps a request open when the trustee cannot pay", async () => {
    const { router, usdt, trustee, alice } = await loadFixture(fixture);
    await router.connect(alice).requestRedeem(10n * E18, id("a1"));
    await usdt.connect(trustee).approve(await router.getAddress(), 0);
    await expect(router.connect(trustee).settleRedemption(id("a1"))).to.be.revertedWithCustomError(usdt, "ERC20InsufficientAllowance");
    expect([...(await router.openRedemptions(alice.address))]).to.deep.equal([id("a1")]);
  });
});

describe("Withdrawals: units cannot get stuck", () => {
  it("returns the units on cancel even if the investor lost eligibility while waiting", async () => {
    const { router, registry, share, admin, alice } = await loadFixture(fixture);
    const units = await share.balanceOf(alice.address);
    await router.connect(alice).requestRedeem(units, id("a1"));
    await registry.connect(admin).setEligible(alice.address, false);

    await router.connect(alice).cancelRedemption(id("a1"));
    expect(await share.balanceOf(alice.address)).to.equal(units);
    expect(await share.balanceOf(await router.getAddress())).to.equal(0n);
  });

  it("still pays an investor who lost eligibility while waiting", async () => {
    const { router, registry, share, usdt, admin, trustee, alice } = await loadFixture(fixture);
    const units = await share.balanceOf(alice.address);
    await router.connect(alice).requestRedeem(units, id("a1"));
    await registry.connect(admin).setEligible(alice.address, false);
    const before = await usdt.balanceOf(alice.address);
    await router.connect(trustee).settleRedemption(id("a1"));
    expect(await usdt.balanceOf(alice.address)).to.equal(before + units);
  });

  it("refuses units sent straight to the router, which nobody could get back", async () => {
    const { router, share, alice, bob } = await loadFixture(fixture);
    const to = await router.getAddress();
    await expect(share.connect(alice).transfer(to, 1n)).to.be.revertedWithCustomError(share, "UseRequestRedeem");
    await share.connect(alice).approve(bob.address, 1n);
    await expect(share.connect(bob).transferFrom(alice.address, to, 1n)).to.be.revertedWithCustomError(share, "UseRequestRedeem");
  });

  it("an investor who lost eligibility still cannot pass units on or receive more", async () => {
    const { registry, share, admin, alice, bob } = await loadFixture(fixture);
    await registry.connect(admin).setEligible(alice.address, false);
    await expect(share.connect(alice).transfer(bob.address, 1n)).to.be.revertedWithCustomError(share, "NotEligible").withArgs(alice.address);
    await expect(share.connect(bob).transfer(alice.address, 1n)).to.be.revertedWithCustomError(share, "NotEligible").withArgs(alice.address);
  });
});
