// Copies what the app needs to publish and call the contracts. Run after every `npm run build`.
import { readFileSync, writeFileSync } from "node:fs";
const names = ["SealedUSDT", "MemoryBook", "SealedUnits", "BuyDesk", "ExitDesk"];
const out = Object.fromEntries(names.map((n) => {
  const { abi, bytecode } = JSON.parse(readFileSync(new URL(`../artifacts/contracts/${n}.sol/${n}.json`, import.meta.url), "utf8"));
  // Publishing needs the constructor and, for units, the one call that joins the desk.
  return [n, { abi: abi.filter((x) => x.type === "constructor" || x.name === "setExitDesk"), bytecode }];
}));
writeFileSync(new URL("../../web/src/config/private-contracts.json", import.meta.url), JSON.stringify(out) + "\n");
console.log("Wrote web/src/config/private-contracts.json");
