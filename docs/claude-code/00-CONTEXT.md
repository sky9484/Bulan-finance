# 00 · Context (paste first in every session)

You are a senior BNB Chain engineer and product engineer working in the repo `sky9484/Bulan-finance`. Read this whole file before touching code. Then read the files named in the task prompt before editing them.

## Product in one paragraph

**Bulan by Move Labs** (earn.splashz.xyz for now) is a bridge: between **Web2 finance and Web3**, between **conventional and Shariah**, and between **licensed funds and DeFi**. **It is for everyone.** People pick the side they want, so never present it as an app for one religion. Muslim users are one of its biggest audiences, and DeFi users feel at home too. It looks like a serious fintech. People earn without giving up custody. Its main products:

- **Funds and bonds:** units of funds run by a *licensed fund manager* in Malaysia or Indonesia. Never name a manager.
- **Private orders, sealed money, certificates and access,** built with Zama. Many sealed orders, one public total. See `docs/PRIVACY.md`.
- **Stablecoin vaults:** an ERC-4626 vault that mirrors the live Venus USDT rate.
- **Ask Bulan:** an assistant that chats, answers and prepares steps for the person to approve. See `docs/AI_SAFETY.md`.
- **Halal check:** the official Shariah status of a coin, and whether what you do with it involves interest.
- **DeFi, compared honestly:** Yield, Multiply and Pools show live mainnet numbers after costs.
- **Tokenized stocks:** live prices with an order preview, from $5. Ordering is disabled until a licensed tokenizer partner signs.

This is a build for the BNB Privacy Hackathon, Zama track, on **BNB Smart Chain testnet (chain 97)**. It has light and dark modes, and a layout for computers and one for phones.

## Non-negotiables

1. **Never show a made-up number.** If a source fails, show `—` or "unavailable". Do not use cached guesses or placeholders that look like data.
2. **Non-custodial.** Bulan contracts never hold user stablecoin:
   - Subscriptions go investor → trustee.
   - Units and vault shares are minted to the user's wallet.
3. **Wallet:**
   - Two ways in: the person’s own wallet, and a wallet inside Bulan opened with Google or an email (Privy, `docs/SIGN_IN.md`).
   - Own wallets are listed in `web/src/lib/wallets.ts`, found by their EIP-6963 id: MetaMask and Phantom for now (asked for on 25 Dec 2026). Trust Wallet, WalletConnect and others come later: a wallet that announces itself is one line there.
   - **Phantom has no BNB testnet.** It can sign in, sign messages, look around and link. It can’t send here until mainnet, so `useTx` says so before it opens (`canSendWith`). Never word it as if it could.
   - On a phone without a wallet in the browser, each one opens this page inside its own app (`inItsApp`).
   - Settings, Security and Publish open without a wallet, so anything there that depends on one waits for `useMounted()`. Otherwise the page draws itself twice for someone already signed in.
   - Name the wallet someone is using with `useWallet()`. Never write "MetaMask" where it could be another one.
   - Every visitor gets their own wallet state (`makeConfig()` in `web/src/lib/wagmi.ts`). One shared state on the server mixes visitors up.
   - The button label is exactly **"Sign in"**, because it covers all of them.
   - Without `NEXT_PUBLIC_PRIVY_APP_ID`, Google and email say "Coming soon". Words about signing in check `DOOR_OPEN` in `web/src/lib/door.ts`, so nothing is promised too early.
   - `web/src/lib/inapp.ts` is the only file that may ask that wallet to sign, and it always asks the person first. Never add a way around the question, never turn Privy's delegated or server signing on, and never put the App Secret in this repo.
   - Add every new contract and function to `web/src/lib/plainly.ts`, or the window says "Something we can't read".
   - `/app/*` is gated until someone signs in.
