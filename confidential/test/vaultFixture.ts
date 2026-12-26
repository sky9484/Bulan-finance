import { getContractAddress, parseEther, zeroHash, type Address, type Hex } from "viem";
import { DAY, setup, usd } from "./fixture.js";

export const ONE = 10n ** 12n;
export const State = { Open: 0, Closing: 1, Done: 2, Off: 3 };
const live = "splashz-treasury-contracts/contracts";
type World = Awaited<ReturnType<typeof setup>>;
/** Our two sealed dollars have the same functions. */
type Sealed = World["money"];
type Person = World["ann"];

/** A vault with a private side. `yielded` is interest paid in before anybody uses it, so a share isn't worth exactly one dollar. */
export async function vaultSide({ window = 300, patience = DAY, minOrders = 3, moody = false, yielded = "23.4567" } = {}) {
  const f = await setup();
  const { viem, usdt, admin, at, money } = f;
  const vault = moody
    ? await viem.deployContract("MoodyVault", [usdt.address])
    : await viem.deployContract(`${live}/StableVault.sol:StableVault` as "StableVault", [usdt.address, admin.account.address, admin.account.address, 244n, "test"]);
  await usdt.write.mint([at(admin), parseEther("100000000")]);
  await usdt.write.approve([vault.address, 2n ** 256n - 1n]);
  await vault.write.deposit([parseEther("1000"), at(admin)]);
  /** Interest: money paid in, with no shares for it. */
  const pay = (amount: string) => usdt.write.transfer([vault.address, parseEther(amount)]);
  if (Number(yielded)) await pay(yielded);
  const launch = await viem.deployContract("PrivateVaultLaunch", [vault.address, money.address, "Sealed Stablecoin Vault", "sVault", window, patience, minOrders, usd(1)]);
  const shares = await viem.getContractAt("SealedShares", await launch.read.shares()), desk = await viem.getContractAt("VaultDesk", await launch.read.desk());

  /** Give someone sealed USDT and sealed shares to play with. */
  const stock = async (p: Person, usdts = "5000", held = "5000") => {
    await f.join(p, usdts);
    if (!Number(held)) return;
    await usdt.write.mint([at(p), parseEther("20000")]);
    await usdt.write.approve([vault.address, 2n ** 256n - 1n], { account: p.account });
    await vault.write.deposit([parseEther("20000"), at(p)], { account: p.account });
    await vault.write.approve([shares.address, 2n ** 256n - 1n], { account: p.account });
    await shares.write.wrap([at(p), parseEther(held) * 10n ** 6n], { account: p.account });
  };
  return { ...f, vault, launch, shares, desk, pay, stock, ...deskWork(f, money, shares, desk, window), window, patience };
}

/**
 * The same private side for the vault that lends USDC on Venus: a coin with six decimals, a sealed coin of its own, and interest that
 * arrives by itself. Venus is a stand-in here. The rehearsal on a copy of BNB testnet uses the real one.
 */
