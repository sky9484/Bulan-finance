import { network } from "hardhat";
import { getAddress, parseEther, parseUnits, zeroHash, type Address, type Hex } from "viem";

/** Everything the private desks need, with the fund contracts that are already live on BNB testnet. */
export const DAY = 86_400;
export const usd = (n: string | number) => parseUnits(String(n), 6);
export const NAV = parseEther("1.0254");

export async function setup({ window = 600, patience = DAY, minOrders = 3, nav = NAV, selfCertify = true, feeBps = 25 } = {}) {
  const { fhevm: kit, viem, networkHelpers: time } = await network.create();
  // Reading needs a permission that starts "now" by this computer's clock, and the test chain's clock only moves with its blocks.
  // So the chain is kept a minute ahead before anything is read. Without this, a slow computer fails tests that are fine.
  const ahead = async () => {
    const want = Math.floor(Date.now() / 1000) + 60;
    if ((await time.time.latest()) < want - 30) await time.time.increaseTo(want);
  };
  const helpers = new Proxy(kit.helpers, {
    get: (on, name) => {
      const does = Reflect.get(on, name) as unknown;
      if (typeof does !== "function") return does;
      return String(name).startsWith("decrypt") ? async (...a: unknown[]) => { await ahead(); return does.apply(on, a); } : does.bind(on);
    },
  }) as typeof kit.helpers;
  const fhevm = { helpers, client: kit.client, computeTransactionHCU: kit.computeTransactionHCU.bind(kit) };
  const all = await viem.getWalletClients();
  const [admin, manager, trustee, fees, registrar, ann, ben, cho, dan, eve] = all;
  const reads = await viem.getPublicClient();
  const live = "splashz-treasury-contracts/contracts";

  const usdt = await viem.deployContract(`${live}/MockUSDT.sol:MockUSDT` as "MockUSDT", [admin.account.address]);
  const registry = await viem.deployContract(`${live}/InvestorRegistry.sol:InvestorRegistry` as "InvestorRegistry", [admin.account.address, selfCertify]);
  const share = await viem.deployContract(`${live}/FundShare.sol:FundShare` as "FundShare", ["Shariah Income Fund", "SIF", registry.address, admin.account.address]);
  const oracle = await viem.deployContract(`${live}/NavOracle.sol:NavOracle` as "NavOracle", [admin.account.address, manager.account.address, BigInt(7 * DAY), 500, 0n]);
  const router = await viem.deployContract(`${live}/SubscriptionRouter.sol:SubscriptionRouter` as "SubscriptionRouter", [usdt.address, share.address, oracle.address, registry.address, trustee.account.address, fees.account.address, feeBps, admin.account.address]);
  await share.write.grantRole([await share.read.ROUTER_ROLE(), router.address]);
  await usdt.write.approve([router.address, 2n ** 256n - 1n], { account: trustee.account });

  const now = async () => Number((await reads.getBlock()).timestamp);
  const postPrice = async (price: bigint) => {
    const message = { nav: price, asOf: BigInt(await now()), nonce: await oracle.read.nextNonce() };
    const signature = await manager.signTypedData({
      domain: { name: "Bulan fund price", version: "1", chainId: await reads.getChainId(), verifyingContract: oracle.address },
      types: { NavUpdate: [{ name: "nav", type: "uint256" }, { name: "asOf", type: "uint64" }, { name: "nonce", type: "uint64" }] },
      primaryType: "NavUpdate", message,
    });
    await oracle.write.submit([message, signature]);
  };
  await postPrice(nav);

  const money = await viem.deployContract("SealedUSDT", [usdt.address]);
  const units = await viem.deployContract("SealedUnits", ["Sealed Shariah Income Fund", "cSIF", router.address, registrar.account.address]);
  const buy = await viem.deployContract("BuyDesk", [money.address, units.address, router.address, window, patience, minOrders, usd(1)]);
  const exit = await viem.deployContract("ExitDesk", [units.address, money.address, router.address, window, patience, minOrders, usd(1)]);
  await units.write.setExitDesk([exit.address]);

  type Person = (typeof all)[number];
  const at = (p: Person) => getAddress(p.account.address);
  /** Give someone test USDT, approve them for the fund, and seal some of it. */
  const join = async (p: Person, sealed: string) => {
    await usdt.write.mint([at(p), parseEther("100000")]);
    if (selfCertify) await registry.write.selfCertify({ account: p.account }); else await registry.write.setEligible([at(p), true]);
    await usdt.write.approve([money.address, 2n ** 256n - 1n], { account: p.account });
    await money.write.wrap([at(p), parseEther(sealed)], { account: p.account });
  };
  const seal = async (value: bigint, contract: Address, p: Person) => {
    const { externalEuint64, inputProof } = await fhevm.helpers.encryptUint64({ value, contractAddress: contract, userAddress: at(p) });
    return [externalEuint64, inputProof] as const;
  };
  const token = { money, units };
  /** Send a sealed order to a desk. */
  const order = async (kind: "money" | "units", desk: Address, p: Person, amount: string) => {
    const t = token[kind], [handle, proof] = await seal(usd(amount), t.address, p);
    return t.write.confidentialTransferAndCall([desk, handle, proof, "0x"], { account: p.account });
  };
  /** What a person sees when they open their own balance. */
  const mine = async (kind: "money" | "units", p: Person) => {
    const handle = await token[kind].read.confidentialBalanceOf([at(p)]);
    return handle === zeroHash ? 0n : fhevm.helpers.decryptUint64({ euint64: handle, contractAddress: token[kind].address, userAddress: at(p) });
  };
  /** Anyone can do this: read the opened total with Zama's proof, and hand it to the desk. */
  const open = async (kind: "buy" | "exit", id: bigint) => {
    const desk = { buy, exit }[kind], from = kind === "buy" ? money : units;
    const handle = await from.read.unwrapAmount([await desk.read.unwrapRequestId([id])]);
    const { clearValue, checkSignaturesArgs } = await fhevm.helpers.decryptPublicUint64WithSignatures({ euint64: handle });
    return { total: clearValue, args: [id, clearValue, checkSignaturesArgs.decryptionProof as Hex] as const };
  };
  return { fhevm, viem, time, reads, admin, manager, trustee, fees, registrar, ann, ben, cho, dan, eve, usdt, registry, share, oracle, router, money, units, buy, exit, at, join, seal, order, mine, open, postPrice, now, window, patience };
}
