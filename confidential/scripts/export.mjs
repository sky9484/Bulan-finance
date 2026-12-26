// Copies what the app needs to publish and call the contracts. Run after every `npm run build`.
import { readFileSync, writeFileSync } from "node:fs";
const names = ["SealedUSDT", "MemoryBook", "SealedUnits", "BuyDesk", "ExitDesk", "PrivateVaultLaunch"];
const out = Object.fromEntries(names.map((n) => {
  const { abi, bytecode } = JSON.parse(readFileSync(new URL(`../artifacts/contracts/${n}.sol/${n}.json`, import.meta.url), "utf8"));
  // Publishing needs the constructor, the one call that joins units to their desk, and where the launcher put its two contracts.
  return [n, { abi: abi.filter((x) => x.type === "constructor" || x.name === "setExitDesk" || (n === "PrivateVaultLaunch" && ["shares", "desk"].includes(x.name))), bytecode }];
}));
writeFileSync(new URL("../../web/src/config/private-contracts.json", import.meta.url), JSON.stringify(out) + "\n");
console.log("Wrote web/src/config/private-contracts.json");
