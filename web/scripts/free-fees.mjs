// Tells MegaFuel, BNB Chain's fee payer, which contracts your pot pays fees for: Bulan's own, and no others.
// `npm run free-fees` shows the list. `npm run free-fees -- --yes` adds it. See docs/SIGN_IN.md.
import { readFileSync } from "node:fs";

const read = (file) => JSON.parse(readFileSync(new URL(`../src/config/${file}`, import.meta.url), "utf8"));
const open = read("deployment.bscTestnet.json"), sealed = read("private.bscTestnet.json");
const list = [
  ["Test USDT", open.stable],
  ["Investor list", open.registry],
  ["Stablecoin Vault", open.vault],
  ...open.funds.flatMap((f) => [[f.name, f.router], [`${f.name} units`, f.share]]),
  ["Sealed USDT", sealed.money],
  ["Assistant's memory", sealed.memory],
  ...Object.entries(sealed.funds).flatMap(([key, f]) => {
    const name = open.funds.find((x) => x.key === key)?.name ?? key;
    return [[`Sealed ${name} units`, f.units], [`${name} private orders`, f.buy], [`${name} private withdrawals`, f.exit]];
  }),
].filter(([, address]) => /^0x[0-9a-fA-F]{40}$/.test(address ?? "") && !/^0x0+$/.test(address));

console.log(`\nYour pot would pay the network fee for these ${list.length} contracts on BNB testnet:\n`);
for (const [name, address] of list) console.log(`  ${address}  ${name}`);
if (/^0x0+$/.test(sealed.money)) console.log("\nThe private contracts aren't published yet. Run this again once they are.");

const key = process.env.MEGAFUEL_API_KEY, policy = process.env.MEGAFUEL_POLICY_ID;
if (!process.argv.includes("--yes")) console.log("\nNothing was changed. To add them:  npm run free-fees -- --yes\n");
else if (!key || !policy) {
  console.error("\nNothing was changed. Put MEGAFUEL_API_KEY and MEGAFUEL_POLICY_ID in web/.env.local first.\n");
  process.exitCode = 1;
} else {
  try {
    const answer = await fetch(`https://open-platform-ap.nodereal.io/${encodeURIComponent(key)}/megafuel`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "pm_addToWhitelist", params: [{ policyUuid: policy, whitelistType: "ToAccountWhitelist", values: list.map(([, address]) => address) }] }),
      signal: AbortSignal.timeout(20_000),
    });
    const body = await answer.json().catch(() => null);
    if (!answer.ok || !body || body.error) throw new Error(body?.error?.message ?? `NodeReal answered ${answer.status}`);
    console.log("\nAdded. Your pot now pays the fee for these contracts.\n");
  } catch (e) {
    // The key is part of the address we call, so it's cut out of anything we print.
    console.error(`\nNot added. ${String(e.message).replaceAll(key, "[your key]")}\n`);
    process.exitCode = 1;
  }
}
