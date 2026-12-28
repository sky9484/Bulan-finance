# Bulan · by Move Labs

**Earn on both sides.** DeFi and tokenized funds in one wallet, on BNB Smart Chain. *Bulan* means moon in Malay.

Like the moon, it has **two sides**:

| | DeFi | TradFi |
|---|---|---|
| What it is | Open markets, run by code | Funds and bonds. Demo funds that we run for now. Real ones need a licensed manager |
| Who can join | Anyone with a wallet | Approved investors |
| What's there | Vaults, yield, lending, multiply, pools, swap | Money market, government bond and Shariah income funds, stock charts |

One wallet holds both, and both run on BNB. **Both Sides** splits one deposit between them, at any split you like, and **Payday** brings everybody's interest in on the same night, every full moon. Each product is marked **conventional** or **Shariah**, so people pick what suits them. It's for everyone.

This is the testnet build behind `earn.splashz.xyz`. Its private orders are built with **Zama** for the BNB Privacy Hackathon.

```
contracts/      the funds, vaults and helpers Solidity 0.8.24 · Hardhat 2 · OpenZeppelin    102 tests
confidential/   everything encrypted         Solidity 0.8.28 · Hardhat 3 · Zama · ERC-7984  126 tests
web/            the site and the app         Next.js 15 · wagmi 2 · viem · Privy            1,441 tests
docs/           privacy, signing in, AI safety, tests, design prompts
```

**Judging the Zama track?** [Start here](docs/JUDGES.md). The page at `/try` seals a real amount and runs an order on the live contracts, with no wallet.

