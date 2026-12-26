// Copies what the app's Publish page needs to put our contracts on the chain from a browser wallet.
// Run after `npm run compile` whenever one of these contracts changes.
import { readFileSync, writeFileSync } from "node:fs";
const FILES = { BothSides: "both-sides.json", RangeKeeper: "range-helper.json", LoopKeeper: "loop-helper.json", TreasuryLaunch: "treasury-launch.json", VaultLaunch: "vault-launch.json" };
/** Contracts that share a file with another one. */
const IN = { VaultLaunch: "LendVault" };
for (const [name, file] of Object.entries(FILES)) {
  const { abi, bytecode } = JSON.parse(readFileSync(new URL(`../artifacts/contracts/${IN[name] ?? name}.sol/${name}.json`, import.meta.url), "utf8"));
  writeFileSync(new URL(`../../web/src/config/${file}`, import.meta.url), JSON.stringify({ abi: abi.filter((x) => x.type === "constructor"), bytecode }) + "\n");
  console.log(`Wrote web/src/config/${file}`);
}
