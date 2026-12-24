// Copies what the app needs to publish the range helper. Run after `npm run compile` whenever RangeKeeper.sol changes.
import { readFileSync, writeFileSync } from "node:fs";
const { abi, bytecode } = JSON.parse(readFileSync(new URL("../artifacts/contracts/RangeKeeper.sol/RangeKeeper.json", import.meta.url), "utf8"));
writeFileSync(new URL("../../web/src/config/range-helper.json", import.meta.url), JSON.stringify({ abi: abi.filter((x) => x.type === "constructor"), bytecode }) + "\n");
console.log("Wrote web/src/config/range-helper.json");