Start with [what stays encrypted, and who can open it](docs/PRIVACY.md), then [how signing in works](docs/SIGN_IN.md), [what the assistant can and can't do](docs/AI_SAFETY.md) and [what was tested](docs/QA_REPORT.md).

## Why it's private

A licensed fund's trustee must receive a real payment, and on a public chain everyone sees its size. So Bulan collects sealed orders from several people, adds them up **while they're still encrypted**, and opens only the total. The trustee is paid once. Everyone collects their own units, sealed again.

A vault has the same problem: every deposit is public. So the Stablecoin Vault gets a private side too. People going in and people coming out pay each other while every amount is sealed, and only the difference opens.

On top of the same encrypted balances:

- **Certificates.** Prove to one person that you hold at least a figure. They get a yes or no. Nobody gets your balance.
- **Payday.** Savings earn every day. At full moon the interest is worked out while it's sealed, one total opens for everybody, and each part lands where its owner said.
- **Papers.** Five answers about who you are, each in a sealed drawer of its own. A checker looks once. We never see them.
- **Sharing.** An auditor we accept can ask to see a balance. You press Share or No, and a yes ends by itself.
- **The assistant's memory.** Encrypted in your browser and stored on Walrus. Zama seals its key, so only your wallet can open it.

## What is real and what is not

| Piece | Status |
|---|---|
| Buy a fund → units → withdraw → payout | **Works on testnet.** The unit price is signed in the manager's own wallet. **The funds hold no assets and their prices are demo values posted by us.** |
| Who holds the money | Payments go straight from the investor to the trustee. The router's own balance is always zero (tested). |
| Private orders, sealed USDT, certificates | **On testnet since 25 Dec 2026, encrypted with Zama.** Sealed USDT, certificates and the assistant's memory work for everyone, and since 27 December all three funds have private buying and withdrawing. Every contract is [listed here](confidential/README.md#on-bnb-testnet). A private order needs a fresh fund price and three different wallets. **The first real batch ran on 25 Dec 2026:** three wallets, one total of 1,620 USDT, and [no single amount on the chain](docs/PRIVACY.md#the-first-batch-on-the-real-testnet). |
| Stablecoin Vault | **Works on testnet.** A real ERC-4626 vault. A script copies the live Venus USDT rate and pays matching test interest. When it hasn't run for two days, the app says no interest is being added. |
| Private vault | **On testnet since 26 Dec 2026, and its first batch ran on 27 Dec:** two wallets in, one out, and [one figure opened](docs/PRIVACY.md#the-vaults-first-batch), 45.00 USDT. The Stablecoin Vault with your amount sealed by Zama. Money in and money out meet in one batch of three wallets or more, and [one figure opens for all of them](docs/PRIVACY.md#earning-in-private). Sealed shares earn the same as plain ones, and only their holder can read them. No owner and no fee. When a batch closes, one press hands everybody their part. |
| Sealed USDC, and a private side for the USDC Vault | **On testnet since 27 Dec 2026.** The same as for USDT: seal it, earn in private, prove you hold enough. Every coin needs a crowd of its own, so we seal the two that most people use and swap the rest into those. |
| Auditors | **On testnet since 27 Dec 2026.** Anyone can apply to be the auditor for a country, with a link to a licence. That country's auditors are told and can say what they think, and then whoever runs the funds decides. Everybody goes the same way, the police included. Being on the list opens nothing: an auditor still has to ask each person, who sees who asks, what and why, and presses Share or No. We can't answer for them. [How it works](docs/PRIVACY.md#sharing-with-an-auditor). |
| Earn, simple savings | **Live on testnet.** One number, and three things to do: put money in, take only the interest, or take it out on any day. It uses the Stablecoin Vault as it is, so the shares stay in the person's own wallet and there's no new contract. What counts as interest is worked out on the person's own device. |
| Payday, every full moon | **On testnet since 27 Dec 2026, corrected on 28 Dec.** Sealed savings in the Stablecoin Vault. Every full moon the interest goes where each person said: more savings, a wallet, somebody else, or units of a fund. One total opens for each of those places, and only when at least three people chose it. We keep part of the interest, 10% at first and 5% after 24 moons, and never any of the savings. On testnet there's a practice payday every evening. In the first version our treasury could work out one person's part. [We found that ourselves and replaced it](docs/PRIVACY.md#a-weak-spot-in-the-first-payday-contract). [How it works](docs/PRIVACY.md#payday-every-full-moon). |
| Family | **On testnet since 27 Dec 2026.** Name up to eight people and their parts, so savings don't get lost with a wallet. They say yes with their own wallet, and nobody shows papers. After the quiet moons you chose, one of them asks, you get 30 more days to say you're here, and then each collects their own part. A custodian or a charity can be the last place. **Nothing ever comes to us unless you wrote us in yourself.** It's for savings on the chain only: a licensed fund follows the law on who inherits, and this isn't a will. |
| Who you are | **We don't ask.** On testnet everyone approves themselves. With real money, a licensed fund manager checks each investor. **Papers** shows how that could work without us seeing anything: the answers are sealed on your device, a checker looks once, and an auditor gets one drawer if you press Share. **On testnet since 27 Dec 2026.** It's only for the made-up people we supply, because what's sealed on a chain stays on it. |
| What fits | **Works today, on live rates.** Say how much, for how long, which side, and what matters. Bulan runs the same four rules for everyone, and shows the closest match, the sum, what could go wrong and what the others would add. It's a sum and not advice, and nobody can pay to be first. Ask Bulan answers the same question in words. |
| A floor | **A calculator, with a plan you can follow by hand.** Most of the money grows slowly back to the full amount, and the rest takes a chance on Bitcoin. If Bitcoin went to nothing, the slow part would have brought you back. It depends on a rate that moves, so it's never called safe or guaranteed. |
| Government treasuries | **Live rates, for comparing.** Seven funds of short US, UK and euro-area government bills on BNB, Base and Arbitrum, with who may buy each one, in Malaysia too. **None can be bought here:** each needs an agreement with its manager. |
| A better home for each coin | **Live rates, for comparing.** What BNB, ETH and SOL would earn staked, beside what lending them on Venus pays. No vault of ours stakes anything yet. |
| Get paid here | **Works on testnet.** One line with your address to send to whoever pays you. When it lands, one press splits it like last time, and you still check it and sign. |
| Government Bond Fund | **A preview.** You can try it with test money. A real one opens only when a licensed manager runs it. |
| USDC, Bitcoin, BNB and Solana vaults | **Work on testnet, since 26 Dec 2026.** Each one lends its coin on Venus and gives one share that grows. Nobody owns them, and they take no fee. The rates shown are Venus's mainnet rates, because the ones on its testnet are far from real. |
| Both Sides | **Works on testnet, since 26 Dec 2026.** One deposit, split between the Stablecoin Vault and one fund, on a moon you drag. Both halves go through in one transaction, or neither does. Money can move from the vault into a fund in one go. The other way waits for the fund's trustee. The contract has no owner, takes no fee and keeps nothing. With real money, the fund's licensed manager has to accept it first. |
| Lend, borrow | **Works on testnet** with Venus's own contracts, straight from the user's wallet. The rates shown are Venus's mainnet rates. |
| Multiply (loops) | **Works on testnet** for BTC, SOL, BNB and USDC: borrow, buy and save in one transaction, through Venus's own one-click contract. Swap prices are signed by Venus's quote service, which is open but undocumented, so **we ask Venus before mainnet**. ETH is paused on Venus's testnet. |
| Pools | **Works on testnet** for BNB/USDT, on PancakeSwap v3: drag your own price range, add, collect fees, take out. One row per pair, best first after costs. Anyone can paste a coin’s address and open a new pool. |
| Auto-rebalance | **On by default, and asked again before anything is signed**: swipe right to keep it, left to do it by hand. For a pool, it moves your price range back when the price leaves it. For a loop, it sells some of the coin and pays back part of the loan once half the distance to a forced sale is gone. You set when it ends and the most it may cost. Neither helper has an owner or a fee, neither can send your money to anyone else, and the loop one can’t borrow. **Both are on testnet since 26 Dec 2026, but nothing presses them day and night yet**, so a move can be late, and the app says so. That takes `npm run helpers` on a server. |
| Adjusting by hand | **Works on testnet.** New prices for a range, more in or some out. A loop goes to any size in one transaction, with none of your own money going in. |
| Security page | **Live.** It reads BNB testnet while you look: our 39 contracts still have the code we noted on 28 December 2026, the vault holds what it owes, prices are fresh or buying is paused, Venus and Zama answer. It also lists what isn’t done, starting with **no outside audit yet**. |
| Money out | **Works on testnet.** A coin goes from the user's own wallet to any address. There is no Bulan account in the middle, in or out. |
| New to Bulan? | A guide that points at the real buttons, one screen at a time, and a way to look around without signing in. |
| Swap | **Works on testnet** with PancakeSwap's own contracts. We add no fee. Test prices drift far from real ones. |
| Stocks | Live prices and charts you can draw on. The on-chain price from the Atlas oracle is the price of record. A gap above 2% pauses the order preview. **Buying is off** until a licensed tokenizer signs. |
| Halal check | A coin's status is only ever the ruling of the Shariah Advisory Council, Securities Commission Malaysia, with its meeting and date (checked 24 Dec 2026). **We give no ruling of our own**, and the AI is never asked for one. |
| Picks of the week | **Live.** One fixed and one floating rate, from seven days of real rates. The rules are on the page and are the same for everyone. It isn't personal advice, and nobody pays to be picked. |
| Yield, and every mainnet pair and pool | Live **mainnet** numbers for comparing, after costs. **Nothing on mainnet can be bought or opened here**, and the buttons say so. |
| Any coin, from any wallet | Live **quotes** for about 200 coins on 30 chains, into USDT, USDC or BNB. They come from NEAR Intents, and for USDG from LI.FI. Neither has a testnet, so deposits open on mainnet and no deposit address is ever made. |
| Safety settings | **Work today, in your browser:** a safety word, a limit for one payment and for a day, a wait before a new address can receive, saved addresses, a look-alike check, a lock, and a list of the permissions you gave, each with a way to cancel it. |
| Asking twice | Everything that moves money, signs you out or loosens a limit asks once here and once in your wallet. |
| Profile | A name, a linked Solana wallet proved by a signature, and eight first steps. No points and no prizes. |
| Bitcoin ETF, a Bitcoin fund that pays a yearly rate, Shariah side of Multiply | **Planned.** Each needs an agreement with a licensed manager. We show no rate as promised until it's in writing. |
| Manager desk | **Works on testnet.** From their own wallet, the manager signs the day's prices, the trustee pays withdrawals, and whoever runs the vault adds its interest. Everyone sees one total per private batch. A register of holders is **coming next.** |
| Limit orders | **Coming next.** |
| Ask Bulan | Compares yields, works out what-ifs, gives the facts for and against a purchase or a sale, explains money words and prepares steps that you approve. English and Malay. All of that works with no AI key. With `AI_API_KEY` set, an AI model takes the harder questions, Qwen by default. It never tells anyone what to buy. |
| Activity | Read from contract events on the chain, back to the first day. There's no database. |
| MetaMask | **Works**, on chain 97. |
| Phantom | **Signs in, looks around and links.** It works on BNB, but not on BNB’s test network yet, so it can’t send here until mainnet. The app says so before anyone tries. Trust Wallet, WalletConnect and others come later. |
| Google and email sign-in, with a wallet inside Bulan | **Built and tested with a stand-in, waiting for the owner's Privy App ID.** Until then both say "Coming soon". Every transaction is approved in our own window, in plain words. See [docs/SIGN_IN.md](docs/SIGN_IN.md). |

## Run it

You need **Node 22 or newer**, because Zama's kit does. On a server too: with an older one, the build stops or the private parts fail.

```bash
cd web
npm ci
cp .env.example .env.local     # every line is optional
npm run build && npm start     # http://localhost:3000
```

| Setting in `web/.env.local` | What it does |
|---|---|
| `AI_API_KEY` | Turns the AI on. Qwen by default, Kimi by setting `AI_MODEL`. See [docs/AI_SAFETY.md](docs/AI_SAFETY.md) |
| `NEXT_PUBLIC_PRIVY_APP_ID` | Turns on Google and email sign-in. It's public, unlike the App Secret, which never goes in this project. See [docs/SIGN_IN.md](docs/SIGN_IN.md) |
| `NEXT_PUBLIC_FREE_FEES_URL` | Lets BNB Chain's fee payer cover network fees for wallets inside Bulan |
| `COINMARKETCAP_API_KEY` | A free key makes prices steady. Without it, CoinGecko fills in |
| `NEXT_PUBLIC_BSC_TESTNET_RPC` | A private RPC for demo day |

Tests:

```bash
cd contracts    && npm ci && npm test
cd confidential && npm ci && npm test          # after contracts/, which it builds against
cd web          && npm run typecheck && npm test
```

## Deploy

A fund’s price is signed by a wallet with the right to post it. Whoever holds the deploy key can give that right to other wallets, so the key isn’t needed every week.

**1. The funds and the vault** are already on testnet, published on 25 December 2026 from the owner's MetaMask with `TreasuryLaunch`. Nobody has the right to print or take their units. The code online is exactly the code in this folder, so don't change anything in `contracts/contracts/`, not even a comment, unless you publish again. There are two ways to publish a set of your own.

**From MetaMask, with no key in any file.** Run the site on your own computer, open `http://localhost:3000/app/setup` and press **Publish my own funds**. The investor list, the vault and all three funds go out in one transaction, all or nothing, at the prices the funds have now. Then the Money Market Fund gets its private orders. That's 6 confirmations at most and about 0.025 test BNB. If you stop halfway, press it again later. Then:

1. Press **Copy the addresses** and save the text as `contracts/own-set.json`.
2. In `contracts/`, run `SET=own-set.json npm run use-set`. It checks that the code online is this folder's own code, byte for byte, that one wallet runs it, and that every part belongs to the same set. Only then does it write the two files the site reads. In PowerShell: `$env:SET="own-set.json"; npm run use-set`.
3. In `web/`, run `npm run note-code`, then build the site again.

The test USDT and everyone's sealed money stay as they are. The old funds stay on the chain, because nothing can be deleted from it, but the site stops using them.

**From a terminal.** Put `DEPLOYER_PRIVATE_KEY` in `contracts/.env` (never commit it) and run these from `contracts/`:

| Command | What it does |
|---|---|
| `npm run deploy:testnet` | Publishes the same set in one transaction and writes `web/src/config/deployment.bscTestnet.json`. `STABLE=0x…` keeps a test USDT that's already there |
| `npm run verify:testnet` | Verifies them on BscScan. Skips ones already verified |
| `npm run post-nav` | Signs and posts today’s price for every fund, at its last price. **Buying pauses when a price is older than 7 days**, so run it weekly, for example from cron |
| `FUND=money-market NAV=1.0006 npm run post-nav` | Gives one fund a new price. It can move 5% at most. In PowerShell: `$env:FUND="money-market"; $env:NAV="1.0006"; npm run post-nav` |
| `WALLET=0x… npm run let-post` | Lets another wallet post prices. Once is enough. That wallet then does it on the Manager desk, `/app/manager`, with **no key in any file** |
| `npm run keeper` | Copies the live Venus rate and pays the vault an hour of interest. Run it hourly, or add the interest by hand on the Manager desk |
| `ORDER=0x… FUND=money-market npm run settle` | The trustee pays one withdrawal. The Manager desk lists them all and pays them from a wallet |
| `npm run helpers` | Auto-rebalance, for people who turned it on. It moves price ranges back around today’s price once they’re out and the price is calm, and makes loops smaller once a sale is close. `LOOK=1` only looks and needs no key. Run it every few minutes. Set `KEEPER_PRIVATE_KEY`, a small wallet of its own that only pays network fees. It reads both addresses from `web/src/config/helpers.bscTestnet.json`. **Once it runs day and night, set `"runs": true` in that file**, and the app stops saying that a move can be late |

**Who can do what.** The wallet that publishes a set is its admin, manager, trustee and keeper by default. It can post prices (5% at most each time), pay withdrawals, add interest, change the fee (1% at most), the trustee and the limits on a price, and say who may invest. It can't mint, take or burn fund units directly, and it can't take money out of the vault. But whoever controls the price rules and the price can buy units for almost nothing, which comes to the same, so with real money that has to be a shared wallet with a waiting time ([the known weak spots](docs/PRIVACY.md)). `TreasuryLaunch` gives up the right to print units before its one transaction ends, and nobody can get it back. For anything beyond a demo, set `MANAGER_ADDRESS`, `TRUSTEE_ADDRESS` and `FEE_RECIPIENT` to separate wallets.

**2. The private contracts:** see [confidential/README.md](confidential/README.md). It can be done from MetaMask, with no key in any file.

**3. The site:** any Node host. Set the same settings there. The site sends headers that let Chrome and Edge use several processor cores for encrypting, and that stop other sites from framing it. Don't strip them.

## How live data stays live

If a source fails, the page says "unavailable". It never shows a guess.

| What | From |
|---|---|
| Coin prices | CoinMarketCap, then CoinGecko. The page names the one that answered |
| Stock prices | Atlas oracle on BNB Chain, read directly and never through multicall. CoinMarketCap or CoinGecko is the second opinion, and Binance's last trade the third |
| Stock charts | Binance's public market data |
| The dollar in ringgit, rupiah, pesos, baht and Singapore dollars | European Central Bank reference rates, through frankfurter.dev. Always shown with their date |
| Fixed rates and what you'd get back | Pendle |
| Floating rates and the vault's history | DefiLlama |
| Multiply | Venus, Lista and DefiLlama. For a test loop, our server asks Venus for a signed swap price. It sends the coins and the amount, never a wallet address |
| Pools | PancakeSwap |
| Any coin in | NEAR Intents, previews only |
| SOL in a linked wallet | Solana’s public node, asked by the browser |
| Blocks, balances, contracts | `bsc-testnet-rpc.publicnode.com` first, and other public servers if it doesn't answer (the list is in `web/src/lib/wagmi.ts`) |

**Activity** needs old events, and free servers delete them after a few hours. A block's header still shows when it holds none of our events, so the app skips those and asks a full-history server only about the few doubtful spots. A spot nobody can check is reported on screen, never shown as "nothing happened".

## Name, logo and colours

The name lives in one file, `web/src/lib/brand.ts`. The logo is a full moon crossed by two rivers, traced from the owner's drawing: `web/public/brand/bulan.svg` is the file to share, `web/src/app/icon.svg` is the browser tab, and `web/src/lib/art.ts` draws it everywhere else. It's one flat colour: sand on green, or green on light. The same bend divides DeFi from TradFi on the front page. The painting behind the front page's title is the owner's own.

| Colour | Used for |
|---|---|
| Green | The frame of the app, and Shariah products |
| Apricot | Main buttons, and conventional products |
| Sage | Anything sealed, so the public can't read it |
| Moon yellow | Earning and certificates |
| Sand | The logo, and the TradFi side |

Two old names stay on purpose: the `earn.splashz.xyz` address until a new domain is live, and the browser keys that remember a tester's open orders.

To keep building with Claude Code, start with `docs/claude-code/00-CONTEXT.md`.
