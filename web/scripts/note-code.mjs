// Notes the fingerprint of every contract we published on BNB testnet, so the Security page can tell if one ever differs.
// Run `npm run note-code` after publishing contracts, look at the list, then commit web/src/config/code.bscTestnet.json. It only reads.
import { readFileSync, writeFileSync } from "node:fs";
import { createPublicClient, fallback, getAddress, http, keccak256 } from "viem";

const at = (file) => new URL(`../src/config/${file}`, import.meta.url), read = (file) => JSON.parse(readFileSync(at(file), "utf8"));
const open = read("deployment.bscTestnet.json"), sealed = read("private.bscTestnet.json"), lend = read("vaults.bscTestnet.json").vaults, help = read("helpers.bscTestnet.json"), was = read("code.bscTestnet.json").code;
const all = [open.stable, open.registry, open.vault, ...open.funds.flatMap((f) => [f.share, f.router, f.oracle]), sealed.money, sealed.memory, sealed.vault?.shares, sealed.vault?.desk, sealed.usdc?.money, sealed.usdc?.shares, sealed.usdc?.desk, sealed.book, sealed.papers, sealed.moon, sealed.family, ...Object.values(sealed.funds).flatMap((f) => [f.units, f.buy, f.exit]), ...Object.values(lend), help.both, help.ranges, help.loops]
  .filter((a) => /^0x[0-9a-fA-F]{40}$/.test(a ?? "") && !/^0x0+$/.test(a)).map((a) => getAddress(a));
const client = createPublicClient({ transport: fallback(["https://bsc-testnet-rpc.publicnode.com", "https://bsc-testnet.drpc.org"].map((u) => http(u))) });

if ((await client.getChainId()) !== 97) throw new Error("That isn't BNB testnet.");
const code = {};
for (const a of new Set(all)) {
  const bytes = await client.getCode({ address: a });
  if (!bytes || bytes === "0x") throw new Error(`${a} has no code on BNB testnet. Nothing was written.`);
  code[a] = keccak256(bytes);
  console.log(`${was[a] === code[a] ? "same   " : was[a] ? "CHANGED" : "new    "} ${a}`);
}
writeFileSync(at("code.bscTestnet.json"), `${JSON.stringify({ checked: new Date(Date.now() + 8 * 3_600_000).toISOString().slice(0, 10), code }, null, 2)}\n`);
console.log(`\nNoted ${Object.keys(code).length} contracts.`);
