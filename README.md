# Bulan Finance · by Move Labs

A bridge between two pairs of worlds: **Shariah and conventional**, and **licensed funds and DeFi**. One app, held in your own wallet on **BNB Smart Chain**. This repo is the testnet build behind `earn.splashz.xyz`.

```
contracts/   Solidity 0.8.24 · Hardhat · OpenZeppelin 5   (27 tests)
web/         Next.js 15 · wagmi 2 · viem                 (landing at /, questions at /questions, legal at /legal, app at /app)
docs/        CEO review, build prompt, QA report
```

## What is real and what is not

| Piece | Status |
|---|---|
| Fund subscribe → units → redeem → settle | Real contracts on BSC testnet. NAV is EIP-712 signed by the manager key. **Fund NAVs are demo values posted by us, not real manager data.** |
| Non-custody | Subscriptions go straight from the investor to the trustee. The router's own stablecoin balance is always zero (tested). |
| Stablecoin vault | Real ERC-4626 on testnet. A keeper copies the **live Venus USDT APY** from DefiLlama on-chain and pays matching test yield. When the keeper hasn't run for two days, the app says no interest is being added. |
| Halal check | The Shariah status of a coin is only ever the ruling of the Shariah Advisory Council, Securities Commission Malaysia, with its meeting and date (checked 24 Dec 2026). **We give no ruling of our own**, and the AI is never asked for one. Prices from CoinGecko. |
| Multiply | Pairs and rates are live **mainnet** numbers from Venus, Lista and DefiLlama, with the loan's cost taken off. A same-coin USDC loop works on testnet. **One-click Multiply isn't built.** Its Shariah side, without a loan, is **planned**. |
| Pools | Live **mainnet** numbers from PancakeSwap's public list, limited to coins we know by contract address. The "what if the price moves" figures are worked out here. **Adding money isn't built.** |
| Bitcoin ETF | **Planned.** It needs an agreement with a licensed manager. |
| Save, Borrow | Real Venus Core Pool contracts on testnet, straight from the user's wallet. The rates shown are Venus mainnet's. |
| Money from other chains | Real NEAR Intents mainnet **quotes** (`dry: true`). There's no NEAR Intents testnet, so no deposit address is ever made. |
| Roles on testnet | One of our own wallets plays the fund manager and the trustee. Real funds need a licensed manager and an independent trustee. |
| Private orders, certificates, swap, manager desk | **Coming next.** The screens are labelled samples. No Zama contract exists in this repo yet. |
| Yield: fixed, floating, leveraged, liquidity | Live **mainnet** numbers for comparing: Pendle's public market list (nine chains), Pendle quotes after fees, and DefiLlama. **Buying isn't built.** The button says so, and a link opens the market on Pendle. |
| Limit orders | **Coming next.** |
| Ask Bulan | Answers from our own question list and today's rates. With `ANTHROPIC_API_KEY` set, Claude answers instead, using the same live rates. |
| Live market rates | Real mainnet data from DefiLlama: Venus USDT/USDC, Lista USD1, Aave V3 USDT (BNB Chain), Aave V3 USDC/USDT (Ethereum). Pool ids verified live 26 Nov. |
| Live prices + chain | BNB, USDT, USDC and tokenized stocks (xStocks) from CoinGecko; testnet block and gas straight from BSC testnet. Keyless. |
| Tokenized stocks | **On-chain price of record from Atlas oracle** (BNB Chain mainnet), cross-checked against CoinGecko; >2% gap pauses quotes. Buying is **disabled** until a licensed tokenizer partner is signed. |
| Activity | Read from contract events on-chain (no database), back to the day the contracts went live. |
| Wallet | MetaMask only (EIP-6963 `io.metamask`), chain 97. The app is gated until a wallet connects. |

## Deploy (Sebastian)

You need: Node 20+, a deployer key with tBNB (BNB Chain testnet faucet), and optionally a BscScan / Etherscan V2 API key.

```bash
# 1. Contracts
cd contracts
npm ci --legacy-peer-deps
cp .env.example .env          # fill DEPLOYER_PRIVATE_KEY and ETHERSCAN_API_KEY (never commit .env)
npm test                      # 27 passing
```

Then run these in order, all against BSC testnet:

