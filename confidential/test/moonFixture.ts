import { encodeAbiParameters, getContractAddress, keccak256, parseEther, zeroAddress, zeroHash, type Address, type Hex } from "viem";
import { usd } from "./fixture.js";
import { vaultSide } from "./vaultFixture.js";

/** Prices here are times 2^40. */
export const ONE = 1n << 40n;

export const MOON = 2_551_443, HOUR = 3600;
export const Goes = { stay: 0, wallet: 1, fund: 2 }, Side = { None: 0, Opening: 1, Paid: 2, Off: 3 }, Night = { Waiting: 0, Counting: 1, Closing: 2, Done: 3 };
type Base = Awaited<ReturnType<typeof vaultSide>>;
type Person = Base["ann"];

/** Savings that pay at full moon, on top of the vault, the sealed coins and the fund that are already live. */
export async function moonSide({ fees = [1000, 500, 100] as [number, number, number], first = 1000, yielded = "23.4567" } = {}) {
  const f = await vaultSide({ yielded }), { viem, money, shares, registry, trustee, at, router, units, fhevm, time, now, eve } = f;
  const start = await now(), nights = [first, first + MOON, first + 2 * MOON].map((n) => start + n);
  const launch = await viem.deployContract("MoonLaunch", [money.address, shares.address, at(trustee), fees, [HOUR, 86_400, MOON], [30 * 86_400, MOON], nights, [{ units: units.address, router: router.address }]]);
  const moon = await viem.getContractAt("Moon", await launch.read.moon()), family = await viem.getContractAt("Family", await launch.read.family());
  /** The app works these addresses out from the launch’s own, so their order must never change. */
  const worked = [1n, 2n].map((nonce) => getContractAddress({ from: launch.address, nonce }));

  /** Move sealed shares in, without showing how many. */
  const move = async (p: Person, amount: string | bigint, goes: number = Goes.stay, to: Address = goes ? at(p) : zeroAddress) => {
    const [h, proof] = await f.seal(typeof amount === "bigint" ? amount : usd(amount), shares.address, p);
    return shares.write.confidentialTransferAndCall([moon.address, h, proof, encodeAbiParameters([{ type: "uint8" }, { type: "address" }], [goes, to])], { account: p.account });
  };
  const read = async (handle: Hex, p: Person, where: Address = moon.address) => handle === zeroHash ? 0n : fhevm.helpers.decryptUint64({ euint64: handle, contractAddress: where, userAddress: at(p) });
  /** What a person sees of their own savings. */
  const saved = async (p: Person) => { const m = await moon.read.memberOf([at(p)]); return { ...m, shares: await read(m.shares as Hex, p), cost: await read(m.cost as Hex, p) }; };
  const coin = { money, shares, units };
  const holds = async (kind: keyof typeof coin, p: Person) => read(await coin[kind].read.confidentialBalanceOf([at(p)]), p, coin[kind].address);
  const until = async (when: number) => { if ((await now()) < when) await time.time.increaseTo(when); };
  const fullMoon = async (id = 0) => until(Number(await moon.read.nightAt([id])));
  /** Ask Zama for one place's total, and finish it. */
  const settle = async (id: number, which: number) => {
    const h = await moon.read.toOpen([id, which]);
    if (h === zeroHash) return null;
    const { clearValue, checkSignaturesArgs } = await fhevm.helpers.decryptPublicUint64WithSignatures({ euint64: h });
    await moon.write.settle([id, which, clearValue, checkSignaturesArgs.decryptionProof as Hex], { account: eve.account });
    return { ...(await moon.read.side([id, which])), total: clearValue };
  };
  /** How long a total may wait for the vault and the fund. */
  const tooLate = async (id = 0) => until(Number((await moon.read.night([id])).closedAt) + 86_405);
  /** A whole payday: wait for the full moon, count everyone, open the totals, pay. Somebody who isn't in it presses everything. */
  const payday = async (id: number, who: Person[]) => {
    await fullMoon(id);
    for (const p of who) await moon.write.count([[at(p)]], { account: eve.account });
    const wallet = await settle(id, Goes.wallet), fund = await settle(id, Goes.fund);
    const due = []; for (const p of who) if ((await moon.read.dueTo([id, at(p)])).to !== zeroAddress) due.push(at(p));
    for (const p of due) await moon.write.pay([id, [p]], { account: eve.account });
    return { wallet, fund, night: await moon.read.night([id]) };
  };
  return { ...f, launch, worked, moon, family, nights, move, read, saved, holds, until, fullMoon, settleSide: settle, tooLate, payday, treasury: trustee };
}
/** The contract's own sums. Rounded down, always. */
export const worth = (shares: bigint, price: bigint) => (shares * price) / ONE, asShares = (money: bigint, price: bigint) => (money * ((ONE * ONE) / price)) / ONE;
export const interest = (shares: bigint, cost: bigint, price: bigint) => { const w = worth(shares, price); return w > cost ? asShares(w - cost, price) : 0n; };
export const part = (n: bigint, bps: number) => (n * ((BigInt(bps) * ONE) / 10_000n)) / ONE;
/** What's left of somebody's interest once our part is off. */
export const net = (gain: bigint, bps: number) => gain - part(gain, bps);
export const finger = (owner: Address, who: Address) => keccak256(encodeAbiParameters([{ type: "address" }, { type: "address" }], [owner, who]));
export { parseEther };