4. **Prices:**
   - The **on-chain price is the price of record** (Atlas oracle on BNB Chain mainnet).
   - **Off-chain is a witness only** (CoinMarketCap first, CoinGecko when it doesn't answer).
   - Order quotes use on-chain only.
   - More than 2% disagreement between the two pauses the order preview.
   - The page names the source that answered. All of it is in `web/src/lib/server/prices.ts`.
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
   - The terms window (rule 31) took the place of the old disclaimer. The risk line at the foot of every screen stays.
9. **Secrets:**
   - Never read, print or commit `.env*` values.
   - Never handle private keys. Sebastian deploys with his own key.
   - The funds, the vault and the private contracts can all be published from your own wallet at `/app/setup`, on localhost only, so no key is ever in a file.
10. **Brand:** "Bulan", with a small "by Move Labs". Never "Bulan Finance". The name lives in `web/src/lib/brand.ts`. Older files in this folder still say Splashz: use Bulan. The logo is a full moon crossed by two rivers (24 Dec 2026, from the owner's drawing). It's one flat colour, set by `--mark`: sand on green, green on light. Never redraw it, outline it or put a face in it. The painting behind the front page's title shows a woman and the moon: call her "the woman in the moon", never a goddess, because the app is for people of every religion.
    **Two sides of the moon:** everything is either DeFi (open markets run by code, green) or TradFi (funds and bonds run by licensed managers, sand). `web/src/lib/products.ts` holds the names, and the menu, the front page and Home all follow it. Conventional or Shariah is a choice inside a side, never a side of its own.
11. **Colours:** green is the frame and Shariah, apricot is main buttons and conventional, sage is sealed, moon yellow is earning and certificates, sand is the logo and TradFi. No purple. One design only. Section grounds are white, pale green or deep green with one soft light and fine grain: no lines or grids behind content, and no apricot grounds. **The app is solid blocks, day and night** (picked by the owner out of five looks on 25 Dec 2026, and in the dark too since 27 Dec): cards with a clear line and a solid edge to the lower left, white on a sage page by day and dark green on near-black by night. By night the words have two colours of their own: ice for what a figure is called (`--label`) and gold for the figure (`--figure`). Text in the dark aims for 7 to 1 against its card. Green edges are DeFi, sand edges are TradFi, sage edges are simply yours. Both modes have one dark green card for the main total, a floating side menu and a top bar. **Inside the app, one thing has one plain colour** (picked by the owner on 27 Dec 2026, because the glow tired the eyes): no gradients, no glow, no haze, no blur and no soft shadows, in either mode. Only a hard line between two colours is fine, such as a half moon dot. The landing page is neither, but its small copy of the app wears the daylight look.
12. **Phones get their own layout with the same information.** Rows to swipe, one side of a pair at a time, a sheet instead of a dropdown. Never drop a fact on a phone.
13. **Landing page:** as few words as possible, one idea per section, and each section fits one screen on a computer. The scroll rule is in `web/src/lib/settle.ts`. Styles for it live in `web/src/app/landing.css`; the app uses only `globals.css`. Long answers live on `/questions`, not here.
14. **Logos:** we show the technology we build with (BNB, Venus, PancakeSwap, NEAR Intents, and Zama as soon as its contracts are published) under "Built with" or "Coming next", never "partners". Use the owners' files in `web/public/brand/` unaltered. **Coin logos** are in `web/public/coins/`, listed in `web/src/lib/coinPics.ts` and drawn by `CoinDot.tsx`: match them by contract address, never by name. A coin with no confirmed logo gets letters, and so does any coin someone pastes. BNB Chain and Zama ask projects to get approval first. Write "BNB", not "BNB Chain", on the landing page. In the app, say which network to pick in full.
15. **Every app screen** has its title, search, "Ask Bulan" and the wallet button in the top bar, and one plain line saying what it's for. All of that comes from `web/src/lib/nav.ts`: add a screen there and it appears in search, the connect page and the assistant. **The menu has 11 lines** (30 Dec 2026, chosen by the owner from pictures): Home and Add and send; Earn (Savings and payday, Both Sides); DeFi (Vaults and rates, Lend and borrow, Pools and Multiply); TradFi (Funds and bonds, Stocks); Yours only (Private and proof, Family). Activity, Settings, More and Security are at its foot. **Never more than two choices at the top of a page:** two pages that share a line get a small switch, and more than two hang under the first as rows (`LEADS` in `nav.ts`), with a way back (`upFrom`). DeFi and TradFi each have a page of rows, `/app/defi` and `/app/tradfi`, which are also the phone's tabs: Home, DeFi, Both Sides, TradFi, More. More is drawings with a word or two under each, in short groups.
    **Who can see the amount** (`WhoSees.tsx`) is asked right by the amount: Everyone, or Only me. "Only me" seals whatever is still plain in the same go (`reach` in `sealed.ts`), and says that this one amount shows while it's being sealed.
16. **Yield:** conventional first, Shariah one tap away. Never list a market as Shariah because of its name. Show what someone would get back after fees, and say it plainly when that's less than they put in. Flag rates over 15% and thin markets. "Fixed" means the rate, never the safety.
17. **Assistant:** it never acts. It shows a card, the person says yes, then presses the page's own button, then our review window, then their wallet: their own wallet's window, or our Approve window for the wallet inside Bulan (one window instead of two when there's a single step). The AI sits behind an OpenAI-style address (Qwen by default, Kimi by changing `AI_MODEL`, or an open model on our own server), called with plain `fetch` in `web/src/lib/server/model.ts`. Wallet addresses are replaced before anything leaves the browser, and secret phrases are never sent or kept. Balances go to the AI only if the person turns that on. A coin's Shariah status is answered from our own list, never by the AI. It never promises a return or gives personal financial advice. The server keeps no chats.
18. **Halal check:** a status is only ever the ruling of the Shariah Advisory Council, Securities Commission Malaysia, with its meeting and date, in `web/src/lib/halal.ts`. "No ruling" isn't a verdict. Never add a rating of our own or copy one from a rating site. The AI is never asked for a coin's status. A ruling covers the coin, not what someone does with it, so always show both. Compare the list with sc.com.my/digital-assets before every release, and update the "checked" date.
19. **Multiply and Pools:** take the loan's cost away first, show pairs that lose, and say when plain saving pays more. On testnet both work for real, through Venus's one-click contract (`leverage.ts`) and PancakeSwap v3 (`pool3.ts`, `range.ts`). Refuse a swap that is more than 1% worse than Venus's own price. Warn when a one-day fall could sell the coin. Know a coin by its contract address, never by its name. Leave a row out rather than guess it.
    **Pools and Multiply both stay, on one line.** Pools earn trading fees and have no loan. Multiply is a loan that can be sold off. Both need watching, which is why they share a line. Pools show one row per pair, best first after costs, and anyone can paste a coin’s address to open a new pool (`pairs.ts`, `CreatePool.tsx`).
    **Ranges and loops are watched** (`watch.ts`): a note when one is close to trouble, and when it’s there. People can always adjust by hand: new prices, more in, some out, another size.
    **Auto-rebalance** (`Swipe.tsx`, `useOneClick.ts`, `ranges.ts`, `loopKeep.ts`) is on for new ranges and loops, and asked again in the window before anything is signed, with a control people swipe left or right. They choose the most a move may cost. `RangeKeeper.sol` moves a range back around the price, after five calm minutes. `LoopKeeper.sol` only ever makes a loop smaller, never borrows, and stops at the size the person chose. Neither has an owner or takes a fee, anyone may press them, and what they hold always goes back to the same person. `npm run helpers` in `contracts/` presses both from a server. Both are published since 26 Dec 2026, with their addresses in `web/src/config/helpers.bscTestnet.json`. **Nothing runs that program day and night yet**, so the app says a move can be late (`LATE` in `ranges.ts`). Set `"runs": true` in the same file once it does, and never before.
    **Venus lends less after a fast price move.** For a while it counts a coin at its lowest recent price, so a bigger loop can be refused even though the maths fits. A step marked `early` is tried before the first signature, so nobody signs a permission for something that would be refused.
20. **Private contracts are live on BNB testnet since 25 Dec 2026**, in `web/src/config/private.bscTestnet.json`. All three funds have private orders, the last two since 27 Dec 2026. **Every contract in this folder is on testnet now**, apart from the test doubles. `published.test.ts` keeps the app's words in step with the address files. The first real batch ran that day: three wallets, one total (`docs/PRIVACY.md`). If that file ever holds no addresses, every private screen goes back to "Coming next" with samples. Say what stays public too: who took part, the total, and money while it's being sealed or unsealed.
21. **Headers in `web/next.config.mjs`** let Chrome and Edge use several processor cores, which makes sealing about twice as fast. They also stop other sites from framing the app. Keep them, and give any new file from another site a CORS header. Don't bring `Cross-Origin-Embedder-Policy` back: it would make Firefox and Safari fast too, but it stops Privy's window from opening.
22. **One request at a time:** `useTx` remembers a request the wallet hasn't answered (`web/src/lib/request.ts`), because MetaMask keeps it open when our page reloads. The wallet inside Bulan forgets its request on a reload, so nothing is remembered for it. Send every transaction through `useTx` either way.

23. **Money never stops at an account of ours.** It goes from the person's wallet to the vault, fund, pool or lender, and straight back. The `FromTo` line says so on every form. With Google or an email, the wallet inside Bulan *is* the person's own wallet, and "Send money out" on the Money page takes coins anywhere.
24. **The guide** (`guide.ts`) points at real things through `data-guide="…"` markers. A test fails if a lesson points at a marker that isn't in the code. New screen, new lesson: another test checks that too. Each card is one short title and one or two short sentences. **The "?"** in the top bar opens Bulan's small chat for the page you're on. It offers itself once per new page, never covers the page's own window, and "Don't offer again" stops it for good (`guideStore.ts`).
25. **Quick ways:** a swap window opens over any page and leaves the form behind it as it was. Search starts with where you just were, then what you own, then things to do. After "Done", one button leads to the usual next place (`nextAfter` in `nav.ts`). Every amount has 25%, 50% and Max. What you hold on Home has its own buttons, and the form they lead to is already set. Add `MINE` to a page’s address in `sendFill` to open something the person already has there, like a range. A note about the page you’re on is a short line without a button, and a phone shows one note at a time.
26. **Looking around** (`look.ts`): every screen opens without a wallet, reading an address nobody owns. Never show that address, and never sign for it. Read with `useWho()`, so no screen is ever empty for a visitor, and give a form’s main button `usePress()`: a visitor can always press it, and it asks them to sign in.
26. **The window for everything you sign** (`Flow.tsx`, `Approve.tsx`, both with `FlowHead.tsx`): a green slab like the side menu, the logo in sand, and one moving picture per stage (`Art.sign` in `art.ts`). The amounts on it are read back from the request itself by `plainly.ts`, never typed in by a page.
27. **Security** (`web/src/lib/security.ts`): a button beside Guides opens the live checks, and `/security` tells the whole story. Say only what the code or a check proves, and "No answer" when nothing answered. `TESTED` is the real number of tests: change it when you add some. After publishing contracts, put their addresses in `web/src/config/` and run `npm run note-code` in `web/`, or the page says their code changed. A line leaves `NOT_YET` only when it's done.
28. **The people behind it** are Sky and Sebastian. Their X accounts are in `web/src/lib/brand.ts`, and the footer links to them.
29. **Ask twice.** The person asked for this on purpose, even if it's slower. Everything that moves money, signs out, removes a limit or gives a permission asks once in our window and once in the wallet. Signing out does both, and only then disconnects (`twice.ts`, `Twice.tsx`). Loosening a safety rule always takes a signature. Tightening one doesn't.
30. **Safety settings** (`safety.ts`, `spend.ts`, `book.ts`, `lock.ts`): a safety word that a copied site can't know, a limit for one payment and for a day, a wait before a new address can receive, saved addresses, look-alike addresses, a lock, and permissions people gave (with a way to cancel each). They live in the browser and guard what's done *here*. Say so: they can't stop someone who has the secret phrase.
31. **The terms** (`terms.ts`): five lines to tick, then a signature. It's a message, costs nothing and is remembered per wallet. Change the version when the words change, and everyone is asked again.
32. **The profile** (`profile.ts`, `solana.ts`): a name, a linked Solana wallet (proved by a signature, checked in the browser) and "Fill your moon", eight first steps. No points, prizes, seasons or ranks. A step is done when the chain or the browser shows it, never because someone pressed "done".
33. **Any coin in** (`coinsIn.ts`, `server/intents.ts`): about 200 coins on 30 chains, priced live by NEAR Intents. **Only ever ask for a preview** (`dry: true`), without an address, until we're on mainnet. Count coins and chains from the list, never by hand.
34. **Both modes must read well.** The app follows the device until someone picks. Light mode has its own colours for numbers and lines: use the tokens, and look at every new screen in light first, because that's where thin colours fail. The daylight look is one part near the end of `globals.css`, and every rule in it starts with `html[data-theme=light]`, so the dark never changes by accident. The very last part takes every glow and slope out of both modes. `--deep` is the green of cards and windows, and `--deep2` is the menu. `--block` is the colour of an edge and `--rim` is the line. `--low`, `--lift` and `--lifted` are its three heights, and they have to be written again wherever `--block` changes. `sideAt()` in `nav.ts` says which side a page is on; put `data-side` on a card that belongs to the other one. Cards need 28px between them, or an edge touches the next card. Windows are drawn outside `.app`, so the colours sit on `<html>`.
35. **Fund prices come from a wallet** (`prices.ts`, `PriceDesk.tsx`, on the Manager desk). The price contract takes a price signed by a wallet with `MANAGER_ROLE`, and anyone may carry it there. So the desk asks for one free signature per fund and sends them all in one transaction through Multicall3. Its admin gives the right with `npm run let-post`. Never ask anyone to type a key. The date on a price is the chain’s, not the computer’s, because the contract refuses a price from the future.
36. **A step can be a signature** (`{ sign }` in `useTx`). It says it’s free, and "the steps before this one did go through" appears only when a real transaction went through.
37. **Permission to a contract that never takes coins is a trap.** `plainly.ts` warns "This contract never needs your coins. Decline it." for our price contracts and Multicall3. Add new contracts like that to the same check.
38. **A set of funds is born in one transaction** (`TreasuryLaunch.sol`, `own.ts`, `OwnFunds.tsx`). It makes the investor list, the vault and every fund, at opening prices, and then gives up the right to print units for good. All or nothing, so a set is never half made. One transaction may use 16,777,216 gas on BNB Smart Chain testnet and the launch needs about 13 million, so **a fourth fund won't fit**: measure before adding one. MetaMask can add half to its own estimate, which would go over, so `gasFor()` sets the limit for big publishes.
39. **Never use addresses the chain hasn't confirmed.** After publishing, `SET=… npm run use-set` in `contracts/` checks the code online against this folder's own build and writes the config, then `npm run note-code` in `web/`. A contract change after that makes the check fail, on purpose. **The set online since 25 December 2026 is exactly this folder's code**, so leave `contracts/contracts/` alone, comments too, unless a new set gets published. After changing a fund contract, compile and run `npm run export-web`, because the Publish page uses `treasury-launch.json`.
40. **Private contracts belong to one set of funds.** Publish them again for a new set. Sealed USDT and the assistant's memory don't depend on it, and stay.
41. **The trustee and the keeper work on the Manager desk** (`payouts.ts`, `PayDesk.tsx`, `InterestDesk.tsx`). A withdrawal is paid at the price of that moment, so the desk asks permission for exactly that much and never pays at an old price. Interest is a payment from the keeper's own wallet. It's never printed, and never for more than 31 days at once.
42. **A private order never looks lost.** What someone picks on a fund's page lives in its address (`?private`, `&do=out`), so a refresh keeps it. Without a choice, the page opens where their order waits (`useWaiting`). `Watch.tsx` says when their batch can close, when units are ready and when money comes back. Link to a private order with `?private`, never to the bare page.
43. **Vaults** (`vaults.ts`, `picks.ts`, `Desk.tsx`): all five are published. The USDC, Bitcoin, BNB and Solana ones are `LendVault.sol`, which lends on Venus, and are in `web/src/config/vaults.bscTestnet.json` since 26 Dec 2026. The Stablecoin Vault doesn't lend: our team pays its interest. The weekly picks follow rules that are written on the page, and are the same for everyone.
44. **Both Sides** (`BothSides.sol`, `both.ts`, `BothScreen.tsx`, `SplitMoon.tsx`): one deposit, cut between the Stablecoin Vault and one fund. `put` does both halves or neither, and `shift` moves vault shares into a fund. It can only use the vault and the three funds it was published with, it has no owner and no fee, and it never keeps a coin. Going from a fund to the vault isn't one step, because a fund pays when its trustee does. Say so. A fund gives its units to whoever orders them, so the contract has to be on the fund's investor list, and passes the units on in the same transaction. They refuse to move to a wallet that isn't on that list too. Published since 26 Dec 2026, in `web/src/config/helpers.bscTestnet.json`. While that file has no address for it, the page shows the same split as two steps.
45. **When one job has several steps that each move money**, give each step a `part`. The window before you sign then lists all of them, not only the last.
46. **The private vault** (`SealedShares.sol`, `VaultDesk.sol`, `PrivateVault.tsx`, `useVaultDesk.ts`): the Stablecoin Vault with sealed amounts. One desk takes both directions in one batch, and opens only the difference, or the total when everyone goes the same way. Never say "the total" for a mixed batch. A plain vault share has 24 decimals and a sealed one 6, so use `places` from `booksOf`. It has no registrar: only the holder reads sealed shares. Published since 26 Dec 2026, under `"vault"` in `web/src/config/private.bscTestnet.json`. `VAULT_LIVE` switches the words on the site. Its first batch ran on 27 Dec 2026: two wallets in, one out, all ours, and 45.00 USDT opened. Say nothing about the single amounts. A closed batch needs Zama's proof, also to give money back, so never promise that it comes back while Zama is down.
47. **Rehearse on a private copy of testnet, before publishing and after.** The `*.fork.test.ts` files in `web/src/lib` sign the very steps the app makes, against a Hardhat node that forks BNB testnet: `FORK_RPC=http://127.0.0.1:8546 npx vitest run both.fork`. With `FORK_LIVE=1` they use the contracts that are really online instead of fresh ones. Run them one at a time. Zama can't open anything made on a copy, so its last step has its own tests in `confidential/`.
48. **Open at the door, sealed inside.** Money comes in and goes out as ordinary coins, in public. A desk takes one sealed coin, ours, by address. Never accept a sealed coin from another app, and never add a way to be paid at another wallet than the one that ordered. `confidential/test/door.test.ts` guards it.
49. **Only auditors we accept can ask, and only the person can say yes** (`AuditBook.sol`, `audit.ts`, `AccessScreen.tsx`). A yes is that person's own signature on Zama's access list. Never build a way for us, the assistant or a contract to say it for them. The reason is a number from `WHY`, never free text, and no name, paper or amount goes on the chain. When an auditor looks, `open` notes it first. Anyone can apply for a country (`ApplyAuditor.tsx`), the auditors there can comment, and the keeper of the investor list decides. On testnet since 27 December 2026: `auditsOn()` switches the words.
50. **Two sealed dollars, no more.** USDT and USDC each have a sealed coin and a vault with a private side (`privateVaults`, `booksOf`). Every extra coin splits the crowd and makes batches smaller, so other coins are swapped into these two. USDC has 6 decimals and its vault shares 12.
51. **Handing out a batch** (`handout.ts`): a desk only pays the wallet that ordered, so anybody can hand it all out. The list of wallets comes from events. When it isn't complete, say nothing and let everyone collect their own.
52. **Reading amounts never opens the wallet by itself.** One signature covers ten contracts, and `covering` picks them. Anything that runs without a press must use `quiet`.
53. **No real ID papers.** Nothing in this project asks for, stores or uploads a real name, a document or a photo. `Papers.sol` takes only the made-up people in `papers.ts`, and there's no field where somebody could type their own. Keep it that way until lawyers and auditors have agreed on how.
54. **Payday** (`Moon.sol`, `moon.ts`, `MoonScreen.tsx`): only one total opens for each destination, and only for three people or more. The contract stops at "closing". `nightState` says when a payday is done. The fee is part of the interest, never of the savings. On testnet each evening has a practice payday, and `isFullMoon` tells them apart.
55. **Family** (`Family.sol`, `family.ts`, `FamilyScreen.tsx`): savings on the chain only, with no papers. Nothing may ever go to us unless the owner wrote us in as the last place. Once somebody collects, the owner is on `handingOut()` and no longer in `people()`. Never call it a will, and never say anything about insurance except that a licensed insurer would have to sell it.
56. **What fits** (`fit.ts`, `FitScreen.tsx`, the `fit` skill): the same four rules for everybody, on live rates. It says "closest to what you said", never "buy" or "best for you", and the page and the assistant have to give the same answer.
57. **Government treasuries** (`treasuries.ts`, `TreasuryShelf.tsx`): for comparing. What each manager says about who may buy was read by hand on 27 December 2026. Check it again before changing the date.
58. **No rate is promised.** Say "target" and "not confirmed" until a licensed manager has it in writing. Never "guaranteed", "safe" or "fixed" for a fund.
59. **Nobody we talk to is named here.** No fund manager and no custodian, until there's a signed agreement.

## Repo map

```
contracts/                Hardhat 2.22, solc 0.8.24 (solcjs), OpenZeppelin 5.1
  contracts/              TreasuryLaunch (publishes a whole set), MockUSDT, InvestorRegistry, FundShare, NavOracle, SubscriptionRouter, StableVault, RangeKeeper, LoopKeeper, LendVault (one vault for one coin on Venus), BothSides
  scripts/                deploy.ts (writes web/src/config/deployment.bscTestnet.json), use-set.ts (checks a set published from a wallet, then writes the same files), post-nav.ts (today’s price for every fund), let-post.ts (lets another wallet post prices), keeper.ts + reference.ts (the vault’s interest and rate), settle.ts, helpers.ts (moves ranges and shrinks loops that people put under watch), export-web.mjs (what the Publish page needs)
  test/                   102 tests
confidential/             Hardhat 3, solc 0.8.28, Zama FHEVM, ERC-7984. Needs Node 22+
  contracts/              SealedUSDT, SealedUnits, BuyDesk, ExitDesk, Certificates, MemoryBook, and for the vault SealedShares, VaultDesk, PrivateVaultLaunch. For the last seven: SealedDollar, AuditBook, Papers, SecondLaunch, Moon, Family, MoonLaunch
  scripts/                publish.ts, deploy.ts, export.mjs (run it after a contract change)
  test/                   126 tests
web/                      Next.js 15 App Router, React 19, wagmi 2, viem 2, TanStack Query 5, vitest
  src/app/page.tsx        landing (/), questions/ and legal/ beside it
  src/app/app/*           wallet-gated app. Every screen is listed in src/lib/nav.ts. setup/ opens on localhost only
  src/app/api/*           fixed, fixed-quote (Pendle), floating, yields (DefiLlama), pools and pool-depth (PancakeSwap), multiply (Venus, Lista, DefiLlama), loop-quote (Venus's test swap), stocks + market + coins (CoinMarketCap, then CoinGecko), candles (Binance), quote, coins-in and quote-in (NEAR Intents), receipts (chain events), ask (Qwen or Kimi)
  src/lib/                atlas.ts, live.ts, stocks.ts, yields.ts, wagmi.ts, useTx.ts, useFunds.ts, format.ts, abi.ts,
                          nav.ts (screens), fixed.ts + floating.ts + pools.ts + multiply.ts (rates), leverage.ts (one-click loops), range.ts + pool3.ts (price ranges), pairs.ts + ranges.ts + loopKeep.ts + helpers.ts + watch.ts (pools and loops, watching them, and auto-rebalance), vaults.ts + picks.ts (vaults and the weekly picks), both.ts (one deposit on both sides), swapStore.ts + recent.ts (the swap window over any page, and the last pages opened), coinsIn.ts (any coin in), safety.ts + spend.ts + book.ts + lock.ts + twice.ts + terms.ts (safety), profile.ts + solana.ts + steps.ts (profile), sendOut.ts, guide.ts + guideStore.ts + look.ts (the guide, and looking around), halal.ts (official rulings), request.ts (no double sends), server/ (caches and limits),
                          ask.ts + actions.ts + fill.ts + memory.ts (assistant), sealed.ts + private.ts + zama.ts (private side), flow.ts (review window), art.ts (drawings), brand.ts (the name),
                          wallets.ts + door.ts + inapp.ts + plainly.ts + free.ts (sign-in, the wallet inside Bulan, requests in plain words, free fees)
  src/components/         Shell, Search, Ask, Flow (the window before you sign), Approve (the one that signs), door/* (Google and email), one file per screen, private/* (Zama), landing/*
  scripts/                free-fees.mjs (only the owner runs it)
docs/                     PRIVACY.md, SIGN_IN.md, AI_SAFETY.md, QA_REPORT.md, CEO_REVIEW.md, claude-code/ (this pack)
```

## Commands

```bash
cd contracts && npm ci && npx hardhat test
cd confidential && npm ci && npm test      # Node 22+, after contracts/
cd web && npm ci && npm run typecheck && npm test && npm run build
PORT=3100 npm start      # then browser-check http://localhost:3100
```

Known environment quirks:
- **npm installs:** `web/.npmrc` and `contracts/.npmrc` set `legacy-peer-deps`, so a plain `npm ci` works, on a server too. Don't delete them: without the first one, npm 8 refuses to install.
- **Node 22 or newer everywhere,** because Zama's kit needs it. `web/package.json` says so in `engines`.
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