export async function usdcSide() {
  const f = await setup(), { viem, at, admin, eve } = f;
  const venus = await viem.deployContract(`${live}/mocks/MockSavings.sol:MockSavings` as "MockSavings", [6]), usdc = await viem.getContractAt(`${live}/mocks/MockVenus.sol:MockCoin` as "MockCoin", await venus.read.underlying());
  const vault = await viem.deployContract(`${live}/LendVault.sol:LendVault` as "LendVault", [usdc.address, venus.address, "Bulan USDC Vault", "bulanUSDC"]);
  const second = await viem.deployContract("SecondLaunch", [usdc.address, "Sealed Test USDC", "cUSDC", f.registry.address, 7 * DAY, [at(eve)], ["0x4d59"], ["Demo Audit Firm"]]);
  const money = await viem.getContractAt("SealedDollar", await second.read.coin()), book = await viem.getContractAt("AuditBook", await second.read.book());
  /** The app works these addresses out from the launches’ own, so their order must never change. */
  const worked = [1n, 2n, 3n].map((nonce) => getContractAddress({ from: second.address, nonce })), papersAt = await second.read.papers();
  const launch = await viem.deployContract("PrivateVaultLaunch", [vault.address, money.address, "Sealed USDC Vault", "sUSDC", 300, DAY, 3, usd(1)]);
  const shares = await viem.getContractAt("SealedShares", await launch.read.shares()), desk = await viem.getContractAt("VaultDesk", await launch.read.desk());
  const MAX = 2n ** 256n - 1n;
  /** Someone with plain USDC, who seals some of it, and seals some shares of the vault too. */
  const stock = async (p: Person, sealed = "5000", held = "5000") => {
    await usdc.write.make([at(p), usd(1_000_000)]);
    for (const who of [money.address, vault.address]) await usdc.write.approve([who, MAX], { account: p.account });
    if (Number(sealed)) await money.write.wrap([at(p), usd(sealed)], { account: p.account });
    if (!Number(held)) return;
    await vault.write.deposit([usd(20_000), at(p)], { account: p.account });
    await vault.write.approve([shares.address, MAX], { account: p.account });
    await shares.write.wrap([at(p), usd(held) * 10n ** 6n], { account: p.account });
  };
  // Venus has already paid some interest, so a share isn't worth exactly one dollar.
  await stock(admin, "0", "0"); await vault.write.deposit([usd(1_000), at(admin)]); await venus.write.grow([234n]); await venus.write.accrueInterest();
  return { ...f, venus, usdc, vault, second, worked, papersAt, book, money, launch, shares, desk, stock, ...deskWork(f, money, shares, desk, 300) };
}

/** Everything people do at a vault's desk, whichever coin it takes. */
function deskWork(f: World, money: Sealed, shares: Awaited<ReturnType<typeof f.viem.getContractAt<"SealedShares">>>, desk: Awaited<ReturnType<typeof f.viem.getContractAt<"VaultDesk">>>, window: number) {
  const { at, fhevm, time } = f, coin = { money, shares };
  const order = async (way: "in" | "out", p: Person, amount: string | bigint) => {
    const t = way === "in" ? money : shares, [h, proof] = await f.seal(typeof amount === "bigint" ? amount : usd(amount), t.address, p);
    return t.write.confidentialTransferAndCall([desk.address, h, proof, "0x"], { account: p.account });
  };
  const look = async (kind: "money" | "shares", who: Address, p?: Person) => {
    const h = await coin[kind].read.confidentialBalanceOf([who]);
    return h === zeroHash || !p ? 0n : fhevm.helpers.decryptUint64({ euint64: h, contractAddress: coin[kind].address, userAddress: at(p) });
  };
  const has = (kind: "money" | "shares", p: Person) => look(kind, at(p), p);
  /** Anyone can do this: ask Zama to open what the desk made public, with a proof for each side. */
  const opened = async (id: bigint) => {
    const one = async (h: Hex) => {
      if (h === zeroHash) return [0n, "0x" as Hex] as const;
      const { clearValue, checkSignaturesArgs } = await fhevm.helpers.decryptPublicUint64WithSignatures({ euint64: h });
      return [clearValue, checkSignaturesArgs.decryptionProof as Hex] as const;
    };
    const [m, s] = await desk.read.toOpen([id]), [movedIn, inProof] = await one(m), [movedOut, outProof] = await one(s);
    return { movedIn, movedOut, args: [id, movedIn, inProof, movedOut, outProof] as const };
  };
  const info = async (id: bigint) => (await desk.read.batch([id]))[0];
  const cutoff = () => time.time.increase(window);
  /** Close the open batch and finish it. */
  const settle = async (between?: () => Promise<unknown>) => {
    const id = await desk.read.current();
    await cutoff();
    await desk.write.close({ account: f.eve.account });
    await between?.();
    const o = await opened(id);
    await desk.write.finish([...o.args], { account: f.eve.account });
    return { id, ...o, info: await info(id) };
  };
  return { order, has, opened, info, cutoff, settle };
}
export type VaultSide = Awaited<ReturnType<typeof vaultSide>>;
