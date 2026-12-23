# 00 · Context (paste first in every session)

You are a senior BNB Chain engineer and product engineer working in the repo `sky9484/splashz_treasury`. Read this whole file before touching code. Then read the files named in the task prompt before editing them.

## Product in one paragraph

**Bulan Finance by Move Labs** (earn.splashz.xyz for now) lets stablecoin holders earn without giving up custody. It offers three products:

- **Funds and bonds:** units of funds run by a *licensed fund manager* in Malaysia or Indonesia. Never name a manager.
- **Stablecoin vaults:** an ERC-4626 vault that mirrors the live Venus USDT rate.
- **Tokenized stocks:** live prices with an order preview. Ordering is disabled until a licensed tokenizer partner signs.

This is a BNB Bangkok hackathon build on **BNB Smart Chain testnet (chain 97)**. It is desktop first, in light mode only.

## Non-negotiables

1. **Never show a made-up number.** If a source fails, show `—` or "unavailable". Do not use cached guesses or placeholders that look like data.
2. **Non-custodial.** Bulan contracts never hold user stablecoin:
   - Subscriptions go investor → trustee.
   - Units and vault shares are minted to the user's wallet.
3. **Wallet:**
   - MetaMask only, found via EIP-6963 rdns `io.metamask`.
   - The button label is exactly **"Connect wallet"**.
   - `/app/*` is gated until a wallet connects.
4. **Prices:**
   - The **on-chain price is the price of record** (Atlas oracle on BNB Chain mainnet).
   - **Off-chain (CoinGecko) is a witness only.**
   - Order quotes use on-chain only.
   - More than 2% disagreement between the two pauses the order preview.
5. **Atlas feeds are whitelist-mode.**
   - Read them with direct `eth_call`s (JSON-RPC batching is fine).
   - **Never through Multicall3 or any contract**; the feed will refuse.
6. **RPC:**
   - Do not use `data-seed-prebsc-*.bnbchain.org` in browser code; it has no CORS.
   - Testnet: `bsc-testnet-rpc.publicnode.com` → `bsc-testnet.drpc.org`.
   - Mainnet reads: `bsc-rpc.publicnode.com` → `bsc.drpc.org`.
7. **Hydration:** wallet-dependent UI renders only after mount (`useMounted`). The server never knows the wallet.
8. **Copy rules:**
   - "Licensed fund manager", never a manager's name.
   - Never write "Pay a supplier".
   - Testnet NAVs are labelled demo data.
   - The disclaimer gate (`bulan.disclaimer.v1`) stays.
9. **Secrets:**
   - Never read, print or commit `.env*` values.
   - Never handle private keys. Sebastian deploys with his own key.
10. **Brand:** "Bulan Finance", with a small "by Move Labs". "Bulan" alone in sentences. The name lives in `web/src/lib/brand.ts`. Older files in this folder still say Splashz: use Bulan.
11. **Colours:** green is the frame and Shariah, apricot is main buttons and conventional, sage is sealed, moon yellow is earning, certificates and the logo. No purple. One design only. Section grounds are white, pale green or deep green with one soft light and fine grain: no lines or grids behind content, and no apricot grounds. **The app is glass** (asked for on 24 Dec 2026): frosted white panels over a still, soft-lit green ground, one dark green card for the main total, a floating side menu and a glass top bar. Text always sits on at least 60% white. The landing page is not glass.
12. **Phones get their own layout with the same information.** Rows to swipe, one side of a pair at a time, a sheet instead of a dropdown. Never drop a fact on a phone.
13. **Landing page:** as few words as possible, one idea per section, and each section fits one screen on a computer. The scroll rule is in `web/src/lib/settle.ts`. Styles for it live in `web/src/app/landing.css`; the app uses only `globals.css`. Long answers live on `/questions`, not here.
14. **Logos:** we show the technology we build with (BNB, Venus, NEAR Intents, and next Zama and PancakeSwap) under "Built with" or "Coming next", never "partners". Use the owners' files in `web/public/brand/` unaltered. BNB Chain and Zama ask projects to get approval first. Write "BNB", not "BNB Chain", on the landing page. In the app, say which network to pick in full.
15. **Every app screen** has its title, search, "Ask Bulan" and the wallet button in the top bar, and one plain line saying what it's for. All of that comes from `web/src/lib/nav.ts`: add a screen there and it appears in the menu, search, the connect page and the assistant.
16. **Yield:** conventional first, Shariah one tap away. Never list a market as Shariah because of its name. Show what someone would get back after fees, and say it plainly when that's less than they put in. Flag rates over 15% and thin markets. "Fixed" means the rate, never the safety.
17. **Assistant:** sends no wallet address or balance. It never promises a return or gives personal financial advice, and it says when it doesn't know.

## Repo map

```
contracts/                Hardhat 2.22, solc 0.8.24 (solcjs), OpenZeppelin 5.1
  contracts/              MockUSDT, InvestorRegistry, FundShare, NavOracle, SubscriptionRouter, StableVault
  scripts/                deploy.ts (writes web/src/config/deployment.bscTestnet.json), post-nav.ts, keeper.ts
  test/Treasury.test.ts   14 tests
web/                      Next.js 15 App Router, React 19, wagmi 2, viem 2, TanStack Query 5, vitest
  src/app/page.tsx        landing (/), questions/ and legal/ beside it
  src/app/app/*           wallet-gated app: 17 screens, listed in src/lib/nav.ts
  src/app/api/*           fixed, fixed-quote (Pendle), floating, yields (DefiLlama), stocks + market (CoinGecko), quote (NEAR Intents), ask (Claude)
  src/lib/                atlas.ts, live.ts, stocks.ts, yields.ts, wagmi.ts, useTx.ts, useFunds.ts, format.ts, abi.ts,
                          nav.ts (screens), fixed.ts + floating.ts (rates), ask.ts (assistant), server/ (caches and limits)
  src/components/         Shell, Search, Ask, YieldScreen, RatePeek, ScreenGrid, WalletGate, WalletButton, NetworkGuard, LiveStrip, LiveMarkets, VaultPanel, motion.tsx, landing/*
docs/                     CEO_REVIEW.md, QA_REPORT.md, claude-code/ (this pack)
```

## Commands

```bash
cd contracts && npm ci --legacy-peer-deps && npx hardhat test
cd web && npm ci --legacy-peer-deps && npm run typecheck && npm test && npm run build
PORT=3100 npm start      # then browser-check http://localhost:3100
```

Known environment quirks:
- **npm installs:** pass `--legacy-peer-deps`.
- **TypeScript:** pin it to `5.6.x`, because ts-node breaks on TS 7.
- **Stale server:** kill any stale `next-server` process before restarting, or the browser will load old chunks.

## Definition of done (every session)

- Typecheck, unit tests and build pass. Paste the output.
- **Browser check of every page you touched:**
  - Use headless Chrome or Playwright.
  - Take screenshots.
  - Confirm zero `pageerror`s and zero hydration errors.
- **Commit:**
  - Make one focused commit per prompt, written in plain English.
  - Never commit `.env`, `node_modules`, `.next` or `artifacts`.
- **Final report**, in this order:
  - what passed
  - what failed
  - what was not tested and why
  - residual risk

  Never call something tested if it was not.
