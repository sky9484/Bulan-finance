import { ethers, network } from "hardhat";
import fs from "fs";
import path from "path";

/**
 * Puts a set you published yourself into the app. On the Publish page press "Copy the addresses", save the text in a file, then:
 *   SET=own-set.json npm run use-set
 * First it proves the set is ours: the transaction that made it must be this folder's own code, byte for byte, with the terms in the
 * file. Everything else follows from that one transaction. It only reads the chain, so it needs no key.
 */
type Files = { "deployment.bscTestnet.json": Dep; "private.bscTestnet.json"?: Side };
type Dep = { chainId: number; deployBlock: number; stable: string; registry: string; vault: string; roles: Record<string, string>; funds: Record<"key" | "name" | "share" | "oracle" | "router", string>[]; verify: { name: string; address: string; args: unknown[] }[] };
type Side = { chainId: number; money: string; funds: Record<string, Record<"units" | "buy" | "exit", string>> };

const same = (a: unknown, b: unknown) => String(a).toLowerCase() === String(b).toLowerCase();
/** `what` is what should be true. */
const must = (ok: boolean, what: string) => { if (!ok) throw new Error(`NOT TRUE: ${what} Nothing was written.`); console.log(`ok  ${what}`); };

async function main() {
  const file = process.env.SET;
  if (!file) throw new Error('Set SET to the file you saved from the Publish page, like SET=own-set.json');
  const files = JSON.parse(fs.readFileSync(file, "utf8")) as Files, dep = files["deployment.bscTestnet.json"], side = files["private.bscTestnet.json"];
  const chain = Number((await ethers.provider.getNetwork()).chainId), made = dep.verify.find((v) => v.name === "TreasuryLaunch");
  if (chain !== dep.chainId || !made) throw new Error(`That file isn't a set for this network (${network.name}).`);

  const factory = await ethers.getContractFactory("TreasuryLaunch", ethers.Wallet.createRandom()); // never signs anything, it only fills in the words
  const block = await ethers.provider.getBlock(dep.deployBlock, true), receipts = await Promise.all((block?.transactions ?? []).map((h) => ethers.provider.getTransactionReceipt(h)));
  const receipt = receipts.find((r) => r?.contractAddress && same(r.contractAddress, made.address)), tx = receipt && (await ethers.provider.getTransaction(receipt.hash));
  if (!receipt || !tx) throw new Error("The transaction that made this set isn't in the block the file names. Nothing was written.");
  const [terms, funds] = made.args as [unknown[], unknown[][]], ours = (await factory.getDeployTransaction(terms as never, funds as never)).data;
  must(tx.data === ours, "The code online is this folder's own code, byte for byte.");
  must(same(tx.from, dep.roles.deployer) && ["manager", "trustee", "feeRecipient", "keeper"].every((r) => same(dep.roles[r], tx.from)), "One wallet runs everything.");

  const logs = receipt.logs.flatMap((l) => (same(l.address, made.address) ? factory.interface.parseLog(l) ?? [] : [])), whole = logs.find((l) => l.name === "Launched")!.args;
  must(same(whole.registry, dep.registry) && same(whole.vault, dep.vault), "The investor list and the vault are the ones it made.");
  must(dep.funds.every((f, i) => { const l = logs.find((x) => x.name === "FundLaunched" && Number(x.args.index) === i)?.args; return l && l.name === f.name && same(l.share, f.share) && same(l.oracle, f.oracle) && same(l.router, f.router); }), `All ${dep.funds.length} funds are the ones it made.`);
  must(same((terms as unknown[])[0], dep.stable), "The test USDT is the one it was given.");

  for (const [key, p] of Object.entries(side?.funds ?? {})) {
    const at = (a: string) => new ethers.Contract(a, ["router", "registrar", "exitDesk", "underlying", "oracle", "fromToken", "toToken"].map((f) => `function ${f}() view returns (address)`), ethers.provider);
    const f = dep.funds.find((x) => x.key === key), [units, buy, exit] = [at(p.units), at(p.buy), at(p.exit)];
    must(!!f && same(await units.underlying(), f.share) && same(await units.oracle(), f.oracle) && same(await units.registrar(), tx.from) && same(await units.exitDesk(), p.exit), `The sealed units of ${key} belong to its fund.`);
    must(same(await buy.router(), f!.router) && same(await buy.fromToken(), side!.money) && same(await buy.toToken(), p.units), `The private buying desk of ${key} belongs to its fund.`);
    must(same(await exit.router(), f!.router) && same(await exit.fromToken(), p.units) && same(await exit.toToken(), side!.money), `The private withdrawal desk of ${key} belongs to its fund.`);
  }

  const web = path.join(__dirname, "..", "..", "web", "src", "config");
  for (const [name, body] of Object.entries(files)) { fs.writeFileSync(path.join(web, name), `${JSON.stringify(body, null, 2)}\n`); console.log(`Wrote web/src/config/${name}`); }
  console.log("Next: npm run note-code in web, then build the app again.");
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