| Step | Command | What it does |
|---|---|---|
| 1 | `npm run deploy:testnet` | Deploys all 12 contracts and writes `deployments/bscTestnet.json` and `web/src/config/deployment.bscTestnet.json` (addresses, `deployBlock`, `explorer`, constructor args). |
| 2 | `npm run verify:testnet` | Verifies every contract on BscScan from the `verify` block in the deployment file. Skips ones already verified. |
| 3 | `FUND=money-market NAV=1.0004 npm run post-nav` | Signs and posts a fresh NAV for one fund. Repeat per fund. Orders pause when a NAV is older than 7 days, so run it daily. In PowerShell: `$env:FUND="money-market"; $env:NAV="1.0004"; npm run post-nav`. On a fresh clone the scripts read the addresses from `web/src/config/`. |
| 4 | `npm run keeper` | Copies the live Venus USDT APY on-chain and pays one hour of yield into the vault. Run it hourly from cron. |
| 5 | `ORDER=0x… FUND=money-market npm run settle` | The trustee approves the payout and settles one pending redemption at the current NAV. Prints the payout. |

```bash
# Web
cd ../web
npm ci --legacy-peer-deps
cp .env.example .env.local    # all optional; COINGECKO_API_KEY (free demo key) raises rate limits, ANTHROPIC_API_KEY turns the AI on
npm run build && npm start    # serve on earn.splashz.xyz
```

**The contracts on testnet are older than this code.** The router now lists a wallet's open withdrawals on-chain, and fund units can always be returned to an investor. The web app works with both versions. Until step 1 is run again, open withdrawals are remembered by the browser that asked for them.

Commit the generated `web/src/config/deployment.bscTestnet.json` after deploying so the site points at the new contracts.

**Keys:** the deploy key is the contracts' admin, manager and trustee by default. For anything beyond a demo, set `MANAGER_ADDRESS`, `TRUSTEE_ADDRESS` and `FEE_RECIPIENT` to separate wallets.

## How live data stays live

Every feed tries our server route first (cached), then calls the public API straight from the visitor's browser, then shows “unavailable”. Never a guess.

| Feed | Server route | Browser fallback |
|---|---|---|
| Vault APYs | `/api/yields` | `yields.llama.fi/chart/{pool}` |
| Fixed rates | `/api/fixed` (Pendle, kept 10 minutes) | none: it says so |
| Floating rates | `/api/floating` (DefiLlama, kept 10 minutes) | none: it says so |
| What you'd get back | `/api/fixed-quote` (Pendle, kept 1 minute, 15 new quotes a minute) | none: it says so |
| Stocks (record) | n/a | Atlas SingleFeeds via `bsc-rpc.publicnode.com` → `bsc.drpc.org` (direct eth_call, never multicall) |
| Stocks (witness) | `/api/stocks` | `api.coingecko.com/simple/price` |
| BNB / USDT / USDC | `/api/market` | same |
| Block, gas, contract reads | n/a | `bsc-testnet-rpc.publicnode.com`, then `bsc-testnet.drpc.org` |

**Activity** needs old events, and free servers delete them after a few hours. A block's header still shows when a block holds none of our events, so the app skips those and asks a full-history server (thirdweb, then OnFinality) only about the few doubtful spots. A spot nobody can check is reported on screen, never shown as "nothing happened". A private RPC with full history makes this faster.

The official `data-seed-prebsc…bnbchain.org` RPCs **reject browser requests**, so they are not used by the web app. For demo day, set `NEXT_PUBLIC_BSC_TESTNET_RPC` to a private RPC.

## The assistant

`/api/ask` calls the Claude API from the server. The key never reaches the browser.

- **What is sent:** the question, the last few turns, the name of the screen, and public rates. Never the wallet address or a balance.
- **Limits:** 12 questions per person every 10 minutes, and 400 a day in total. The counts live in memory, so each server instance keeps its own. Set a spending limit in the Claude Console too.
- **When it's off, busy or down:** the app answers from its own list and says so.
- **Model:** `claude-opus-5-6`, or whatever `ANTHROPIC_MODEL` names.

## Name, logo and colours

The app is **Bulan Finance, by Move Labs** (renamed from Splashz Treasury on 23 Dec 2026). The name lives in one file, `web/src/lib/brand.ts`. The full-moon logo is `web/src/app/icon.svg` for the browser tab and `moon()` in `web/src/lib/art.ts` everywhere else.

Each colour has one job:

| Colour | Used for |
|---|---|
| Green | The frame of the app, and Shariah products |
| Apricot | Main buttons, and conventional products |
| Sage | Anything sealed, so only you can read it |
| Moon yellow | Earning, certificates, and the logo |

Three old names stay on purpose: the `earn.splashz.xyz` address until a new domain is live, the browser keys that remember a tester's open orders, and the vault token's on-chain name `szUSDT`.

Build with Claude Code using `docs/claude-code/` (six prompts, run in order). See `docs/QA_REPORT.md` for what was and was not tested.
