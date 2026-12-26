import { parseEther, zeroHash, type Address, type Hex } from "viem";
import { DAY, setup, usd } from "./fixture.js";

export const ONE = 10n ** 12n;
export const State = { Open: 0, Closing: 1, Done: 2, Off: 3 };
type World = Awaited<ReturnType<typeof setup>>;
type Person = World["ann"];

/** A vault with a private side. `yielded` is interest paid in before anybody uses it, so a share isn't worth exactly one dollar. */
export async function vaultSide({ window = 300, patience = DAY, minOrders = 3, moody = false, yielded = "23.4567" } = {}) {
  const f = await setup();
  const { viem, usdt, admin, at, money, fhevm, time } = f, live = "splashz-treasury-contracts/contracts";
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
  const coin = { money, shares };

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
  return { ...f, vault, launch, shares, desk, pay, stock, order, has, opened, info, cutoff, settle, window, patience };
}
export type VaultSide = Awaited<ReturnType<typeof vaultSide>>;
